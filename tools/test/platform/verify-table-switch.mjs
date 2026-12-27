import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { phoneBox, phoneTable } from '../support/viewport-matrix.mjs';
import {
  checkTablePaint,
  displayResources,
  leaveTable,
  tableSelector,
} from '../support/table-scene.mjs';

// One player document and one real catalog, with an isolated service. Measure
// visible layout and first paint separately. No reload between any two rooms.
await verifyTable('catalog', async (env) => {
  await withTable(
    env,
    {
      scene: 'switching',
      catalog: true,
      lobby: true,
      names: ['浮云', '小舟', '霞光', '新月'],
    },
    async ({
      open,
      send,
      host,
      hostToken,
      view,
      tokens,
      submissions,
      service,
    }) => {
      const me = tokens[0];
      const user = await open('phone', me);
      const { frame, page } = user;
      page.on('console', (msg) => {
        if (msg.text().startsWith('[table-3d]') || msg.type() === 'error')
          console.log('display', msg.text().split('\n')[0].slice(0, 165));
      });
      const seat = view(me).self.seatId;
      const doc = await frame.locator('html').elementHandle();
      const box = frame.locator('.box-screen');
      const scene = frame.locator('.mh-view .tm-pilot-stage');
      const worker = () =>
        page.workers().filter((w) => w.url().endsWith('/scene-worker.js'));
      const requests = [];
      const ids = new Set();
      const route = (r) => {
        const url = new URL(r.url());
        if (/\.(pck|wasm)$|\/godot\.js$/.test(url.pathname))
          requests.push(url.pathname);
      };
      page.on('request', route);
      await box.waitFor();
      assert.deepEqual(
        await doc.evaluate(() =>
          performance
            .getEntriesByType('resource')
            .filter((x) => /\.(pck|wasm)$|\/godot\.js$/.test(x.name))
            .map((x) => x.name),
        ),
        [],
      );
      const state = () =>
        doc.evaluate((el) => ({
          live: el.isConnected,
          table: document.querySelectorAll('main[data-player-table]').length,
          canvases: document.querySelectorAll('.tm-pilot-stage canvas').length,
          layers: document.querySelectorAll('.tm-pilot-stage').length,
          fields: document.querySelectorAll('.table-playfield').length,
          media: [...document.querySelectorAll('video,audio')].filter(
            (el) => !el.paused,
          ).length,
          ownsBridge: 'TableMaxSurface' in window,
          quality:
            document.querySelector('main[data-player-table]')?.dataset
              .quality ?? null,
          width: innerWidth,
          height: innerHeight,
        }));
      const active = [];
      env.report.switches = active;
      const flat = (env.report.lightTables = []);
      // Measure where startup blocks on the diagnostic browser. Only timings
      // are collected, never shader source, canvas data, or renderer identity.
      await doc.evaluate(() => {
        window.blocking = [];
        if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries())
              window.blocking.push({
                key: 'task',
                at: entry.startTime,
                duration: entry.duration,
              });
          });
          observer.observe({ type: 'longtask' });
        }
      });
      const start = async (gameId) => {
        await send(hostToken, { type: 'select-game', gameId });
        if (gameId === 'avalon' && tokens.length === 4) {
          const joined = await service.room.join('春雨');
          tokens.push(joined.token);
        }
        await user.sync();
        assert.equal(host().game.id, gameId);
        for (const token of tokens)
          if (!host().seats.find((s) => s.id === view(token).self.seatId).ready)
            await send(token, { type: 'ready', ready: true });
        const from = requests.length;
        await doc.evaluate(() => {
          const start = performance.now();
          const times = [];
          let last = performance.now();
          const loop = (now) => {
            if (now > last) times.push(now - last);
            last = now;
            window.pulse = requestAnimationFrame(loop);
          };
          window.pulse = requestAnimationFrame(loop);
          window.done = () => {
            cancelAnimationFrame(window.pulse);
            const sorted = times.sort((a, b) => a - b);
            return {
              samples: times.length,
              p95: sorted[Math.max(0, Math.ceil(times.length * 0.95) - 1)],
              worst: sorted.at(-1),
              blocking: window.blocking
                .filter((b) => b.at >= start)
                .sort((a, b) => b.duration - a.duration)
                .slice(0, 8)
                .map(({ key, at, duration }) => ({
                  key,
                  at: Math.round(at - start),
                  ms: Math.round(duration),
                })),
              loads: performance
                .getEntriesByType('resource')
                .filter(
                  (r) => r.startTime >= start && /\.(?:wasm|pck)$/.test(r.name),
                )
                .map((r) => [
                  r.name.split('.').at(-1),
                  Math.round(r.responseEnd - start),
                ]),
            };
          };
        });
        const t0 = performance.now();
        await send(hostToken, { type: 'start' });
        await page.setViewportSize(phoneTable);
        await user.sync();
        const table = frame.locator(tableSelector(gameId));
        await table.waitFor();
        const record = { gameId, controlsMs: performance.now() - t0 };
        active.push(record);
        const revision = host().revision;
        const count = submissions();
        assert.equal(view(me).self.seatId, seat);
        assert.deepEqual(host().self, { role: 'host', seatId: null });
        return async (mode) => {
          const godot = mode === 'ready';
          const fallback = mode === 'fallback';
          if (fallback) {
            await frame
              .locator('.mh-view .tm-pilot-stage[data-frame=fallback]')
              .waitFor({ state: 'attached' });
            assert.equal(await table.locator('.mh-view canvas').count(), 0);
            await table
              .locator('.mh-view[data-render=plain] .mh-offer')
              .first()
              .waitFor();
          } else {
            record.gameTable = await checkTablePaint(frame, gameId, 'phone');
            record.paintedMs = performance.now() - t0;
          }
          if (godot) {
            const canvas = scene.locator('canvas');
            await canvas.waitFor();
            record.renderer = await canvas.getAttribute('data-renderer');
            assert.equal(record.renderer, 'worker');
            const id = await canvas.getAttribute('id');
            assert.ok(id && !ids.has(id), 'an old canvas was reused');
            ids.add(id);
            record.open = ids.size === 1 ? 'cold' : 'repeat';
          }
          const snap = await state();
          record.surface = snap;
          record.mode = mode;
          record.frames = await doc.evaluate(() => window.done());
          record.resources = requests.slice(from);
          assert.equal(snap.live, true);
          assert.equal(snap.table, 1);
          assert.equal(snap.fields, 1);
          assert.equal(snap.quality, 'standard');
          assert.equal(snap.layers, mode === 'table' ? 0 : 1);
          assert.equal(snap.canvases, godot ? 1 : 0);
          assert.equal(snap.ownsBridge, false);
          if (godot) {
            assert.equal(
              record.resources.filter((name) => name.endsWith('.pck')).length,
              1,
            );
            assert.equal(
              record.resources.filter((name) => name.endsWith('/godot.js'))
                .length,
              1,
            );
            const displays = worker();
            assert.equal(displays.length, 1);
            assert(await displays[0].evaluate(() => !!self.TableMaxSurface));
            const inputs = await displayResources(page);
            assert(
              inputs.some((entry) => entry.type === 'pck' && entry.decoded > 0),
            );
            assert(
              inputs.some(
                (entry) => entry.type === 'wasm' && entry.decoded > 0,
              ),
            );
          } else {
            assert.deepEqual(record.resources, []);
            assert.equal(worker().length, 0);
          }
          assert.equal(host().revision, revision);
          assert.equal(submissions(), count);
        };
      };
      const back = async () => {
        const before = submissions();
        const stopped = worker().map((display) =>
          display.waitForEvent('close', { timeout: 8000 }),
        );
        await leaveTable(user);
        await Promise.all(stopped);
        await page.setViewportSize(phoneBox);
        await box.waitFor();
        await scene.waitFor({ state: 'detached' });
        await page.waitForFunction(
          () =>
            !(
              'TableMaxSurface' in
              document.querySelector('iframe[data-player-frame]').contentWindow
            ),
        );
        const snap = await state();
        assert(snap.live);
        assert.equal(snap.table, 0);
        assert.equal(snap.layers, 0);
        assert.equal(snap.fields, 0);
        assert.equal(snap.media, 0);
        assert.equal(worker().length, 0);
        assert.equal(submissions(), before);
      };
      // Exercise the actual preference control while still in the same
      // room. A cold light-table entry must not mount or retain a scene.
      const chooseDisplay = async (enabled) => {
        await frame.getByRole('button', { name: '设置', exact: true }).tap();
        const dialog = frame.locator('dialog[open]');
        await dialog.getByRole('button', { name: '视频', exact: true }).tap();
        const toggle = dialog.getByRole('switch', { name: '立体桌面' });
        assert.equal(
          await toggle.getAttribute('aria-checked'),
          String(!enabled),
        );
        await toggle.tap();
        assert.equal(
          await toggle.getAttribute('aria-checked'),
          String(enabled),
        );
        await dialog.getByRole('button', { name: '关闭面板' }).tap();
        await dialog.waitFor({ state: 'detached' });
      };
      const lightTable = async (game) => {
        const before = user.checkpoint(),
          from = requests.length;
        await chooseDisplay(false);
        await frame.getByRole('link', { name: '进入牌桌' }).tap();
        await page.setViewportSize(phoneTable);
        await frame.locator(tableSelector(game)).waitFor();
        await user.sync();
        const paint = await checkTablePaint(frame, game, 'phone', true);
        const snap = await state();
        assert(snap.live && snap.table === 1 && snap.width > snap.height);
        assert.equal(snap.fields, 1);
        assert.equal(snap.quality, 'light');
        assert.equal(snap.layers, 0);
        assert.equal(snap.canvases, 0);
        assert.equal(worker().length, 0);
        assert.deepEqual(requests.slice(from), []);
        await back();
        await chooseDisplay(true);
        assert.equal(view(me).self.seatId, seat);
        assert.deepEqual(user.checkpoint(), before);
        flat.push({ game, surface: snap, paint });
      };
      const end = async () => {
        await send(hostToken, { type: 'end' });
        await user.sync();
      };
      let release;
      const hold = new Promise((resolve) => {
        release = resolve;
      });
      const requested = page.waitForRequest('**/godot.js', { timeout: 25000 });
      await page.route(
        '**/godot.js',
        async (route) => {
          await hold;
          await route.continue();
        },
        { times: 1 },
      );
      try {
        await Promise.all([start('manila'), requested]);
        assert.match(
          await scene.getAttribute('data-frame'),
          /^(loading|pending)$/,
        );
        const click = performance.now();
        await frame
          .getByRole('button', { name: '航次账册', exact: true })
          .tap();
        const panel = frame.getByRole('dialog', { name: '航次账册' });
        await panel.waitFor();
        active.at(-1).ledger = {
          ms: performance.now() - click,
          display: await scene.getAttribute('data-frame'),
        };
        assert.match(active.at(-1).ledger.display, /^(loading|pending)$/);
        await page.keyboard.press('Escape');
        await panel.waitFor({ state: 'detached' });
        await back();
      } finally {
        release();
      }
      await doc.evaluate(() => window.done());
      active.at(-1).mode = 'left-during-startup';
      await end();
      const loaded = new Set();
      for (const game of [
        'manila',
        'ra',
        'power-grid',
        'manila',
        'rummikub',
        'pokemon-encounters',
        // Exercise six independent harbor lifetimes across every other table.
        'manila',
        'modern-art',
        'manila',
        'uno',
        'manila',
        'avalon',
        'manila',
      ]) {
        const verify = await start(game);
        await verify(game === 'manila' ? 'ready' : 'table');
        if (!loaded.has(game)) {
          await user.capture(game, (root) => ({
            screens: root.querySelectorAll('main[data-player-table]').length,
          }));
          loaded.add(game);
        }
        await back();
        if (!flat.some(({ game: id }) => id === game)) await lightTable(game);
        await end();
      }
      assert.equal(loaded.size, 8);
      assert.equal(flat.length, 8);
      await doc.evaluate(() => {
        window.previousWebGL2 = window.WebGL2RenderingContext;
        window.WebGL2RenderingContext = undefined;
      });
      const fallback = await start('manila');
      await fallback('fallback');
      const at = host().revision;
      const owner = tokens.find((t) =>
        view(t).actions.some((a) => a.type === 'bid'),
      );
      assert.ok(owner);
      if (owner === me) {
        await frame.getByRole('spinbutton', { name: '出价金额' }).fill('1');
        await user.commit(frame.locator('[data-act=bid]'));
      } else {
        await send(owner, {
          type: 'game',
          action: { type: 'bid', amount: 1 },
          decisionId: view(owner).decisionId,
        });
        await user.sync();
      }
      assert.equal(host().revision, at + 1);
      await back();
      await end();
      await doc.evaluate(() => {
        window.WebGL2RenderingContext = window.previousWebGL2;
        delete window.previousWebGL2;
      });
      const resumed = await start('manila');
      await resumed('ready');
      await back();
      await end();
      assert.equal(ids.size, 7);
      const runtime = requests.filter((file) => file.endsWith('/godot.js'));
      assert.equal(new Set(runtime).size, 1);
      env.report.godotOpens = {
        cold: 1,
        repeated: ids.size - 1,
        interrupted: 1,
        scriptRequests: runtime.length,
      };
      env.report.sameDocument = await doc.evaluate((el) => el.isConnected);
    },
  );
});
