import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { phoneBox, phoneTable } from '../support/viewport-matrix.mjs';
import {
  checkTablePaint,
  leaveTable,
  tableSelector,
} from '../support/table-scene.mjs';
const screens = {
  manila: '[data-mn-world]',
  ra: '[data-ra-world]',
  rummikub: tableSelector('rummikub'),
  'pokemon-encounters': tableSelector('pokemon-encounters'),
  'power-grid': tableSelector('power-grid'),
  'modern-art': tableSelector('modern-art'),
  uno: tableSelector('uno'),
  avalon: tableSelector('avalon'),
};
function geometry(root) {
  const layer = root.querySelector('[data-table-scene]');
  const canvas = layer?.querySelector('canvas');
  return {
    width: innerWidth,
    height: innerHeight,
    muted: localStorage.getItem('tablemax-sound-muted') === 'true',
    mode: root.querySelector('.spatial-table[data-table-active]')
      ? 'table'
      : (layer?.dataset.tableScene ?? 'flat'),
    canvas: canvas ? [canvas.width, canvas.height] : null,
    thread: canvas?.dataset.renderer ?? 'page',
    role: root.querySelector('main[data-player-table]')?.dataset.playerTable,
    overflow: document.documentElement.scrollWidth - innerWidth,
  };
}
await verifyTable(
  'catalog',
  async (env) => {
    assert.equal(env.browser.browserType().name(), 'webkit');
    const report = env.report;
    report.environment =
      'Playwright WebKit on Windows. Desktop and simulated phone. No Apple hardware or native Safari result.';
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
        const clients = [phone, desk];
        const docs = await Promise.all(
          clients.map((c) => c.frame.locator('html').elementHandle()),
        );
        const steps = new Map();
        const diagnostics = (report.diagnostics = []);
        let current = 'box';
        for (const client of clients) {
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
        for (const [id, selector] of Object.entries(screens)) {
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
          for (const [index, c] of [...clients.entries()].reverse()) {
            if (c === phone) {
              await phone.page
                .locator('iframe[data-player-frame][inert]')
                .waitFor();
              assert.equal(submissions(), count);
              assert.equal(host().revision, revision);
              await phone.page.setViewportSize(phoneTable);
              await phone.page
                .locator('iframe[data-player-frame]:not([inert])')
                .waitFor({ timeout: 40000 });
            }
            await c.frame.locator(selector).first().waitFor({ timeout: 40000 });
            const record = {
              id,
              device: c.device,
              controls: performance.now() - t0,
            };
            results.push(record);
            if (tableSelector(id)) {
              record.surface = await checkTablePaint(c.frame, id, c.device);
            } else {
              await c.frame
                .locator('[data-table-scene]:not([data-table-scene=pending])')
                .waitFor({ state: 'attached', timeout: 45000 });
            }
            record.ready = performance.now() - t0;
            steps.set(c, 'capture');
            const data = (record.view = await c.capture(id, geometry));
            steps.set(c, 'playing');
            assert.equal(data.role, 'landscape');
            assert(
              data.width > data.height && data.overflow <= 1 && data.muted,
              JSON.stringify(data),
            );
            if (tableSelector(id)) {
              assert.equal(data.mode, 'table');
              assert.equal(data.canvas, null);
            } else {
              assert.equal(data.mode, 'ready', id + ' ' + c.device);
              assert(data.canvas.every((v) => v > 0));
            }
            assert(await docs[index].evaluate((el) => el.isConnected));
          }
          if (id === 'manila') {
            await phone.frame
              .getByRole('button', { name: '账本', exact: true })
              .tap();
            const ledger = phone.frame.locator('.mn-ledger');
            await ledger.waitFor();
            await phone.page.keyboard.press('Escape');
            await ledger.waitFor({ state: 'detached' });
          }
          if (id === 'power-grid') {
            const light = await open('desktop', tokens[2], { surface: 'flat' });
            await light.frame.getByRole('link', { name: '进入牌桌' }).click();
            await light.frame.locator('[data-pg-world]').first().waitFor();
            const data = await light.capture('power-grid-light', geometry);
            assert.equal(data.mode, 'flat');
            assert.equal(data.canvas, null);
            assert(
              data.width > data.height && data.overflow <= 1 && data.muted,
            );
            await leaveTable(light);
            await light.page.close();
          }
          for (const c of clients) {
            steps.set(c, 'leaving');
            await leaveTable(c);
          }
          await phone.page.setViewportSize(phoneBox);
          assert.equal(host().revision, revision);
          assert.equal(submissions(), count);
          await send(hostToken, { type: 'end' });
        }
        assert.equal(results.length, 16);
      },
    );
  },
  undefined,
  { webkitFixture: true },
);
