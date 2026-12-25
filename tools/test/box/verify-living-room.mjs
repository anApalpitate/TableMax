import assert from 'node:assert/strict';
import * as game from '../../../games/modern-art/index.ts';
import { verifyTable, withTable } from '../support/source-table.mjs';

function measure(root) {
  const seats = [...root.querySelectorAll('.room-table__seat')];
  const rect = (e) => {
    const { x, y, width, height } = e.getBoundingClientRect();
    return [x, y, width, height].map(Math.round);
  };
  return {
    width: innerWidth,
    height: innerHeight,
    occupied: seats.filter((s) =>
      s.classList.contains('room-table__seat--occupied'),
    ).length,
    seats: seats.map((s) => [s.getAttribute('data-position'), rect(s)]),
    mine: root.querySelectorAll('.room-table__seat--self').length,
    overflow: document.documentElement.scrollWidth - innerWidth,
    coverCount: document.querySelectorAll('.game-library__item').length,
    library: !!document.querySelector('.game-library'),
  };
}
await verifyTable('catalog', async (env) => {
  const names = [
    '八个汉字测试玩家',
    'SixteenLetterABC',
    '云帆ArtStudio12',
    '竹影',
    '月光',
  ];
  const scene = 'lobby';
  await withTable(
    { ...env, matrix: true },
    { game, names, scene, lobby: true, catalog: true },
    async ({ tokens, host, open, send, submissions, hostToken, service }) => {
      assert.equal(host().game.id, 'pokemon-encounters');
      const installed = host().catalog.map((g) => g.id);
      assert.equal(installed.length, 8);
      const admin = await open('host'),
        desktop = await open('desktop', tokens[0]),
        phone = await open('phone', tokens[1]);
      const clients = [admin, desktop, phone];
      for (const c of clients) {
        await c.frame.locator('.box-screen').waitFor();
        const m = await c.capture('initial', measure);
        assert.equal(m.occupied, names.length);
        assert.equal(m.mine, c === admin ? 0 : 1);
        assert(m.overflow <= 1);
        assert.equal(
          new Set(m.seats.map((row) => row[0])).size,
          m.seats.length,
        );
      }
      // Measure the same slots as the last empty seat is filled and vacated.
      const slots = await Promise.all(
        clients.map((c) => c.measureScreen(measure)),
      );
      const oldSeats = await Promise.all(
        clients.map((c) =>
          c.frame.locator('.room-table__seat').last().elementHandle(),
        ),
      );
      await service.room.join('最后一位朋友');
      for (const i of clients.keys()) {
        const filled = await clients[i].measureScreen(measure);
        assert.equal(filled.occupied, 6);
        assert.deepEqual(filled.seats, slots[i].seats);
        assert(
          await oldSeats[i].evaluate(
            (seat) => seat.isConnected && seat.dataset.seatId,
          ),
        );
      }
      await send(hostToken, {
        type: 'remove-seat',
        seatId: host().seats.at(-1).id,
      });
      for (const i of clients.keys()) {
        const vacant = await clients[i].measureScreen(measure);
        assert.equal(vacant.occupied, 5);
        assert.deepEqual(vacant.seats, slots[i].seats);
        assert(
          await oldSeats[i].evaluate(
            (seat) => seat.isConnected && !seat.dataset.seatId,
          ),
        );
        await oldSeats[i].dispose();
      }
      const rev = host().revision,
        sub = submissions();
      const enter = admin.frame.getByRole('button', {
        name: /^(切换游戏|游戏库)$/,
      });
      await enter.click();
      const library = admin.frame.locator('.game-library');
      await library.waitFor();
      const search = library
        .locator('input[type=search],input[type=text]')
        .first();
      const catalog = await admin.capture('library', measure);
      assert(catalog.library && catalog.coverCount >= installed.length);
      const IDs = await library
        .locator('[data-game-id]:not([data-planned])')
        .evaluateAll((els) => els.map((e) => e.dataset.gameId));
      assert.deepEqual(IDs, installed);
      const thumbs = library.locator(
        '[data-game-id]:not([data-planned]) .game-library__cover img',
      );
      assert.equal(await thumbs.count(), installed.length);
      assert(
        await thumbs.evaluateAll((images) =>
          images.every((img) => img.naturalWidth > 0),
        ),
      );
      await thumbs
        .last()
        .evaluate((img) => img.dispatchEvent(new Event('error')));
      await library
        .locator(
          '.game-library__item:not([data-planned]) .game-library__placeholder',
        )
        .waitFor();
      assert.equal(await thumbs.count(), installed.length - 1);
      await library.locator('.game-library__table-size').click();
      assert.equal(
        await library.locator('[data-game-id="rummikub"]').count(),
        0,
      );
      const tag = library.getByRole('button', { name: '拍卖', exact: true });
      if (!(await tag.count()))
        await library.getByRole('button', { name: '更多分类' }).click();
      await tag.click();
      await search.fill('现代艺术');
      await library.locator('[data-game-id="modern-art"]').waitFor();
      await admin.capture('filtered', measure);
      assert.equal(await library.locator('[data-game-id]').count(), 1);
      await search.fill('');
      await admin.page.keyboard.press('Escape');
      await library.waitFor({ state: 'detached' });
      assert.equal(host().revision, rev);
      assert.equal(submissions(), sub);
      assert.equal(host().gameView == null, true);
      assert(await enter.evaluate((el) => el === document.activeElement));
      await enter.press('Enter');
      await search.fill('现代艺术');
      await library
        .locator('[data-game-id="modern-art"] button')
        .press('Enter');
      await library.waitFor({ state: 'detached' });
      assert.equal(host().game.id, 'modern-art');
      assert.equal(host().status, 'lobby');
      assert.equal(submissions(), sub + 1);
      for (const t of tokens.slice(2))
        await send(t, { type: 'ready', ready: true });
      const ready = async (client) => {
        await client.sync();
        const button = client.frame.locator(
          '.player-ready[aria-pressed=false]',
        );
        if (client.device === 'phone') await button.tap();
        else await button.press('Enter');
        await client.frame
          .locator('.player-ready[aria-pressed=true]')
          .waitFor();
      };
      await ready(desktop);
      await ready(phone);
      for (const c of clients) {
        await c.sync();
        const m = await c.capture('ready', measure);
        assert.equal(m.occupied, 5);
        assert.equal(m.mine, c === admin ? 0 : 1);
        const seatOrder = await c.frame
          .locator('.room-table__name')
          .allTextContents();
        assert.deepEqual(seatOrder, names);
        if (c !== phone) {
          const left = m.seats[0][1],
            right = m.seats[2][1],
            a = m.seats[3][1],
            b = m.seats[4][1];
          assert(
            Math.abs(left[0] + right[0] + right[2] - a[0] - b[0] - b[2]) <= 3,
            'Both rows must have the same center',
          );
        }
        const settings = c.frame.getByRole('button', {
          name: '设置',
          exact: true,
        });
        await settings.press('Enter');
        const panel = c.frame.locator('.unified-settings-panel');
        await panel.waitFor();
        await c.capture('settings', measure);
        if (c === phone) {
          const blocked = await panel.evaluate((p) => {
            const orb = document
              .querySelector('.interaction-orb')
              ?.getBoundingClientRect();
            if (!orb) return ['missing default orb'];
            return [...p.querySelectorAll('button,input')]
              .filter((el) => {
                const b = el.getBoundingClientRect();
                return (
                  b.width &&
                  b.height &&
                  b.left < orb.right &&
                  b.right > orb.left &&
                  b.top < orb.bottom &&
                  b.bottom > orb.top &&
                  !el.closest('.interaction-layer')
                );
              })
              .map((el) => el.className);
          });
          assert.deepEqual(blocked, []);
          await panel.getByRole('button', { name: '视频', exact: true }).tap();
          assert.equal(
            await panel.locator('.display-settings-fields').count(),
            0,
          );
          await c.capture('video', measure);
        }
        await c.page.keyboard.press('Escape');
        await panel.waitFor({ state: 'detached' });
        assert(await settings.evaluate((el) => document.activeElement === el));
      }
      for (const [width, height] of [
        [320, 568],
        [390, 660],
        [390, 844],
      ]) {
        await phone.page.setViewportSize({ width, height });
        const m = await phone.capture('ready-' + width + 'x' + height, measure);
        assert.ok(m.overflow <= 1);
        const bounds = await phone.frame
          .locator('.box-screen > header')
          .evaluate((h) => {
            const rect = h.getBoundingClientRect();
            return [...h.querySelectorAll('button,a')]
              .filter((el) => el.offsetWidth)
              .every((el) => {
                const b = el.getBoundingClientRect();
                return (
                  b.width >= 44 &&
                  b.height >= 44 &&
                  b.left >= rect.left - 1 &&
                  b.right <= rect.right + 1
                );
              });
          });
        assert(bounds, 'Ready controls on ' + width + 'x' + height);
      }
      const beforeStart = host().revision;
      const starts = submissions();
      let denied = 0;
      // Vite may first issue a modulepreload for the very same URL. Keep
      // that one entry unavailable until the error UI is actually visible.
      const entry = '**/assets/web-*.js';
      const interrupt = (route) => {
        denied++;
        return route.abort('failed');
      };
      await admin.page.route(entry, interrupt);
      await admin.frame
        .getByRole('button', { name: '开始游戏', exact: true })
        .click();
      const retry = admin.frame.getByRole('button', {
        name: '重新加载',
        exact: true,
      });
      await retry.waitFor();
      assert(denied >= 1);
      await admin.page.unroute(entry, interrupt);
      await admin.capture('interrupted', measure);
      const instance = host().instanceId;
      await retry.press('Enter');
      for (const c of clients) {
        const table = c.frame.locator('main.ma-screen');
        await table.waitFor();
        assert(
          await table.evaluate(
            (el) => el.clientWidth > 0 && el.clientHeight > 0,
          ),
        );
      }
      assert.equal(host().instanceId, instance);
      assert.equal(submissions(), starts + 1);
      for (const c of clients) await c.sync();
      const current = host();
      assert.equal(current.gameView.self, null);
      assert.equal(current.gameView.seatOrder.length, 5);
      assert.equal(current.revision, beforeStart + 1);
      await admin.capture('playing', measure);
      await admin.frame.locator('.ma-back-link').click();
      await admin.frame.locator('.box-enter-game').click();
      await admin.frame.locator('.ma-back-link').press('Enter');
      assert.equal(host().revision, current.revision);
      const end = admin.frame.locator('.box-table-actions .end-game');
      await end.click();
      await admin.frame.locator('.dialog-actions .secondary').click();
      assert.equal(host().revision, current.revision);
      assert.equal(host().status, 'playing');
      await end.click();
      await admin.frame.locator('.dialog-actions .danger').click();
      for (const c of clients) {
        await c.frame.locator('.box-screen').waitFor();
        await c.frame.locator('.box-enter-game').waitFor({ state: 'detached' });
        await c.sync();
        assert.deepEqual(
          await c.frame.locator('.room-table__name').allTextContents(),
          names,
        );
        assert.equal(await c.frame.locator('.end-game').count(), 0);
      }
      assert.equal(host().status, 'lobby');
      assert.equal(host().joinOpen, true);
      assert.equal(submissions(), starts + 2);
      await admin.capture('returned', measure);
      env.report.checks = {
        installed,
        stableAdmission: true,
        failedLoads: denied,
        returnToLobby: true,
        settingsFocus: true,
        soloCoverFallback: true,
        seats: names.length,
        start: current.revision,
        filterNoSubmit: true,
        publicOnly: true,
      };
    },
  );
});
