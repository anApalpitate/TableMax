import assert from 'node:assert/strict';
import { randomUUID, createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { join, resolve, relative } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import {
  activeTask,
  safe,
  recordOutputs,
} from '../../maintenance/task-outputs.mjs';
import { inventory } from '../../build/module-build.mjs';
import { inspectDesktopFixtureBuild } from '../support/desktop-fixture-binding.mjs';
import { captureReportScreenshot } from '../support/report-screenshots.mjs';
import {
  checkTablePaint,
  hasTableChunks,
  tableSelector,
} from '../support/table-scene.mjs';

assertWorkspaceRoot();
const [, , id, label, dir] = process.argv;
assert.equal(process.argv.length, 5);
assert.equal(process.env.TABLEMAX_TASK_ID, id);
const task = activeTask(process.cwd(), id);
assert(task);
assert.match(label, /^[a-z][a-z0-9-]{1,46}$/);
assert.match(dir, /^source-runtime-[A-Za-z0-9]{6}$/);
const runtime = safe(process.cwd(), task.work + '/' + dir);
const app = join(runtime, 'app');
const read = async (file) => JSON.parse(await readFile(file, 'utf8'));
const frozen = await read(join(runtime, 'source-runtime.json'));
assert.equal(frozen.kind, 'isolated-source-test');
assert(frozen.verification.passed && relative(frozen.app, app) === '');
assert.deepEqual(await inventory(app), frozen.files);
const catalog = (await read(join(app, 'preinstalled-games/catalog.json')))
  .payload;
const markers = {
  manila: '[data-mn-world]',
  ra: '[data-ra-world]',
  'power-grid': '[data-pg-world]',
  rummikub: '[data-rk-world]',
  'pokemon-encounters': '[data-garden]',
  'modern-art': '[data-ma-world]',
  uno: '[data-uno-world]',
  avalon: '[data-av-world]',
};
const games = Object.keys(markers).map((id) => {
  const release = catalog.releases.find((r) => r.gameId === id);
  assert(release);
  const code = catalog.blobs.find((b) => b.id === release.code);
  assert(code);
  const table = hasTableChunks(id, code);
  return {
    id,
    variantId: release.variantId,
    ref: release.releaseId,
    table,
    spatial: !table && !!release.resourceMap[id + '/table.pck'],
  };
});
assert.equal(catalog.releases.length, games.length);
const { io } = createRequire(resolve('apps/web/package.json'))(
  'socket.io-client',
);
const records = [];
const players = [];
const errors = [];
const dirPath = safe(process.cwd(), task.work + '/scratch/' + label + '.json');
const out = safe(process.cwd(), task.output + '/' + label);
await mkdir(safe(process.cwd(), task.work + '/scratch'), { recursive: true });
await mkdir(out);
const notes = {
  scope:
    'Hidden signed Windows program and actual management WebView2. Isolated test-only storage and simulated seats. No installer, human or LAN claim.',
  records,
  errors,
};
try {
  const fixture = await inspectDesktopFixtureBuild(
    join(app, 'TableMax.exe'),
    resolve(task.work),
    games,
    async ({ host, origin, game, current, command, view }) => {
      assert.equal(current.game.releaseRef, game.ref);
      assert.equal(current.self.role, 'host');
      assert.equal(current.self.seatId, null);
      assert.deepEqual(current.actions, []);
      const started = performance.now();
      host.setDefaultTimeout(24000);
      await host.locator('.box-screen').waitFor();
      if (!records.length) {
        host.on('pageerror', (e) => errors.push(e.name));
        notes.agent = await host.evaluate(
          () => navigator.userAgent.match(/Edg\/[\d.]+/)?.[0] ?? 'WebView2',
        );
        assert.equal(
          await host.locator('.table-playfield, [data-table-scene]').count(),
          0,
        );
        const warm = await host.evaluate(
          () =>
            performance
              .getEntriesByType('resource')
              .filter((r) => /\.(wasm|pck)$/.test(r.name)).length,
        );
        assert.equal(warm, 0);
      }
      const seats = game.id === 'avalon' ? 5 : 3;
      while (players.length < seats) {
        const reply = await fetch(origin + '/api/session/join', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: '演示席' + (players.length + 1),
            requestKey: randomBytes(32).toString('hex'),
          }),
          signal: AbortSignal.timeout(8000),
        });
        const body = await reply.json();
        assert(reply.ok && body.ok && body.token, 'Could not join fixture');
        const socket = io(origin, {
          auth: { token: body.token },
          transports: ['websocket'],
          forceNew: true,
          reconnection: false,
          autoConnect: false,
        });
        players.push(socket);
        const ready = once(socket, 'room:view', {
          signal: AbortSignal.timeout(12000),
        });
        socket.connect();
        await ready;
      }
      for (const [i, socket] of players.entries()) {
        const state = await view();
        if (!state.seats[i].ready) {
          const reply = await socket
            .timeout(12000)
            .emitWithAck('room:command', {
              actionId: randomUUID(),
              instanceId: state.instanceId,
              branch: state.branch,
              revision: state.revision,
              command: { type: 'ready', ready: true },
            });
          assert.equal(reply.ok, true, reply.reason);
        }
      }
      const when = performance.now();
      await command({ type: 'start' });
      const frame = host
        .locator(game.table ? tableSelector(game.id) : markers[game.id])
        .first();
      await frame.waitFor();
      const record = {
        id: game.id,
        seats,
        controlsMs: performance.now() - when,
        setupMs: when - started,
      };
      records.push(record);
      if (game.table) {
        record.surface = await checkTablePaint(host, game.id, 'host');
        record.paintedMs = performance.now() - when;
      } else if (game.spatial) {
        await frame
          .locator('[data-table-scene=ready] canvas')
          .waitFor({ timeout: 45000 });
        record.paintedMs = performance.now() - when;
      }
      record.view = await frame.evaluate((el) => {
        const layer = el.querySelector('[data-table-scene]');
        const canvas = layer?.querySelector('canvas');
        return {
          mode: el.closest('.spatial-table[data-table-active]')
            ? 'table'
            : (layer?.dataset.tableScene ?? 'flat'),
          canvas: canvas ? [canvas.width, canvas.height] : null,
          renderer: canvas?.dataset.renderer ?? null,
          canvases: document.querySelectorAll('[data-table-scene] canvas')
            .length,
          width: innerWidth,
          height: innerHeight,
          overflow: document.documentElement.scrollWidth - innerWidth,
          privateFields: document.querySelectorAll(
            '[data-mn-wallet],.private-peek,[data-own-rack],[data-av-secret]',
          ).length,
        };
      });
      assert.equal(
        record.view.mode,
        game.table ? 'table' : game.spatial ? 'ready' : 'flat',
      );
      assert.equal(record.view.canvases, game.spatial ? 1 : 0);
      assert.equal(record.view.privateFields, 0);
      assert(record.view.overflow <= 1);
      const png = await captureReportScreenshot(
        host,
        { path: join(out, game.id + '.png'), animations: 'disabled' },
        'process',
      );
      record.sha256 = createHash('sha256').update(png).digest('hex');
      const playing = await view();
      assert(
        playing.status === 'playing' &&
          playing.self.seatId === null &&
          !playing.actions.length,
      );
      await command({ type: 'end', returnToLobby: true });
      await host.locator('.box-screen').waitFor();
      await host
        .locator('.table-playfield, [data-table-scene]')
        .waitFor({ state: 'detached' });
      console.log(
        game.id,
        record.view.mode,
        record.view.width + 'x' + record.view.height,
      );
    },
  );
  notes.runtime = fixture.runtime;
  assert.equal(records.length, 8);
  assert.deepEqual(errors, []);
  assert.deepEqual(await inventory(app), frozen.files);
  notes.result = 'passed';
} finally {
  for (const socket of players) socket.disconnect();
  await writeFile(dirPath, JSON.stringify(notes, null, 2) + '\n', {
    flag: 'wx',
  });
  if (notes.result === 'passed')
    recordOutputs(process.cwd(), id, 'scratch', [
      task.work + '/scratch/' + label + '.json',
    ]);
}
console.log(notes.result, records.length);
