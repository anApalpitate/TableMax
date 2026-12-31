import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createConnection } from 'node:net';
import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { mkdtemp, realpath } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { inventory } from '../build/module-build.mjs';
import { verifyAppleRuntime } from '../build/stage-apple-silicon-runtime.mjs';

const { io } = createRequire(resolve('apps/web/package.json'))(
  'socket.io-client',
);
const timeout = () => AbortSignal.timeout(15000);

// Test the exact loopback port without sending anything to a new owner.
export async function confirmReleased(port) {
  assert(
    Number.isSafeInteger(port) && port > 0 && port <= 65535,
    'Invalid loopback port',
  );
  const socket = createConnection({ host: '127.0.0.1', port });
  try {
    await assert.rejects(
      once(socket, 'connect', { signal: AbortSignal.timeout(4000) }),
      { code: 'ECONNREFUSED' },
    );
  } finally {
    socket.destroy();
  }
}

// Run the exact staged service and Worker. On Windows only the Node executable
// is substituted. The Mac binary is never executed on the build machine.
export async function smoke(
  staged,
  task,
  { all = false, nativeWindow, strict = false } = {},
) {
  const root = staged.output;
  const proof = await verifyAppleRuntime(root, staged.manifestSha256);
  const native = process.platform === 'darwin' && process.arch === 'arm64';
  assert(
    native || process.platform === 'win32',
    'Use Apple Silicon or the Windows build host',
  );
  assert(!nativeWindow || native, 'A native window requires Apple Silicon');
  assert.equal(process.versions.node, proof.node.version);
  const node = native ? join(root, 'node') : process.execPath;
  const checks = [];
  for (const keys of all
    ? proof.variants.map((key) => [key])
    : [proof.variants]) {
    const key = all ? keys[0] : 'uno';
    console.log('Checking saved Worker decision: ' + key);
    checks.push(await check(keys, key));
  }
  async function check(keys, key) {
    const dataDir = await mkdtemp(join(task.work, 'probe-'));
    let serviceDrains = 0,
      nativeDrains = 0;
    if (nativeWindow) nativeDrains += await nativeWindow(dataDir);
    const config = {
      host: '127.0.0.1',
      port: 0,
      dataDir,
      webDir: join(root, 'web'),
      gamesDir: join(dataDir, 'games'),
      dataIdentity: {
        buildSha256: staged.manifestSha256,
        buildVersion: proof.buildVersion,
      },
    };
    const env = { ...process.env };
    for (const key of Object.keys(env))
      if (/^(?:TABLEMAX_|NODE_OPTIONS$|NODE_PATH$)/.test(key)) delete env[key];
    // Mirror the host's physical scratch root for development preflight.
    if (native) env.TMPDIR = await realpath(tmpdir());
    const options = { cwd: root, env, windowsHide: true };
    async function run(action, eof = false) {
      const child = spawn(
        node,
        ['server.cjs', '--desktop-pipe', '--desktop-data-ready'],
        { ...options, stdio: ['pipe', 'pipe', 'inherit'] },
      );
      const closed = once(child, 'exit');
      const timer = setTimeout(() => child.kill(), 90000);
      const lines = createInterface({ input: child.stdout });
      const replies = lines[Symbol.asyncIterator]();
      const send = (message) =>
        child.stdin.write(JSON.stringify(message) + '\n');
      let socket, port;
      try {
        send({ type: 'start', config });
        let dataReady = false,
          token;
        while (true) {
          const line = await replies.next();
          assert(!line.done, 'Service ended during startup');
          const msg = JSON.parse(line.value);
          if (msg.type === 'startup-progress') continue;
          if (msg.type === 'data-ready') {
            assert(!dataReady);
            dataReady = true;
            continue;
          }
          assert.equal(
            msg.type,
            'ready',
            msg.message ?? 'Unexpected startup frame',
          );
          assert(dataReady);
          token = msg.hostToken;
          port = msg.port;
          break;
        }
        const origin = 'http://127.0.0.1:' + port;
        const view = async () => {
          const result = await fetch(origin + '/api/session/view', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
            signal: timeout(),
          });
          assert.equal(result.status, 200);
          const { view } = await result.json();
          assert.equal(view.self.role, 'host');
          assert.equal(view.self.seatId, null);
          assert.deepEqual(view.actions, []);
          return view;
        };
        socket = io(origin, {
          auth: { token },
          transports: ['websocket'],
          reconnection: false,
          forceNew: true,
        });
        await once(socket, 'room:view', { signal: timeout() });
        const command = async (command) => {
          for (let i = 0; i < 8; i++) {
            const { instanceId, revision, branch } = await view();
            const result = await socket
              .timeout(8000)
              .emitWithAck('room:command', {
                actionId: randomUUID(),
                instanceId,
                branch,
                revision,
                command,
              });
            if (command.type === 'pause' && result.reason === 'stale-revision')
              continue;
            assert.equal(result.ok, true, command.type + ' ' + result.reason);
            return view();
          }
          throw Error('Could not pause at a saved decision');
        };
        const result = await action(view, command);
        socket.disconnect();
        if (eof) child.stdin.end();
        else send({ type: 'stop' });
        const final = await replies.next();
        assert(!final.done);
        assert.deepEqual(JSON.parse(final.value), {
          type: 'stopped',
          status: 'drained',
        });
        assert.deepEqual(await closed, [0, null]);
        if (strict) {
          assert(
            (await replies.next()).done,
            'Unexpected frame after service shutdown',
          );
          await confirmReleased(port);
          serviceDrains++;
        }
        return result;
      } finally {
        clearTimeout(timer);
        socket?.disconnect();
        lines.close();
        if (child.exitCode === null && child.signalCode === null) child.kill();
        await closed;
      }
    }
    const before = await run(async (view, command) => {
      for (const key of keys) {
        const [gameId, variantId] = key.split(':');
        if ((await view()).game?.id !== gameId)
          await command({ type: 'select-game', gameId });
        if (variantId) await command({ type: 'select-variant', variantId });
        const { game } = await command({ type: 'join-open', open: true });
        assert.equal(game.id, gameId);
        assert.equal(game.variantId, variantId || undefined);
        if (proof.mode === 'signed')
          assert(proof.releaseIds.includes(game.releaseRef));
      }
      if (!all) await command({ type: 'select-game', gameId: 'uno' });
      const { game } = await view();
      assert(Number.isSafeInteger(game.min) && game.min > 0);
      for (let seat = 1; seat <= game.min; seat++)
        await command({
          type: 'add-bot',
          name: '测试' + seat,
          difficulty: 'default',
        });
      await command({ type: 'start' });
      const end = Date.now() + 20000;
      while (!(await view()).history.length && Date.now() < end) await wait(80);
      const paused = await command({ type: 'pause' });
      assert(paused.history.length > 0, 'Expected a Worker decision');
      return paused;
    });
    const original = await inventory(dataDir);
    const wrong = {
      ...config,
      dataIdentity: { ...config.dataIdentity, buildSha256: '0'.repeat(64) },
    };
    const rejected = spawnSync(node, ['server.cjs', '--desktop-preflight'], {
      ...options,
      timeout: 30000,
      encoding: 'utf8',
      input: JSON.stringify(wrong),
    });
    assert.equal(rejected.status, 1);
    assert.equal(
      JSON.parse(rejected.stdout).message,
      'data-origin-incompatible',
    );
    assert.deepEqual(
      await inventory(dataDir),
      original,
      'Rejected build changed saved files',
    );
    await run(async (view, command) => {
      const resumed = await view();
      assert.equal(resumed.game.releaseRef, before.game.releaseRef);
      if (strict) {
        assert(resumed.restored);
        assert.match(before.game.releaseRef, /^[a-f0-9]{64}$/);
      }
      assert.equal(resumed.instanceId, before.instanceId);
      assert.equal(resumed.branch, before.branch + 1);
      assert.equal(resumed.paused, true);
      assert.deepEqual(resumed.gameView, before.gameView);
      assert.deepEqual(resumed.history, before.history);
      const rolled = await command({
        type: 'rollback',
        checkpointId: resumed.history.at(-1).id,
      });
      assert.equal(rolled.branch, resumed.branch + 1);
      assert.equal(rolled.history.length, resumed.history.length - 1);
    }, true);
    if (nativeWindow)
      nativeDrains += await nativeWindow(dataDir, before.game.id);
    if (strict) {
      assert.equal(serviceDrains, 2);
      assert.equal(nativeDrains, nativeWindow ? 2 : 0);
    }
    task.seal(dataDir);
    return {
      key,
      decisions: before.history.length,
      ...(strict
        ? {
            release: before.game.releaseRef,
            identity: staged.manifestSha256,
            serviceDrains,
            nativeDrains,
          }
        : {}),
    };
  }
  await verifyAppleRuntime(root, staged.manifestSha256);

  return {
    mode: proof.mode,
    variants: proof.variants.length,
    workerDecisions: checks.reduce((n, check) => n + check.decisions, 0),
    checks,
    host: process.platform,
    node: native ? 'bundled-arm64' : 'substituted-win32',
    result: 'passed',
  };
}
