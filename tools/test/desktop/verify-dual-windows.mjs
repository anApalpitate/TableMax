import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rmdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
import { inventory, lock } from '../../build/module-build.mjs';
import { buildDirectory } from '../../build/dual-inputs.mjs';
import { activeTask, safe } from '../../maintenance/task-outputs.mjs';
import { sessionEnvironment, checkAssembly } from '../../dev/windows-local.mjs';
import { createDevelopmentSession } from '../../dev/session.mjs';
import { launchDesktop } from '../support/desktop-test.mjs';
import {
  atomicJson,
  digest,
  fileRecord,
  localFile,
} from '../runner/evidence.mjs';
import { gameIds } from '../registry/domains.mjs';

const sceneProbe = 'tools/test/desktop/verify-wk-table.js';
const script = 'tools/test/desktop/verify-dual-windows.mjs';
const resultFile = 'native-runtime.json';
const io = createRequire(resolve('apps/web/package.json'))(
  'socket.io-client',
).io;
const timeout = () => AbortSignal.timeout(15000);

async function prepared(id) {
  assert.equal(process.platform + '-' + process.arch, 'win32-x64');
  assert.match(id, /^[a-f0-9]{64}$/);
  const output = buildDirectory(false, true);
  const snapshotPath = localFile(
    process.cwd(),
    'build/snapshots/' + id + '.json',
  );
  const sha256 = await checkAssembly({ output, snapshotPath, id });
  const variants = JSON.parse(
    await readFile(join(output, 'modules.json')),
  ).flatMap((g) =>
    g.variants?.length
      ? g.variants.map((v) => [g.id, v.id])
      : [[g.id, undefined]],
  );
  assert.deepEqual(
    [...new Set(variants.map(([game]) => game))].sort(),
    [...gameIds].sort(),
    'Unexpected development catalog',
  );
  assert.equal(new Set(variants.map((v) => v.join(':'))).size, variants.length);
  return { output, sha256, snapshotPath, variants };
}

export async function windowsRuntimePlan(root, id, scope) {
  assert.equal(root, process.cwd());
  assert.equal(
    scope,
    'full',
    'A complete eight-game host check requires --scope=full',
  );
  const { output, sha256, snapshotPath, variants } = await prepared(id);
  const runtimeFiles = (await inventory(output)).map(
    (f) => 'build/dual/desktop/' + f.path,
  );
  const target = 'win32-x64';
  const test = {
    id: target + '/restore-all',
    runtime: 'node',
    script,
    args: ['--snapshot=' + id],
    nativeHost: 'winforms',
    environmentProviders: ['dotnet-sdk', 'webview2'],
    resultFile,
    runtimeFiles,
    combination: {
      snapshot: id,
      assembly: sha256,
      variants: variants.map((k) => k.join(':')),
    },
    inputs: {
      complete: true,
      files: [
        sceneProbe,
        'build/snapshots/' + id + '.json',
        'build/snapshots/' + id + '-assembly.json',
        'apps/web/package.json',
      ],
    },
  };
  const inputs = [fileRecord(root, snapshotPath)];
  const obligations = [
    {
      id: test.id,
      target,
      mode: 'automatic',
      risk: 'host',
      inputs: [inputs[0].path],
    },
    {
      id: 'darwin-arm64/restore-all',
      target: 'darwin-arm64',
      mode: 'manual',
      risk: 'host',
      inputs: ['Mac independently assembled runtime'],
    },
  ];
  return {
    scope,
    target,
    tests: [test],
    inputs,
    obligations,
    blocked: [],
    pending: obligations.slice(1),
    verified: false,
  };
}

async function verifyGame(output, task, [game, variant], probe) {
  const work = safe(process.cwd(), task.work);
  const session = await createDevelopmentSession({
    TABLEMAX_BOX_DIRECTORY: work,
  });
  const profile = session.directory;
  const exe = join(output, 'TableMax.exe');
  const env = sessionEnvironment(process.env, profile);
  const temporary = join(profile, 'test-tmp');
  await mkdir(temporary);
  env.TEMP = env.TMP = temporary;
  let webview2,
    drains = 0;
  async function run(action) {
    const app = await launchDesktop({
      executablePath: exe,
      env,
      timeout: 50000,
    });
    const child = app.process(),
      closed = once(child, 'close');
    let socket, origin;
    try {
      const page = await app.firstWindow();
      await page.locator('.connection.online').waitFor();
      const [window] = await app.request('windows');
      assert(
        window.rendered &&
          !window.visible &&
          window.audioMuted &&
          window.role === 'host',
      );
      const runtime = await app.request('runtime');
      assert(!runtime.packaged);
      assert(runtime.versions.webview2);
      webview2 ??= runtime.versions.webview2;
      assert.equal(webview2, runtime.versions.webview2);
      origin = new URL(page.url()).origin;
      assert.equal(new URL(origin).hostname, '127.0.0.1');
      const token = await page.evaluate(() =>
        sessionStorage.getItem('tablemax-host'),
      );
      assert(token);
      const view = async () => {
        const response = await fetch(origin + '/api/session/view', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
          signal: timeout(),
        });
        assert.equal(response.status, 200);
        const { view: state } = await response.json();
        assert.equal(state.self.role, 'host');
        assert.equal(state.self.seatId, null);
        assert.deepEqual(state.actions, []);
        return state;
      };
      socket = io(origin, {
        auth: { token },
        transports: ['websocket'],
        reconnection: false,
        forceNew: true,
        autoConnect: false,
      });
      const online = once(socket, 'room:view', { signal: timeout() });
      socket.connect();
      await online;
      const send = async (command) => {
        for (let i = 0; i < 8; i++) {
          const { instanceId, revision, branch } = await view();
          const frame = {
            actionId: randomUUID(),
            instanceId,
            revision,
            branch,
            command,
          };
          const submit = () =>
            socket.timeout(10000).emitWithAck('room:command', frame);
          const reply = await submit();
          if (command.type === 'pause' && reply.reason === 'stale-revision')
            continue;
          assert(reply.ok, command.type + ' ' + reply.reason);
          if (command.type === 'start') assert.deepEqual(await submit(), reply);
          return view();
        }
        throw Error('No saved decision to pause');
      };
      return await action(view, send, page);
    } finally {
      socket?.disconnect();
      await app.close();
      assert.deepEqual(await closed, [0, null]);
      const log = await readFile(join(profile, 'logs/desktop.log'), 'utf8');
      assert.equal(log.split('Service shutdown: drained').length - 1, ++drains);
      if (origin)
        await assert.rejects(
          fetch(origin + '/api/foundation/health', { signal: timeout() }),
          (e) => e.cause?.code === 'ECONNREFUSED',
        );
    }
  }

  const paused = await run(async (view, send) => {
    if ((await view()).game?.id !== game)
      await send({ type: 'select-game', gameId: game });
    if (variant) await send({ type: 'select-variant', variantId: variant });
    const { game: g } = await send({ type: 'join-open', open: true });
    assert.equal(g.id, game);
    assert.equal(g.variantId, variant);
    assert(Number.isSafeInteger(g.min) && g.min > 0);
    for (let i = 1; i <= g.min; i++)
      await send({ type: 'add-bot', name: '核验' + i, difficulty: 'default' });
    await send({ type: 'start' });
    const end = Date.now() + 30000;
    while (!(await view()).history.length && Date.now() < end) await wait(100);
    const state = await send({ type: 'pause' });
    assert(state.history.length > 0 && state.paused);
    assert.match(state.game.releaseRef, /^[a-f0-9]{64}$/);
    return state;
  });
  await run(async (view, send, page) => {
    const state = await view();
    assert.equal(state.instanceId, paused.instanceId);
    assert.equal(state.game.releaseRef, paused.game.releaseRef);
    assert.equal(state.branch, paused.branch + 1);
    assert(state.paused && state.restored);
    assert.deepEqual(state.history, paused.history);
    assert.deepEqual(state.gameView, paused.gameView);
    // The first Power Grid decision selects regions. A resumed game is at
    // the market, while the Mac table probe expects the map AFTER rollback.
    // Verify both scenes and compare the live one to the actual saved phase.
    const scene = async () => {
      await page.evaluate(probe);
      assert.equal(
        await page.title(),
        'TableMax prototype bridge:table-' + game,
        'Restored host table was not painted correctly',
      );
    };
    if (game === 'power-grid') {
      const phase = state.gameView.phase;
      assert(
        ['offer', 'auction'].includes(phase),
        'Unexpected first market stage: ' + phase,
      );
      await page.locator('a.box-enter-game[href="/host/game"]').click();
      const table = page.locator(
        'main[data-table-active][data-table-game="power-grid"][data-quality="standard"]:not([data-player-table])',
      );
      const market = table.locator('.kw-table[data-stage="' + phase + '"]');
      await market
        .locator(
          phase === 'offer'
            ? '.kw-market .kw-available .kw-card'
            : '.kw-bidding .kw-podium',
        )
        .first()
        .waitFor();
      if (phase === 'offer')
        assert.equal(
          await market.locator('.kw-available .kw-card').count(),
          state.gameView.actualMarket.length,
        );
      assert.equal(await table.locator('.kw-purse').count(), 0);
      await page.evaluate(() => window.tablemaxDisplay.read());
      await page.goto(new URL('/host', page.url()).href);
      await page.locator('.connection.online').waitFor();
    } else await scene();
    const rolled = await send({
      type: 'rollback',
      checkpointId: state.history.at(-1).id,
    });
    assert.equal(rolled.branch, state.branch + 1);
    assert.equal(rolled.history.length, state.history.length - 1);
    if (game === 'power-grid') {
      const start = rolled.history.length
        ? await send({ type: 'rollback', checkpointId: rolled.history[0].id })
        : rolled;
      assert.equal(start.gameView.phase, 'regions');
      await scene();
    }
  });
  assert.equal(drains, 2);
  const identity = JSON.parse(
    await readFile(join(profile, '.tablemax-data.json')),
  ).buildSha256;
  assert.match(identity, /^[a-f0-9]{64}$/);
  await session.dispose();
  return {
    game,
    variant: variant ?? null,
    release: paused.game.releaseRef,
    decisions: paused.history.length,
    drains,
    identity,
    engineVersion: webview2,
  };
}

async function runWindows(id) {
  assertWorkspaceRoot();
  const root = process.cwd(),
    task = activeTask(root, process.env.TABLEMAX_TASK_ID);
  assert(
    task && process.env.TABLEMAX_TEST_OUTPUT_DIR,
    'Run the registered local verification plan in an active task',
  );
  const location = localFile(root, process.env.TABLEMAX_TEST_OUTPUT_DIR);
  const output = buildDirectory(false, true);
  await lock('assemble-' + output, async () => {
    const { sha256, variants } = await prepared(id);
    const probe = await readFile(sceneProbe, 'utf8'),
      checks = [];
    const browserRoot = safe(root, task.work + '/sessions');
    assert(!existsSync(browserRoot), 'Use a fresh test directory');
    for (const entry of variants) {
      console.log('Checking restored table', entry.join(':'));
      checks.push(await verifyGame(output, task, entry, probe));
    }
    await rmdir(browserRoot);
    assert.equal((await prepared(id)).sha256, sha256);
    assert.equal(new Set(checks.map((c) => c.engineVersion)).size, 1);
    assert.equal(new Set(checks.map((c) => c.identity)).size, 1);
    atomicJson(root, join(location, resultFile), {
      version: 1,
      kind: 'native-host',
      result: 'passed',
      nativeHost: 'winforms',
      target: 'win32-x64',
      hostSha256: digest(await readFile(join(output, 'TableMax.exe'))),
      engineVersion: checks[0].engineVersion,
      snapshot: id,
      assembly: sha256,
      checks,
    });
    console.log(
      'Restored ' +
        checks.length +
        ' variants on WinForms with verified service shutdown.',
    );
  });
}
if (isDirectExecution(import.meta.url)) {
  assert.equal(process.argv.length, 3);
  const id = process.argv[2].match(/^--snapshot=([a-f0-9]{64})$/)?.[1];
  assert(id, 'Provide the locally produced dual snapshot ID');
  await runWindows(id);
}
