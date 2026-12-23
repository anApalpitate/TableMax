import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { launchDesktop } from '../../test/support/desktop-test.mjs';
import { readCurrentSave } from '../../../apps/server/src/save-codec.mjs';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { localFile } from '../../test/runner/evidence.mjs';
import { isShutdownDiagnostic } from './shutdown-diagnostic.mjs';

assertWorkspaceRoot();
const { io } = createRequire(resolve('apps/web/package.json'))(
  'socket.io-client',
);
const { values: options } = parseArgs({
  options: {
    ...Object.fromEntries(
      ['task', 'series', 'baseline', 'runtime', 'debug', 'release'].map(
        (key) => [key, { type: 'string' }],
      ),
    ),
    'tauri-games': { type: 'boolean' },
  },
});
const { task, series } = options;
assert.match(task, /^[a-zA-Z0-9_-]+$/);
assert.match(series, /^[a-zA-Z0-9_-]+$/);
const root = process.cwd();
const input = (name) => localFile(root, name);
const work = input('tmp/' + task + '/desktop/' + series);
const evidence = input(
  'artifacts/maintenance/' + task + '/desktop/' + series + '.json',
);
const runtime = input(options.runtime);
assert.ok(runtime.startsWith(input('tmp/' + task + '/desktop') + '\\'));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const record = async (path) => ({
  path,
  sha256: hash(await readFile(input(path))),
});
const baseline = JSON.parse(await readFile(input(options.baseline), 'utf8'));
assert.equal(baseline.shell, 'winforms');
const nativeHost = localFile(runtime, 'TableMax.exe');
assert.equal(hash(await readFile(nativeHost)), baseline.host.sha256);
assert.equal(baseline.result, 'passed');
assert.equal(
  baseline.probe.path,
  'tools/analysis/desktop-upgrade/BrowserLifetime.cs',
);
for (const entry of [baseline.sharedManifest, baseline.probe])
  assert.deepEqual(await record(entry.path), entry);
const manifest = JSON.parse(
  await readFile(input(baseline.sharedManifest.path), 'utf8'),
);
for (const entry of [
  ...manifest.files.filter((x) => x.path !== 'node'),
  baseline.node,
  baseline.metadata,
]) {
  const name =
    entry === baseline.node || entry === baseline.metadata
      ? basename(entry.path)
      : entry.path;
  assert.equal(
    hash(await readFile(localFile(runtime, name))),
    entry.sha256,
    name,
  );
}
for (const path of [options.debug, options.release])
  assert.equal(basename(path), 'tablemax-tauri-prototype.exe');
const report = {
  command: process.argv.slice(2),
  baseline: await record(options.baseline),
  debug: await record(options.debug),
  release: await record(options.release),
  shared: baseline.sharedManifest,
  node: baseline.node,
  service: baseline.service,
  mapping: baseline.mapping,
  probe: baseline.probe,
  recoveryHost: baseline.host,
  cases: [],
  result: 'incomplete',
};
await mkdir(work);
const env = { ...process.env, TEMP: work, TMP: work };
for (const key of [
  'TABLEMAX_TAURI_TEST_CDP_PORT',
  'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS',
  'WEBVIEW2_USER_DATA_FOLDER',
])
  assert.ok(!env[key]);
const helper = join(work, 'BrowserLifetime.exe');
const csc = join(
  process.env.SystemRoot,
  'Microsoft.NET/Framework64/v4.0.30319/csc.exe',
);
execFileSync(
  csc,
  [
    '/nologo',
    '/reference:System.Management.dll',
    '/out:' + helper,
    input(baseline.probe.path),
  ],
  { env, windowsHide: true },
);
report.compilerSha256 = hash(await readFile(csc));
report.helperSha256 = hash(await readFile(helper));
const live = new Set();
const sessions = new Set();
const sockets = new Set();

async function waitFor(check, description, ms = 35000) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    const result = await check();
    if (result) return result;
    await delay(25);
  }
  throw Error(description);
}
function launch(file, args, environment = env) {
  const child = spawn(file, args, {
    windowsHide: true,
    env: environment,
    timeout: 90000,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  live.add(child);
  createInterface({ input: child.stderr }).on('line', (line) => {
    if (isShutdownDiagnostic(line)) {
      (report.diagnostics ??= []).push(line);
    }
  });
  const lines = [];
  createInterface({ input: child.stdout }).on('line', (line) =>
    lines.push(line),
  );
  const closed = once(child, 'close').then((exit) => {
    live.delete(child);
    return exit;
  });
  return { child, lines, closed };
}
function start(binary, profile, args = []) {
  return launch(input(binary), [
    '--runtime',
    runtime,
    '--data-dir',
    profile,
    '--hidden',
    ...args,
  ]);
}
// Keep the WinForms control independent of the optional prototype series.
async function open(profile) {
  const native = await launchDesktop({
    executablePath: nativeHost,
    env: {
      ...env,
      TABLEMAX_HOST: '127.0.0.1',
      TABLEMAX_PORT: '0',
      TABLEMAX_BOX_DIRECTORY: profile,
      TABLEMAX_DATA_DIR: profile,
    },
  });
  sessions.add(native);
  const child = native.process();
  const closed = once(child, 'close');
  const page = await native.firstWindow();
  await page.locator('.connection.online').waitFor();
  const [window] = await native.request('windows');
  assert.equal(window.visible, false);
  assert.equal(window.rendered, true);
  assert.equal(window.audioMuted, true);
  const { origin, port, hostname } = new URL(page.url());
  assert.equal(hostname, '127.0.0.1');
  const token = await page.evaluate(() =>
    sessionStorage.getItem('tablemax-host'),
  );
  assert.ok(token);
  const shutdownCount = async () =>
    (
      await readFile(join(profile, 'logs/desktop.log'), 'utf8').catch((e) => {
        if (e.code === 'ENOENT') return '';
        throw e;
      })
    ).split('Service shutdown: drained').length - 1;
  return {
    child,
    closed,
    native,
    token,
    origin,
    port,
    shutdownCount,
    previousDrains: await shutdownCount(),
  };
}
async function portReleased(app) {
  await waitFor(
    async () => {
      try {
        await fetch(app.origin + '/api/foundation/health', {
          signal: AbortSignal.timeout(500),
        });
        return false;
      } catch (e) {
        return e.cause?.code === 'ECONNREFUSED';
      }
    },
    'Service still listening after exit',
    5000,
  );
}
async function shutdown(app, force = false) {
  if (app.prototype) return shutdownPrototype(app, force);
  if (force) {
    assert.ok(app.child.kill());
    assert.deepEqual(await app.closed, [null, 'SIGTERM']);
    assert.equal(await app.shutdownCount(), app.previousDrains);
  } else {
    const probe = launch(helper, [String(app.child.pid), String(app.port)]);
    await waitFor(
      () => probe.lines[0]?.startsWith('ready ') || !live.has(probe.child),
      'Browser probe timeout',
    );
    assert.ok(live.has(probe.child), 'No browser to observe');
    assert.deepEqual(
      await Promise.all([
        app.native.request('quit'),
        app.native.request('quit'),
      ]),
      [true, true],
    );
    await waitFor(
      () => app.child.exitCode !== null,
      'Repeated quit did not complete',
      15000,
    );
    await app.native.close();
    assert.deepEqual(await app.closed, [0, null]);
    assert.equal(await app.shutdownCount(), app.previousDrains + 1);
    assert.deepEqual(await probe.closed, [0, null]);
    assert.ok(
      Number(
        probe.lines.find((x) => x.startsWith('exitTicks '))?.split(' ')[1],
      ) <= 0,
      'Browser outlived host',
    );
  }
  await portReleased(app);
  for (const socket of sockets) socket.disconnect();
  sockets.clear();
  if (force) await app.native.close();
  sessions.delete(app.native);
}

async function openPrototype(profile) {
  const app = start(options.release, profile);
  const online = () =>
    app.lines.some((s) => s.startsWith('management-online-ms='));
  await waitFor(
    () => online() || !live.has(app.child),
    'Prototype launch timeout',
  );
  assert.ok(online() && app.lines.includes('controller-muted=true'));
  const ready = app.lines.find((s) => s.startsWith('service-ready-ms='));
  const port = ready.match(/ port=(\d+)$/)[1];
  return { ...app, prototype: true, port, origin: 'http://127.0.0.1:' + port };
}

async function shutdownPrototype(app, force) {
  if (force) {
    assert.ok(app.child.kill());
    assert.deepEqual(await app.closed, [null, 'SIGTERM']);
  } else {
    const probe = launch(helper, [String(app.child.pid), app.port]);
    await waitFor(
      () => probe.lines[0]?.startsWith('ready ') || !live.has(probe.child),
      'Tauri window probe timeout',
    );
    assert.ok(live.has(probe.child));
    probe.child.stdin.end('close\n');
    assert.deepEqual(await app.closed, [0, null]);
    assert.deepEqual(await probe.closed, [0, null]);
    // The browser can finish after the Tauri host. A handle-based exit
    // observation is mandatory here; timing belongs to the restart suite.
    assert.ok(probe.lines.some((line) => /^exitTicks -?\d+$/.test(line)));
  }
  assert.equal(
    app.lines.filter((line) => line === 'service-stopped=drained').length,
    force ? 0 : 1,
  );
  await portReleased(app);
  for (const socket of sockets) socket.disconnect();
  sockets.clear();
}

// Seed via the same verified service and a private, one-use pipe. Release
// never exposes CDP or its management credentials to the test runner.
async function seedPrototype(profile, game) {
  await shutdown(await openPrototype(profile));
  const child = spawn(
    join(runtime, 'node.exe'),
    [join(runtime, 'server.cjs'), '--desktop-pipe'],
    {
      cwd: runtime,
      env: { ...env, NODE_PATH: undefined, NODE_OPTIONS: undefined },
      windowsHide: true,
      timeout: 60000,
      stdio: ['pipe', 'pipe', 'ignore'],
    },
  );
  live.add(child);
  const closed = once(child, 'close');
  const input = createInterface({ input: child.stdout });
  const replies = input[Symbol.asyncIterator]();
  const receive = async (type) => {
    for (;;) {
      const frame = await replies.next();
      assert.ok(!frame.done, 'Seed service closed its pipe early');
      const message = JSON.parse(frame.value);
      if (message.type === 'startup-progress') continue;
      assert.equal(message.type, type);
      return message;
    }
  };
  try {
    child.stdin.write(
      JSON.stringify({
        type: 'start',
        config: {
          host: '127.0.0.1',
          port: 0,
          dataDir: profile,
          webDir: join(runtime, 'web'),
          gamesDir: join(profile, 'games'),
        },
      }) + '\n',
    );
    const ready = await receive('ready');
    const origin = 'http://127.0.0.1:' + ready.port;
    const players = await setup({ origin, token: ready.hostToken }, game);
    child.stdin.end('{"type":"stop"}\n');
    assert.equal((await receive('stopped')).status, 'drained');
    assert.deepEqual(await closed, [0, null]);
    await portReleased({ origin });
    return players.map((player) => player.token);
  } finally {
    input.close();
    if (child.exitCode === null && child.signalCode === null) child.kill();
    live.delete(child);
    for (const socket of sockets) socket.disconnect();
    sockets.clear();
  }
}
async function post(app, path, body) {
  const response = await fetch(app.origin + '/api/session/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  const data = await response.json();
  assert.ok(
    response.ok && data.ok,
    path + ' ' + (data.reason ?? response.status),
  );
  return data;
}
const view = async (app, token) => (await post(app, 'view', { token })).view;
async function connect(app, token) {
  const socket = io(app.origin, {
    auth: { token },
    autoConnect: false,
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
  });
  sockets.add(socket);
  const ready = once(socket, 'room:view', {
    signal: AbortSignal.timeout(5000),
  });
  socket.connect();
  await ready;
  return { token, socket };
}
const envelope = (v, command) => ({
  actionId: randomUUID(),
  instanceId: v.instanceId,
  revision: v.revision,
  branch: v.branch,
  command,
});
const send = (p, message) =>
  p.socket.timeout(12000).emitWithAck('room:command', message);
async function commit(app, p, command) {
  const result = await send(p, envelope(await view(app, p.token), command));
  assert.ok(result.ok, command.type + ' ' + result.reason);
}
async function setup(app, game) {
  const host = await connect(app, app.token);
  await commit(app, host, { type: 'select-game', gameId: game });
  if (game === 'uno')
    await commit(app, host, { type: 'set-play-mode', mode: 'test' });
  const players = [];
  for (const name of ['甲席', '乙席', '丙席', '丁席'].slice(
    0,
    game === 'uno' ? 2 : 4,
  )) {
    const { token } = await post(app, 'join', { name });
    const player = await connect(app, token);
    players.push(player);
    await commit(app, player, { type: 'ready', ready: true });
  }
  const first = await view(app, players[0].token);
  await commit(app, host, { type: 'set-owner', seatId: first.self.seatId });
  await commit(app, host, { type: 'start' });
  assert.equal((await view(app, host.token)).gameView.self, null);
  return players;
}
async function choose(app, players, game) {
  return waitFor(
    async () => {
      for (const player of players) {
        const v = await view(app, player.token);
        if (!v.decisionId || v.paused) continue;
        const legal = v.actions.filter(
          (a) =>
            !v.actionTiming?.some(
              (t) => t.actionType === a.type && t.remainingMs > 0,
            ),
        );
        const action =
          legal.find((a) => a.type === (game === 'uno' ? 'play' : 'offer')) ??
          legal[0];
        if (action)
          return {
            player,
            move: envelope(v, {
              type: 'game',
              decisionId: v.decisionId,
              action,
            }),
          };
      }
    },
    'No legal action available',
    18000,
  );
}
function snapshot(profile) {
  const reader = new DatabaseSync(join(profile, 'room.sqlite'), {
    readOnly: true,
  });
  try {
    assert.equal(reader.prepare('PRAGMA quick_check').get().quick_check, 'ok');
    const saved = readCurrentSave(reader);
    return {
      state: hash(JSON.stringify(saved.snapshot.state)),
      revision: saved.revision,
      branch: saved.branch,
      history: saved.history.length,
      release: saved.releaseRef,
    };
  } finally {
    reader.close();
  }
}
async function checkGame(game, prototype = false) {
  const profile = join(work, prototype ? 'tauri-' + game : game);
  await mkdir(profile);
  const launchHost = prototype ? openPrototype : open;
  const seated = prototype ? await seedPrototype(profile, game) : null;
  let app = await launchHost(profile);
  const players = seated
    ? await Promise.all(seated.map((token) => connect(app, token)))
    : await setup(app, game);
  if (prototype) {
    const restored = await view(app, players[0].token);
    assert.ok(restored.paused && restored.restored);
    await commit(app, players[0], { type: 'resume' });
  }
  const { player, move } = await choose(app, players, game);
  const before = snapshot(profile);
  assert.ok(manifest.releaseIds.includes(before.release));
  const lock = new DatabaseSync(join(profile, 'room.sqlite'));
  try {
    lock.exec('BEGIN IMMEDIATE');
    const failure = await send(player, move);
    assert.equal(failure.ok, false);
    assert.equal(failure.reason, 'save-or-action-failed');
    assert.deepEqual(snapshot(profile), before);
    assert.equal((await view(app, player.token)).revision, before.revision);
  } finally {
    lock.close();
  }
  const retry = await send(player, move);
  assert.ok(retry.ok, 'Retry failed ' + retry.reason);
  assert.deepEqual(await send(player, move), retry);
  const committed = snapshot(profile);
  assert.equal(committed.revision, before.revision + 1);
  assert.equal(committed.history, before.history + 1);
  const projections = async () =>
    Promise.all(
      players.map(async (p) =>
        hash(JSON.stringify((await view(app, p.token)).gameView)),
      ),
    );
  const privateViews = await projections();
  await shutdown(app);
  const recover = async (saved) => {
    app = await launchHost(profile);
    assert.deepEqual(snapshot(profile), {
      ...saved,
      revision: saved.revision + 1,
      branch: saved.branch + 1,
    });
    assert.deepEqual(await projections(), privateViews);
    const restored = await view(app, players[0].token);
    assert.ok(restored.paused && restored.restored);
    const owner = await connect(app, players[0].token);
    const stale = envelope(restored, { type: 'resume' });
    stale.branch = saved.branch;
    assert.equal((await send(owner, stale)).reason, 'stale-branch');
    return owner;
  };
  const owner = await recover(committed);
  await commit(app, owner, { type: 'resume' });
  const resumed = snapshot(profile);
  await shutdown(app, true);
  await recover(resumed);
  await shutdown(app);
  return {
    game,
    release: before.release,
    seats: players.length,
    action: move.command.action.type,
    initialRevision: before.revision,
    committedRevision: committed.revision,
    revisionBeforeCrash: resumed.revision,
    writeFailureRetriedOnce: true,
    duplicateReceipt: true,
    quickCheck: true,
    privateViewsRecoveredTwice: true,
    oldBranchRejectedTwice: true,
    forcedExitPortReleased: true,
    ...(prototype
      ? { normalWindowCloseSingleDrain: true }
      : { repeatedCloseSingleDrain: true }),
  };
}

try {
  const profile = join(work, 'bridge');
  await mkdir(profile);
  const refused = start(options.release, profile, ['--verify-bridge']);
  assert.deepEqual(await refused.closed, [2, null]);
  const bridge = start(options.debug, profile, ['--verify-bridge']);
  assert.deepEqual(await bridge.closed, [0, null]);
  assert.ok(bridge.lines.includes('bridge-probe=passed'));
  assert.ok(bridge.lines.includes('controller-muted=true'));
  assert.ok(bridge.lines.includes('service-stopped=drained'));
  const ready = bridge.lines.find((line) =>
    line.startsWith('service-ready-ms='),
  );
  await portReleased({
    origin: 'http://127.0.0.1:' + ready.match(/port=(\d+)$/)[1],
  });
  report.bridge = { releaseProbeRejected: true, debugProbePassed: true };
  for (const game of ['uno', 'modern-art']) {
    console.log('Checking ' + game);
    report.cases.push(await checkGame(game));
  }
  if (options['tauri-games']) {
    report.prototypeCases = [];
    for (const game of ['uno', 'modern-art']) {
      console.log('Checking Tauri Release ' + game);
      report.prototypeCases.push(await checkGame(game, true));
    }
  }
  report.result = 'passed';
} finally {
  for (const socket of sockets) socket.disconnect();
  for (const child of live) child.kill();
  for (const client of sessions) await client.close().catch(() => {});
  const result = JSON.stringify(report, null, 2) + '\n';
  await writeFile(evidence, result, { flag: 'wx' });
  if (process.env.TABLEMAX_TEST_OUTPUT_DIR)
    await writeFile(
      join(process.env.TABLEMAX_TEST_OUTPUT_DIR, 'results.json'),
      result,
    );
}
