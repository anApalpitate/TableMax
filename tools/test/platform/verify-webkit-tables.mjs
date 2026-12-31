import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { phoneBox, phoneTable } from '../support/viewport-matrix.mjs';
import {
  checkTablePaint,
  leaveTable,
  tableSelector,
} from '../support/table-scene.mjs';
const games = [
  'manila',
  'ra',
  'rummikub',
  'pokemon-encounters',
  'power-grid',
  'modern-art',
  'uno',
  'avalon',
];
const displays = (client) =>
  client.page
    .workers()
    .filter((worker) => worker.url().endsWith('/scene-worker.js'));
function geometry(root) {
  const field = root.querySelector('main[data-table-active]');
  const layer = field?.querySelector('.tm-pilot-stage');
  const canvas = layer?.querySelector('canvas');
  return {
    width: innerWidth,
    height: innerHeight,
    muted: localStorage.getItem('tablemax-sound-muted') === 'true',
    quality: field?.dataset.quality,
    frame: layer?.dataset.frame ?? null,
    canvas: canvas ? [canvas.width, canvas.height] : null,
    thread: canvas?.dataset.renderer ?? null,
    inputs: layer
      ? performance
          .getEntriesByType('resource')
          .filter((entry) => /\.(pck|wasm)$/.test(entry.name))
          .map((entry) => [
            new URL(entry.name).pathname.split('.').at(-1),
            entry.decodedBodySize,
          ])
      : [],
    role: field?.dataset.playerTable,
    overflow: document.documentElement.scrollWidth - innerWidth,
  };
}
await verifyTable(
  'catalog',
  async (env) => {
    assert.equal(env.browser.browserType().name(), 'webkit');
    const report = env.report;
    report.environment = `Playwright WebKit on ${process.platform}/${process.arch}. Desktop and simulated phone. No native Safari or WKWebView result.`;
    await withTable(
      env,
      {
        scene: 'webkit',
        catalog: true,
        lobby: true,
        names: ['山雀', '秋叶', '晴空'],
      },
      async ({
        open,
        host,
        hostToken,
        view,
        tokens,
        send,
        submissions,
        service,
      }) => {
        await send(hostToken, { type: 'set-play-mode', mode: 'test' });
        const phone = await open('phone', tokens[0]);
        const desk = await open('desktop', tokens[1]);
        const light = await open('desktop', tokens[2], { surface: 'flat' });
        const clients = [phone, desk, light];
        const requests = new Map();
        const docs = await Promise.all(
          clients.map((c) => c.frame.locator('html').elementHandle()),
        );
        const steps = new Map();
        const diagnostics = (report.diagnostics = []);
        let current = 'box';
        for (const client of clients) {
          const loaded = [];
          requests.set(client, loaded);
          client.page.on('request', (request) => {
            const path = new URL(request.url()).pathname;
            if (/\.(pck|wasm)$|\/godot\.js$/.test(path)) loaded.push(path);
          });
          client.page.on('console', (msg) => {
            if (msg.type() === 'error' || msg.text().startsWith('[table-3d]')) {
              const kind = msg.text().includes('Refused to apply a stylesheet')
                ? 'snapshot-style'
                : msg.text().includes('glBlitFramebuffer')
                  ? 'webgl-blit'
                  : msg.text().includes('PagedAllocator')
                    ? 'allocator-exit'
                    : 'other';
              diagnostics.push({
                game: current,
                device: client.device,
                step: steps.get(client) ?? 'box',
                kind,
              });
              console.log(
                client.device,
                msg.text().split('\n')[0].slice(0, 148),
              );
            }
          });
          await client.frame.locator('.box-screen').waitFor();
          const loads = await client.frame
            .locator('html')
            .evaluate(
              () =>
                performance
                  .getEntriesByType('resource')
                  .filter((e) => /\.(wasm|pck)$|\/godot\.js$/.test(e.name))
                  .length,
            );
          assert.equal(loads, 0);
        }
        report.available = await phone.page.evaluate(() => ({
          gl: !!document.createElement('canvas').getContext('webgl2'),
          wasm: !!window.WebAssembly,
          offscreen: typeof OffscreenCanvas === 'function',
          fullscreen: !!document.fullscreenEnabled,
          orientation: typeof screen.orientation?.lock === 'function',
        }));
        const results = (report.tables = []);
        const lightTables = (report.lightTables = []);
        for (const id of games) {
          const selector = tableSelector(id);
          current = id;
          for (const c of clients) steps.set(c, 'loading');
          await send(hostToken, { type: 'select-game', gameId: id });
          if (id === 'avalon') {
            for (const name of ['微风', '蓝天']) {
              const joined = await service.room.join(name);
              assert(joined.token);
              tokens.push(joined.token);
            }
          }
          for (const token of tokens)
            if (
              !host().seats.find((s) => s.id === view(token).self.seatId).ready
            )
              await send(token, { type: 'ready', ready: true });
          await phone.sync();
          await desk.sync();
          await light.sync();
          const from = new Map(clients.map((c) => [c, requests.get(c).length]));
          await phone.page.setViewportSize(phoneBox);
          await phone.page.locator('[data-turn-to=landscape][open]').waitFor();
          const t0 = performance.now();
          await send(hostToken, { type: 'start' });
          const revision = host().revision;
          const count = submissions();
          await phone.page
            .locator('.phone-orientation-guard[data-turn-to=landscape]')
            .waitFor({ timeout: 40000 });
          // Windows WebKit shares a single GPU process. Let the desktop
          // finish its first paint while the phone is still behind its real
          // orientation guard, then turn the same phone on the same revision.
          // Both clients must reach their renderer's ready state.
          for (const c of [desk, phone, light]) {
            const index = clients.indexOf(c);
            if (c === phone) {
              await phone.page.locator('[data-player-root][inert]').waitFor();
              assert.equal(submissions(), count);
              assert.equal(host().revision, revision);
              await phone.page.setViewportSize(phoneTable);
              await phone.page
                .locator('[data-player-root]:not([inert])')
                .waitFor({ timeout: 40000 });
            }
            await c.frame.locator(selector).first().waitFor({ timeout: 40000 });
            const record = {
              id,
              device: c.device,
              controls: performance.now() - t0,
            };
            const flat = c === light;
            (flat ? lightTables : results).push(record);
            if (id === 'manila' && !flat) {
              // A page-thread WebKit renderer may block the main thread while
              // starting Godot. Wait for its first actual frame before querying
              // the controls a second time. Keep the paint deadline and checks.
              steps.set(c, 'first-frame');
              await c.frame
                .locator(
                  selector +
                    ' .mh-view[data-render=stage] [data-frame=ready][data-drawn=yes] canvas[data-renderer]',
                )
                .waitFor({ timeout: 65000 });
            }
            record.surface = await checkTablePaint(c.frame, id, c.device, flat);
            record.ready = performance.now() - t0;
            steps.set(c, 'capture');
            const data = (record.view = await c.capture(
              id + (flat ? '-light' : ''),
              geometry,
            ));
            record.runtime = requests.get(c).slice(from.get(c));
            steps.set(c, 'playing');
            assert.equal(data.role, 'landscape');
            assert(
              data.width > data.height && data.overflow <= 1 && data.muted,
              JSON.stringify(data),
            );
            assert.equal(data.quality, flat ? 'light' : 'standard');
            if (flat || id !== 'manila') {
              assert.equal(data.frame, null);
              assert.equal(data.canvas, null);
              assert.deepEqual(record.runtime, []);
              assert.equal(displays(c).length, 0);
            } else {
              assert.equal(data.frame, 'ready', id + ' ' + c.device);
              assert(data.canvas.every((v) => v > 0));
              assert.ok(data.thread === 'page' || data.thread === 'worker');
              assert.ok(
                record.runtime.filter((path) => path.endsWith('/godot.js'))
                  .length <= 1,
              );
              if (data.thread === 'page') {
                assert(
                  data.inputs.some(
                    ([type, bytes]) => type === 'pck' && bytes > 0,
                  ),
                );
                assert(
                  data.inputs.some(
                    ([type, bytes]) => type === 'wasm' && bytes > 0,
                  ),
                );
              } else {
                assert.ok(
                  record.runtime.filter((path) => path.endsWith('.pck'))
                    .length <= 1,
                );
              }
            }
            assert(await docs[index].evaluate((el) => el.isConnected));
          }
          if (id === 'manila') {
            await phone.frame
              .getByRole('button', { name: '航次账册', exact: true })
              .tap();
            const ledger = phone.frame.getByRole('dialog', {
              name: '航次账册',
            });
            await ledger.waitFor();
            await phone.page.keyboard.press('Escape');
            await ledger.waitFor({ state: 'detached' });
            const stopped = displays(phone).map((worker) =>
              worker.waitForEvent('close', { timeout: 8000 }),
            );
            await phone.page.setViewportSize(phoneBox);
            await phone.page
              .locator('.phone-orientation-guard[data-turn-to=landscape][open]')
              .waitFor();
            await phone.page.locator('[data-player-root][inert]').waitFor();
            await Promise.all(stopped);
            assert.equal(displays(phone).length, 0);
            assert.equal(host().revision, revision);
            assert.equal(submissions(), count);
            await phone.page.setViewportSize(phoneTable);
            await phone.page
              .locator('[data-player-root]:not([inert])')
              .waitFor();
            report.rotationReturn = await checkTablePaint(
              phone.frame,
              id,
              'phone',
            );
            assert(await docs[0].evaluate((el) => el.isConnected));
          }
          for (const c of clients) {
            steps.set(c, 'leaving');
            const stopped = displays(c).map((worker) =>
              worker.waitForEvent('close', { timeout: 8000 }),
            );
            await leaveTable(c);
            await Promise.all(stopped);
            assert.equal(displays(c).length, 0);
            assert.equal(await c.frame.locator('.tm-pilot-stage').count(), 0);
            assert.equal(
              await c.frame
                .locator('html')
                .evaluate(() => 'TableMaxSurface' in window),
              false,
            );
          }
          assert.deepEqual(phone.page.viewportSize(), phoneTable);
          assert.equal(host().revision, revision);
          assert.equal(submissions(), count);
          await send(hostToken, { type: 'end' });
        }
        assert.equal(results.length, 16);
        assert.equal(lightTables.length, 8);
      },
    );
  },
  undefined,
  { webkitFixture: true },
);
