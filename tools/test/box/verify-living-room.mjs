import assert from 'node:assert/strict';
import { checkTablePaint } from '../support/table-scene.mjs';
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

// Deny only the chosen lazy chunk. The existing document and room must
// survive each failed load, including a nested table or rules module.
async function retryChunk(client, pattern, label, trigger) {
  const blocked = new Set();
  const stop = (route) => {
    blocked.add(new URL(route.request().url()).pathname);
    return route.abort('failed');
  };
  const button = client.frame.getByRole('button', { name: label, exact: true });
  await client.page.route(pattern, stop);
  try {
    await trigger();
    await button.waitFor();
    assert.equal(blocked.size, 1);
  } finally {
    await client.page.unroute(pattern, stop);
  }
  const [response] = await Promise.all([
    client.page.waitForResponse((r) => blocked.has(new URL(r.url()).pathname)),
    button.click(),
  ]);
  assert(response.ok());
  await button.waitFor({ state: 'detached' });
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
      const beforeGuard = submissions();
      await phone.page.setViewportSize({ width: 390, height: 844 });
      const guard = phone.page.locator('[data-turn-to=landscape][open]');
      await guard.getByRole('button', { name: '横屏并全屏' }).waitFor();
      await phone.page.keyboard.press('Escape');
      assert(await guard.isVisible());
      assert.equal(
        await phone.page.locator('[data-player-root][inert]').count(),
        1,
      );
      await phone.capture('orientation', measure);
      await phone.page.setViewportSize({ width: 844, height: 390 });
      await guard.waitFor({ state: 'detached' });
      assert.equal(beforeGuard, submissions());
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
      for (const c of [admin, phone]) {
        const panel = c.frame.locator('.unified-settings-panel');
        await c.frame
          .getByRole('button', { name: '设置', exact: true })
          .click();
        await panel.getByRole('button', { name: '游戏', exact: true }).click();
        if (c === phone)
          await panel.getByRole('switch', { name: '自动切换视角' }).waitFor();
        await c.capture('game-options', measure);
        await c.page.keyboard.press('Escape');
        await panel.waitFor({ state: 'detached' });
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
      const palette = async (node) =>
        node.evaluate((el) =>
          el.style.getPropertyValue('--box-pigment').trim(),
        );
      const pigments = await thumbs.evaluateAll((images) =>
        images.map((img) =>
          getComputedStyle(img.parentElement)
            .getPropertyValue('--box-pigment')
            .trim(),
        ),
      );
      assert(
        new Set(pigments.filter(Boolean)).size >= 3,
        JSON.stringify(pigments),
      );
      const activeColor = await palette(
        library.locator('[data-game-id="modern-art"] .game-library__cover'),
      );
      assert(activeColor);
      const layoutRows = [];
      for (const [width, height] of [
        [1280, 720],
        [1920, 1080],
        [3840, 2160],
        [1280, 720],
      ]) {
        await admin.page.setViewportSize({ width, height });
        await admin.measureScreen(measure);
        const result = await library.evaluate((node) => {
          const list = node.querySelector('.game-library__list');
          const tiles = [...list.querySelectorAll('.game-library__item')];
          const content = node
            .closest('.box-overlay-panel__content')
            .getBoundingClientRect();
          const first = tiles[0].getBoundingClientRect();
          const top = tiles.filter(
            (t) => Math.abs(t.getBoundingClientRect().top - first.top) <= 1,
          );
          const buttons = top
            .map((t) => t.querySelector('button'))
            .filter(Boolean);
          return {
            cols: top.length,
            clipped: buttons.filter((b) => {
              const r = b.getBoundingClientRect();
              return (
                r.bottom > content.bottom + 1 ||
                r.height < 44 ||
                r.top < content.top - 1
              );
            }).length,
            count: buttons.length,
            overflow: list.scrollWidth - list.clientWidth,
            order: tiles.every((t, i) => {
              if (!i) return true;
              const a = tiles[i - 1].getBoundingClientRect(),
                b = t.getBoundingClientRect();
              return (
                b.top > a.top + 2 ||
                (Math.abs(a.top - b.top) < 1 && b.left > a.left)
              );
            }),
            descriptions: tiles.every((t) => {
              const button = t.querySelector('button');
              return (
                !button ||
                document.getElementById(
                  button.getAttribute('aria-describedby'),
                ) === t.querySelector('h3')
              );
            }),
          };
        });
        assert(
          result.overflow <= 1 &&
            result.clipped === 0 &&
            result.order &&
            result.descriptions &&
            result.count > 0,
          JSON.stringify({ width, result }),
        );
        layoutRows.push({ width, height, ...result });
        if (width === 3840) await admin.capture('library-4k', measure);
      }
      assert.deepEqual(layoutRows[0], layoutRows.at(-1));
      assert(layoutRows[2].cols > layoutRows[0].cols);
      const hitCover = async (id) => {
        const item = library.locator('[data-game-id="' + id + '"]');
        const cover = item.locator('.game-library__cover');
        await cover.scrollIntoViewIfNeeded();
        const target = await cover.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return {
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            owns:
              document.elementFromPoint(
                r.left + r.width / 2,
                r.top + r.height / 2,
              ) === el.parentElement.querySelector('button'),
          };
        });
        const enabled = await item.locator('button').isEnabled();
        assert.equal(target.owns, enabled, id);
        await admin.page.mouse.move(target.x, target.y);
        await admin.page.mouse.down();
        try {
          const pressed = await item.evaluate(
            (el, { x, y }) =>
              document.elementFromPoint(x, y) === el.querySelector('button'),
            target,
          );
          assert.equal(pressed, enabled, id + ' active hit area');
        } finally {
          await admin.page.mouse.up();
        }
      };
      await hitCover('pokemon-encounters');
      await hitCover('rummikub');
      assert.equal(host().revision, rev);
      assert.equal(submissions(), sub);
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
      assert.equal(
        await palette(
          library.locator('[data-game-id="modern-art"] .game-library__cover'),
        ),
        activeColor,
      );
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
        [568, 320],
        [660, 390],
        [844, 390],
      ]) {
        await phone.page.setViewportSize({ width, height });
        const m = await phone.capture('ready-' + width + 'x' + height, measure);
        assert.equal(
          await phone.frame.locator('.room-capacity .room-status').innerText(),
          '已满座',
        );
        const roster = await phone.frame
          .locator('.room-table__name')
          .evaluateAll((list) =>
            list.map((el) => {
              const range = document.createRange();
              range.selectNodeContents(el);
              const tile = el.closest('article');
              const bounds = tile.getBoundingClientRect();
              const status = tile
                .querySelector('.room-table__identity')
                .getBoundingClientRect();
              return [...range.getClientRects()].map((r) => ({
                left: r.left - bounds.left,
                right: bounds.right - r.right,
                gap: status.top - r.bottom,
                inside:
                  r.top >= bounds.top - 1 && r.bottom <= bounds.bottom + 1,
              }));
            }),
          );
        assert(
          roster.length === 5 &&
            roster.every(
              (rows) =>
                rows.length > 0 &&
                rows.every(
                  (c) =>
                    c.inside && Math.min(c.left, c.right) >= -1 && c.gap >= -3,
                ),
            ),
          JSON.stringify({ width, roster }),
        );

        assert.ok(m.overflow <= 1);
        assert(
          m.seats.every(
            ([, [x, y, w, h]]) =>
              x >= 0 && y >= 0 && x + w <= width + 1 && y + h <= height + 1,
          ),
          JSON.stringify({ width, height, seats: m.seats }),
        );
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
      for (const c of [admin, desktop]) {
        const size = c.page.viewportSize();
        await c.page.setViewportSize({ width: 3840, height: 2160 });
        const large = await c.capture('ready-4k', measure);
        const usable = await c.frame.locator('.box-screen').evaluate((el) => {
          const r = el.getBoundingClientRect(),
            table = el.querySelector('.room-table').getBoundingClientRect();
          const names = [...el.querySelectorAll('.room-table__name')].map(
            (n) =>
              n.scrollHeight <= n.clientHeight + 1 &&
              n.scrollWidth <= n.clientWidth + 1,
          );
          return {
            width: r.width / innerWidth,
            height: r.height / innerHeight,
            table: table.width / innerWidth,
            names,
          };
        });
        assert(
          large.overflow <= 1 &&
            usable.width > 0.7 &&
            usable.height > 0.75 &&
            usable.table > 0.55 &&
            usable.names.every(Boolean),
          JSON.stringify({ device: c.device, usable }),
        );
        assert.equal(await palette(c.frame.locator('.hero')), activeColor);
        await c.page.setViewportSize(size);
        await c.sync();
      }
      const beforeStart = host().revision;
      const starts = submissions();
      let denied = 0;
      // Vite may first issue a modulepreload for the very same URL. Keep
      // that one entry unavailable until the error UI is actually visible.
      const entry = (url) => /^\/assets\/web-[\w-]+\.js$/.test(url.pathname);
      let resume;
      const held = new Promise((r) => (resume = r));
      const interrupt = async (route) => {
        denied++;
        await held;
        return route.abort('failed');
      };
      await admin.page.route(entry, interrupt);
      await phone.page.route(entry, async (route) => {
        await held;
        return route.continue();
      });
      await admin.frame
        .getByRole('button', { name: '开始游戏', exact: true })
        .click();
      const retry = admin.frame.getByRole('button', {
        name: '重新加载',
        exact: true,
      });
      try {
        const busy = admin.frame.locator('.game-loading[aria-busy=true]');
        await busy.waitFor();
        await busy.locator('img').evaluate((img) => img.decode());
        await admin.capture('opening', measure);
        const opening = phone.page.locator('.game-loading[aria-busy=true]');
        await opening.waitFor();
        const oldSize = phone.page.viewportSize();
        for (const box of [
          { width: 568, height: 320 },
          { width: 844, height: 390 },
        ]) {
          await phone.page.setViewportSize(box);
          await opening.locator('img').evaluate((img) => img.decode());
          await phone.capture('opening-' + box.width, measure);
          const position = await opening.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return {
              y: Math.abs((r.top + r.bottom - innerHeight) / 2),
              x: Math.abs((r.left + r.right - innerWidth) / 2),
              gap: Math.min(r.top, innerHeight - r.bottom),
              inside: el.scrollHeight <= el.clientHeight + 1,
            };
          });
          assert(
            position.inside &&
              position.gap >= 16 &&
              position.y < 2 &&
              position.x < 2,
            JSON.stringify(position),
          );
        }
        await phone.page.setViewportSize(oldSize);
        assert.equal(await palette(busy), activeColor);
        assert.equal(submissions(), starts + 1);
      } finally {
        resume();
      }
      await retry.waitFor();
      assert(denied >= 1);
      await admin.page.unroute(entry, interrupt);
      await admin.capture('interrupted', measure);
      const failure = admin.frame.locator('.game-loading[aria-busy=false]');
      await failure
        .locator('img')
        .evaluate((img) => img.dispatchEvent(new Event('error')));
      await failure.locator('img').waitFor({ state: 'detached' });
      assert.equal(await palette(failure), '');
      assert(await retry.isEnabled());
      await admin.capture('fallback', measure);
      const instance = host().instanceId;
      const original = await admin.frame.locator('.room-root').elementHandle();
      await retryChunk(
        admin,
        (url) => /^\/assets\/table-[\w-]+\.js$/.test(url.pathname),
        '重新加载',
        async () => {
          const [response] = await Promise.all([
            admin.page.waitForResponse((r) => entry(new URL(r.url()))),
            retry.press('Enter'),
          ]);
          assert(
            response.ok(),
            'The failed client entry must be fetched again',
          );
          await admin.frame
            .locator('.table-notice')
            .getByRole('alert')
            .waitFor();
        },
      );
      for (const c of clients) {
        if (c === phone) assert.equal(await guard.count(), 0);
        const table = c.frame.locator('main[data-table-active] .ma-salon');
        await checkTablePaint(c.frame, 'modern-art', c.device);
        await table.waitFor();
        assert(
          await table.evaluate(
            (el) => el.clientWidth > 0 && el.clientHeight > 0,
          ),
        );
      }
      await admin.frame
        .locator('.table-playfield')
        .getByRole('button', { name: '设置', exact: true })
        .first()
        .click();
      const menu = admin.frame.locator('dialog.table-menu[open]');
      await retryChunk(
        admin,
        (url) => /^\/assets\/guide-[\w-]+\.js$/.test(url.pathname),
        '重新加载规则',
        () => menu.getByRole('button', { name: '规则', exact: true }).click(),
      );
      await menu.locator('.table-guide article section img').first().waitFor();
      await menu
        .getByRole('button', { name: '返回', exact: true })
        .last()
        .click();
      await menu
        .getByRole('button', { name: '关闭面板', exact: true })
        .last()
        .click();
      await menu.waitFor({ state: 'hidden' });
      assert.equal(host().instanceId, instance);
      assert(
        await admin.frame
          .locator('.room-root')
          .evaluate((current, initial) => current === initial, original),
        'Retry must keep the existing room mounted',
      );
      await original.dispose();
      assert.equal(submissions(), starts + 1);
      for (const c of clients) await c.sync();
      const current = host();
      assert.equal(current.gameView.self, null);
      assert.equal(current.gameView.seatOrder.length, 5);
      assert.equal(current.revision, beforeStart + 1);
      await admin.capture('playing', measure);
      const back = async (keyboard) => {
        const link = admin.frame.getByRole('link', {
          name: '返回大厅',
          exact: true,
        });
        if (keyboard) await link.press('Enter');
        else await link.click();
      };
      await back(false);
      await admin.frame.locator('.box-enter-game').click();
      await back(true);
      assert.equal(host().revision, current.revision);
      const end = admin.frame.locator('.box-table-actions .end-game');
      await end.click();
      await admin.frame.locator('.dialog-actions .secondary').click();
      assert.equal(host().revision, current.revision);
      assert.equal(host().status, 'playing');
      await end.click();
      await admin.frame.locator('.dialog-actions .danger').click();
      assert.equal(await guard.count(), 0);
      assert.deepEqual(phone.page.viewportSize(), { width: 844, height: 390 });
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
      await enter.click();
      await library.waitFor();
      const returned = host();
      assert.equal(returned.revision, 0);
      await hitCover('power-grid');
      await library.waitFor({ state: 'detached' });
      assert.equal(host().game.id, 'power-grid');
      assert.notEqual(host().instanceId, returned.instanceId);
      assert.equal(host().revision, 0);
      assert.equal(host().branch, 0);
      assert.equal(host().status, 'lobby');
      assert.deepEqual(
        host().seats.map((s) => s.id),
        returned.seats.map((s) => s.id),
      );
      assert.equal(submissions(), starts + 3);
      for (const c of clients) {
        await c.sync();
        assert.equal(
          await c.frame
            .locator('.room-root')
            .getAttribute('data-room-instance'),
          host().instanceId,
        );
        assert.equal(await c.frame.locator('.hero h1').innerText(), '电力公司');
      }
      await admin.capture('selected-by-lid', measure);
      env.report.checks = {
        layoutRows,
        pigments,
        openingMatches: true,
        lidSelection: true,
        deniedCoverClicks: 2,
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
