import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import {
  readFileSync,
  readdirSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  lstatSync,
} from 'node:fs';
import { basename, resolve, join, relative, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as wait } from 'node:timers/promises';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { inventory } from '../../build/module-build.mjs';
import { recordSignedCheck } from '../../maintenance/task-outputs.mjs';
import { runtimeCatalog } from '../../release/catalog-history.mjs';
import { launchTestBrowser } from '../support/browser-test.mjs';
import { hasTableChunks, tableSelector } from '../support/table-scene.mjs';

assertWorkspaceRoot();
const { io } = createRequire(resolve('apps/web/package.json'))(
  'socket.io-client',
);
const [, , arg, peerOrScene, sceneMode] = process.argv;
const threeClients =
  process.argv.length === 4 && peerOrScene?.startsWith('--seated=');
const alternate = threeClients ? undefined : peerOrScene;
const sample = threeClients ? peerOrScene.slice(9) : null;
if (threeClients) assert.match(sample, /^[a-z][a-z0-9-]{0,62}$/);
assert(
  arg &&
    (process.argv.length === 3 ||
      threeClients ||
      (process.argv.length === 5 &&
        alternate &&
        ['before', 'after'].includes(sceneMode))),
  'Pass an isolated app followed by --seated=run, or by a peer app in the same task and before/after',
);
const sceneMarkers = {
  'pokemon-encounters': 'data-garden',
  'modern-art': 'data-ma-world',
  'power-grid': 'data-pg-world',
  rummikub: 'data-rk-world',
  uno: 'data-uno-world',
  avalon: 'data-av-world',
  manila: 'data-mn-world',
  ra: 'data-ra-world',
};
const home = resolve(arg),
  local = relative(resolve('tmp'), home).split(sep);
assert(
  local.length >= 2 && local.every((part) => /^[a-zA-Z0-9_-]+$/.test(part)),
);
for (let i = 0; i <= local.length; i++)
  assert(!lstatSync(resolve('tmp', ...local.slice(0, i))).isSymbolicLink());
let output;
if (threeClients) {
  assert.equal(local.length, 3);
  assert.match(local[0], /^[a-z0-9][a-z0-9-]{0,80}$/);
  assert.match(local[1], /^source-runtime-[A-Za-z0-9]{6}$/);
  assert.equal(local[2], 'app');
  const { localFile } = await import('../runner/evidence.mjs');
  const parent = localFile(
    process.cwd(),
    'artifacts/maintenance/' + local[0] + '/seated',
  );
  mkdirSync(parent, { recursive: true });
  output = localFile(parent, sample);
  mkdirSync(output);
}
const work = mkdtempSync(join(resolve('tmp', local[0]), 'save-verification-'));
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const hash = (buf) => createHash('sha256').update(buf).digest('hex');
const archive = join(home, 'preinstalled-games');
const library = read(join(home, 'web/catalog.json'));
const catalog = runtimeCatalog(read(join(archive, 'catalog.json')).payload);
const selected = read(join(archive, 'bootstrap.json')).releaseIds;
assert.equal(catalog.releases.length, 8);
assert.deepEqual(
  [...selected].sort(),
  catalog.releases.map((r) => r.releaseId).sort(),
);
const server = join(home, 'server.cjs');
const frozen = read(join(home, '..', 'source-runtime.json'));
assert.equal(frozen.kind, 'isolated-source-test');
assert.equal(frozen.verification.passed, true);
assert.equal(relative(frozen.app, home), '');
assert.deepEqual(await inventory(home), frozen.files);
const dataIdentity = {
  buildVersion: read(join(home, 'package.json')).buildVersion,
  buildSha256: hash(JSON.stringify(frozen.files)),
};
assert.equal(dataIdentity.buildVersion, frozen.buildVersion);
// Exercise the other complete build against this save without ever giving
// it a write-capable session. The original service must then resume the room.
async function alternateRuntime(path) {
  const root = resolve(path);
  const parts = relative(resolve('tmp', local[0]), root).split(sep);
  assert.equal(parts.length, 2);
  assert.match(parts[0], /^source-runtime-[a-zA-Z0-9]{6}$/);
  assert.equal(parts[1], 'app');
  for (const dir of [join(root, '..'), root])
    assert(!lstatSync(dir).isSymbolicLink());
  const manifest = read(join(root, '..', 'source-runtime.json'));
  assert.equal(manifest.kind, 'isolated-source-test');
  assert.equal(relative(manifest.app, root), '');
  assert.equal(manifest.verification.passed, true);
  assert.deepEqual(await inventory(root), manifest.files);
  const buildSha256 = hash(JSON.stringify(manifest.files));
  assert.notEqual(buildSha256, dataIdentity.buildSha256);
  const buildVersion = read(join(root, 'package.json')).buildVersion;
  assert.equal(buildVersion, manifest.buildVersion);
  const other = join(root, 'preinstalled-games');
  const ids = read(join(other, 'bootstrap.json')).releaseIds;
  const releases = runtimeCatalog(
    read(join(other, 'catalog.json')).payload,
  ).releases;
  assert.deepEqual([...ids].sort(), releases.map((r) => r.releaseId).sort());
  const mapping = (rows) => rows.map((r) => [r.gameId, r.variantId]).sort();
  assert.deepEqual(mapping(releases), mapping(catalog.releases));
  assert.deepEqual(
    releases.map((r) => r.gameId).sort(),
    Object.keys(sceneMarkers).sort(),
  );
  assert(
    ids.every((id) => !selected.includes(id)),
    'Partial scene switch',
  );
  return {
    root,
    files: manifest.files,
    dataIdentity: { buildVersion, buildSha256 },
    ids,
  };
}
const peer = alternate && (await alternateRuntime(alternate));
const report = {
  scope: threeClients
    ? 'Full synthetic tables. Isolated signed runtime, three independent loopback clients, no installer or device claim.'
    : 'isolated compiled service and signed preinstalled games, no installer',
  dataIdentity,
  alternate: peer && { dataIdentity: peer.dataIdentity, releaseIds: peer.ids },
  sceneMode,
  results: [],
  status: 'running',
};
console.log('Evidence', work);
const gamesDir = join(work, 'games');
const spawnOptions = {
  cwd: home,
  windowsHide: true,
  env: {
    ...process.env,
    TMP: work,
    TEMP: work,
    TABLEMAX_AUTO_MAINTENANCE: '0',
  },
};
function snapshot(dir) {
  const files = {};
  function visit(root) {
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      assert(!entry.isSymbolicLink());
      const path = join(root, entry.name);
      if (entry.isDirectory()) visit(path);
      else
        files[relative(dir, path)] = [
          hash(readFileSync(path)),
          lstatSync(path, { bigint: true }).mtimeNs.toString(),
        ];
    }
  }
  visit(dir);
  return files;
}
function inspect(config, expected, app = home) {
  const before = snapshot(config.dataDir);
  const r = spawnSync(
    process.execPath,
    [join(app, 'server.cjs'), '--desktop-preflight'],
    {
      ...spawnOptions,
      cwd: app,
      input: JSON.stringify(config),
      encoding: 'utf8',
      timeout: 30000,
    },
  );
  if (r.error) throw r.error;
  const result = JSON.parse(r.stdout);
  assert.equal(
    result.type,
    expected === 'compatible' ? 'preflight' : 'error',
    result.message,
  );
  assert.equal(result.status ?? result.message, expected);
  assert.equal(r.status, expected === 'compatible' ? 0 : 1);
  assert.deepEqual(
    snapshot(config.dataDir),
    before,
    'Data changed during preflight',
  );
}
async function open(config, action) {
  const child = spawn(process.execPath, [server, '--desktop-pipe'], {
    ...spawnOptions,
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  const closed = once(child, 'exit');
  const lines = createInterface({ input: child.stdout });
  const send = (data) => child.stdin.write(JSON.stringify(data) + '\n');
  const timer = setTimeout(() => child.kill(), 60000);
  let socket;
  try {
    send({ type: 'start', config });
    let ready;
    for await (const line of lines) {
      const msg = JSON.parse(line);
      if (msg.type === 'error') throw new Error(msg.message);
      if (msg.type === 'ready') {
        ready = msg;
        break;
      }
    }
    assert(ready, 'No service ready event');
    const origin = 'http://127.0.0.1:' + ready.port;
    async function view() {
      const response = await fetch(origin + '/api/session/view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: ready.hostToken }),
        signal: AbortSignal.timeout(5000),
      });
      const r = await response.json();
      assert(r.ok);
      return r.view;
    }
    socket = io(origin, {
      auth: { token: ready.hostToken },
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
    await once(socket, 'room:view', { signal: AbortSignal.timeout(10000) });
    async function command(command) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const { revision, instanceId, branch } = await view();
        const reply = await socket.timeout(8000).emitWithAck('room:command', {
          revision,
          instanceId,
          branch,
          actionId: randomUUID(),
          command,
        });
        if (
          !reply.ok &&
          command.type === 'pause' &&
          reply.reason === 'stale-revision'
        )
          continue;
        assert.equal(reply.ok, true, command.type + ' ' + reply.reason);
        return view();
      }
      throw new Error('Unstable revision on pause');
    }
    async function render(release) {
      const code = catalog.blobs.find((b) => b.id === release.code);
      assert(code);
      const table = hasTableChunks(release.gameId, code);
      const scene =
        table &&
        code.files.find((file) =>
          /^web\/assets\/(?:table|official)-[^/]+\.js$/.test(file.path),
        );
      let loadedScene;
      const page = await browser.newPage({
        viewport: { width: 1280, height: 720 },
      });
      const problems = [];
      const entry =
        '/game-packages/' +
        release.releaseId +
        '/' +
        release.module.entries.web;
      let loaded = false;
      try {
        await page.route('**/*', (route) => {
          const url = new URL(route.request().url());
          if (url.origin === origin) return route.continue();
          problems.push('unexpected remote request');
          return route.abort();
        });
        page.on('pageerror', (error) => problems.push(error.name));
        page.on('response', (response) => {
          const path = new URL(response.url()).pathname;
          if (response.ok() && path === entry) loaded = true;
          if (
            scene &&
            response.ok() &&
            path === '/game-packages/' + release.releaseId + '/' + scene.path
          )
            loadedScene = response;
          if (response.status() >= 400)
            problems.push(response.status() + ' ' + path);
        });
        await page.addInitScript(
          ({ expected, token }) => {
            if (location.origin === expected)
              sessionStorage.setItem('tablemax-host', token);
          },
          { expected: origin, token: ready.hostToken },
        );
        await page.goto(origin + '/host/game');
        await page.waitForFunction(
          (url) =>
            location.pathname === '/host/game' &&
            performance.getEntriesByName(url).length > 0 &&
            !document.querySelector('.game-loading') &&
            document.querySelectorAll('#root button').length > 0 &&
            document.querySelector('#root')?.textContent?.trim().length > 10,
          origin + entry,
          { timeout: 15000 },
        );
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        if (table) {
          await page.locator(tableSelector(release.gameId)).waitFor();
          await page
            .getByRole('button', { name: '继续游戏', exact: true })
            .waitFor();
          assert(
            loadedScene,
            'Restored table must load the selected release scene',
          );
          const bytes = await loadedScene.body();
          assert.equal(bytes.length, scene.size);
          assert.equal(hash(bytes), scene.sha256);
          assert.equal(
            await page.locator('main[data-table-active]').count(),
            1,
          );
          assert.equal(await page.locator('[data-table-scene]').count(), 0);
        }
        if (peer) {
          const marker = sceneMarkers[release.gameId];
          const cover = library.find(
            (item) => item.id === release.gameId,
          )?.cover;
          assert.equal(cover, `/games/${release.gameId}/metadata/cover.webp`);
          const decoded = await page.evaluate(async (url) => {
            const image = new Image();
            image.src = url;
            await image.decode();
            return image.naturalWidth > 0 && image.naturalHeight > 0;
          }, cover);
          assert(decoded, 'Expected a readable catalog cover');
          await page.locator('main').first().waitFor({ state: 'visible' });
          if (table) {
            assert.equal(
              sceneMode,
              'after',
              'Unexpected new table in historical baseline',
            );
            assert.equal(
              await page
                .locator('main[data-table-active]')
                .getAttribute('data-table-game'),
              release.gameId,
            );
          } else {
            const active = await page.evaluate(
              (markers) =>
                markers.filter((name) =>
                  document.querySelector('[' + name + ']'),
                ),
              Object.values(sceneMarkers),
            );
            assert.deepEqual(active, sceneMode === 'after' ? [marker] : []);
          }
        }
        const screenshot = await page.screenshot({ animations: 'disabled' });
        assert(loaded, 'Expected the selected, signed Web entry');
        assert.deepEqual(problems, []);
        return hash(screenshot);
      } finally {
        await page.close();
      }
    }
    return await action({
      view,
      command,
      render,
      ...(threeClients && { origin, hostToken: ready.hostToken }),
    });
  } finally {
    socket?.disconnect();
    if (child.exitCode === null && !child.killed)
      child.stdin.end('{"type":"stop"}\n');
    const [code] = await closed;
    clearTimeout(timer);
    assert.equal(code, 0, 'Service did not drain');
  }
}
const browser = await launchTestBrowser({
  headless: true,
  ...(threeClients && { channel: 'msedge' }),
});
const reportPath = output
  ? join(output, 'report.json')
  : join(work, 'verification.json');
if (threeClients) report.browser = browser.version();
try {
  for (const release of catalog.releases) {
    const { gameId, variantId, releaseId } = release;
    const key = gameId + '-' + (variantId ?? 'default');
    console.log('Starting', key);
    const dataDir = join(work, key);
    mkdirSync(dataDir);
    const config = {
      host: '127.0.0.1',
      port: 0,
      dataDir,
      webDir: join(home, 'web'),
      gamesDir,
      playMode: 'test',
      dataIdentity,
    };
    if (threeClients) {
      const { checkSignedClients } =
        await import('../support/signed-clients.mjs');
      const { safeHttpPort } = await import('../fixtures/safe-http-port.ts');
      const code = catalog.blobs.find((b) => b.id === release.code);
      assert(code && sceneMarkers[gameId]);
      const row = await open(
        { ...config, playMode: 'play', port: await safeHttpPort() },
        (service) =>
          checkSignedClients({
            browser,
            release,
            code,
            blobs: catalog.blobs,
            output,
            service,
            io,
            marker: sceneMarkers[gameId],
          }),
      );
      report.results.push(row);
      writeFileSync(
        join(work, 'seated-progress.json'),
        JSON.stringify(report, null, 2) + '\n',
      );
      continue;
    }
    const before = await open(config, async ({ command, view }) => {
      if ((await view()).game?.id !== gameId)
        await command({ type: 'select-game', gameId });
      if (variantId && (await view()).game?.releaseRef !== releaseId)
        await command({ type: 'select-variant', variantId });
      assert.equal((await view()).game.releaseRef, releaseId);
      for (let n = 0; n < release.module.catalog.min; n++)
        await command({
          type: 'add-bot',
          name: '验证' + (n + 1),
          difficulty: 'default',
        });
      await command({ type: 'start' });
      const limit = performance.now() + 16000;
      while (!(await view()).history.length && performance.now() < limit)
        await wait(60);
      const paused = await command({ type: 'pause' });
      assert(paused.history.length > 0, 'No saved Worker decision');
      return paused;
    });
    inspect(config, 'compatible');
    for (const buildVersion of ['1.0.9.60000', '1.1.0.0'])
      inspect(
        { ...config, dataIdentity: { ...dataIdentity, buildVersion } },
        'data-origin-incompatible',
      );
    inspect(
      {
        ...config,
        dataIdentity: { ...dataIdentity, buildSha256: '0'.repeat(64) },
      },
      'data-origin-incompatible',
    );
    if (peer) {
      inspect(
        {
          ...config,
          dataIdentity: peer.dataIdentity,
          webDir: join(peer.root, 'web'),
          gamesDir: join(work, 'alternate-games'),
        },
        'data-origin-incompatible',
        peer.root,
      );
      inspect(config, 'compatible');
    }
    const result = await open(config, async ({ view, command, render }) => {
      const resumed = await view();
      assert.equal(resumed.game.releaseRef, releaseId);
      assert.equal(resumed.instanceId, before.instanceId);
      assert.equal(resumed.branch, before.branch + 1);
      assert.equal(resumed.paused, true);
      assert.deepEqual(resumed.gameView, before.gameView);
      assert.deepEqual(resumed.history, before.history);
      const hostRenderSha256 = await render(release);
      const rolled = await command({
        type: 'rollback',
        checkpointId: resumed.history.at(-1).id,
      });
      assert.equal(rolled.branch, resumed.branch + 1);
      assert.equal(rolled.history.length, before.history.length - 1);
      assert.equal(rolled.paused, true);
      return {
        key,
        releaseId,
        historyCount: before.history.length,
        hostRenderSha256,
        alternateRejectedWithoutWrites: peer ? true : undefined,
        rollback: true,
      };
    });
    inspect(config, 'compatible');
    report.results.push(result);
  }
  assert.deepEqual(await inventory(home), frozen.files);
  if (peer) assert.deepEqual(await inventory(peer.root), peer.files);
  assert.equal(report.results.length, catalog.releases.length);
  report.status = 'passed';
} catch (error) {
  report.status = 'failed';
  throw error;
} finally {
  await browser.close();
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', {
    flag: 'wx',
  });
}
if (process.env.TABLEMAX_TASK_ID === local[0] && !alternate)
  recordSignedCheck(process.cwd(), local[0], basename(work), local[1], sample);
console.log(report.status, report.results.length);
