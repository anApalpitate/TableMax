import assert from 'node:assert/strict';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import * as game from '../../../../games/modern-art/index.ts';
import { captureBrowserScreenshot } from '../../support/screenshots.mjs';
import { verifyTable, withTable, digest } from '../../support/source-table.mjs';

// A real save drives both clients. Delay the management atlas, not the command
// channel. Frame timestamps are for review and never used as a latency result.
await verifyTable('modern-art', async (env) => {
  await withTable(
    env,
    {
      game,
      scene: 'sequence',
      seed: 1,
      names: ['夏至', '云帆', '青禾', '安娜'],
    },
    async ({ open, tokens, act, host, committed }) => {
      const [seller, bidder, third, fourth] = tokens;
      const admin = await open('host');
      const phone = await open('phone', bidder);
      const clients = [admin, phone];
      for (const c of clients) {
        await c.page.emulateMedia({ reducedMotion: 'no-preference' });
        await c.frame.locator('.ma-auction--offer').waitFor();
      }
      const asset = '**/manuel-atlas-v1-*.webp';
      const response = admin.page.waitForResponse(asset, { timeout: 10000 });
      let release;
      const hold = new Promise((done) => {
        release = done;
      });
      let waiting = false;
      await admin.page.route(asset, async (route) => {
        waiting = true;
        await hold;
        await route.fallback();
      });
      const start = performance.now();
      const frames = (env.report.frames = []);
      async function sample(label) {
        const id = frames.length;
        const pair = await Promise.all(
          clients.map(async (c, index) => {
            const name = 'frame-' + id + (index ? '-phone' : '-host') + '.png';
            const time = Math.round(performance.now() - start);
            const png = await captureBrowserScreenshot(c.page, {
              path: join(env.output, name),
            });
            return { name, time, sha256: digest(png) };
          }),
        );
        frames.push({ label, pair });
      }
      try {
        await sample('等待选画');
        await act(seller, { type: 'offer', cardId: 'manuel-01' });
        for (const c of clients)
          await c.frame
            .locator('[data-auction-entrance=open]')
            .waitFor({ state: 'attached' });
        const rim = await phone.frame
          .locator('[data-auction-entrance=open]')
          .evaluate((el) => {
            const r = el.getBoundingClientRect();
            const title = el
              .closest('.ma-auction__label h2')
              ?.getBoundingClientRect();
            return {
              width: r.width,
              height: r.height,
              inside:
                !!title &&
                r.left >= title.left - 1 &&
                r.right <= title.right + 1 &&
                r.top >= title.top - 1 &&
                r.bottom <= title.bottom + 1,
              events: getComputedStyle(el).pointerEvents,
              intersections: [
                ...document.querySelectorAll(
                  'button,input,.ma-auction__price,.ma-toolbar',
                ),
              ].filter((item) => {
                const b = item.getBoundingClientRect();
                return (
                  b.width > 0 &&
                  b.height > 0 &&
                  b.left < r.right &&
                  b.right > r.left &&
                  b.top < r.bottom &&
                  b.bottom > r.top
                );
              }).length,
            };
          });
        assert.ok(
          rim.width > 40 &&
            rim.height > 14 &&
            rim.inside &&
            rim.events === 'none' &&
            !rim.intersections,
          JSON.stringify(rim),
        );
        env.report.title = rim;
        assert.ok(
          await admin.frame.locator('.ma-entrance__banner').isVisible(),
        );
        await sample('上拍已保存');
        await delay(220);
        await sample('拍卖入场');
        assert.ok(waiting, 'The management art must still be loading');
        await phone.frame.locator('#ma-bid-amount').fill('37');
        const revision = host().revision;
        await phone.frame.locator('[data-ma-action=bid]').tap();
        await admin.frame
          .locator('.room-root[data-room-revision="' + (revision + 1) + '"]')
          .waitFor();
        assert.equal(host().gameView.auction.currentBid, 37);
        assert.match(
          await admin.frame
            .locator('.ma-theme--open strong')
            .first()
            .innerText(),
          /37/,
        );
        committed();
        for (const c of clients)
          await c.frame
            .locator('[data-auction-entrance]')
            .waitFor({ state: 'detached', timeout: 900 });
        await sample('图片等待中，出价已保存');
      } finally {
        release();
      }
      assert.ok((await response).ok());
      await admin.frame
        .locator('.ma-card__art')
        .first()
        .evaluate(async (el) => {
          const image = new Image();
          image.src = getComputedStyle(el).backgroundImage.slice(5, -2);
          await image.decode();
        });
      await sample('拍品已加载');
      for (const c of clients)
        await c.frame
          .locator('[data-auction-entrance]')
          .waitFor({ state: 'detached' });
      for (const [i, p] of [seller, third, fourth].entries()) {
        await act(p, { type: 'pass' });
        for (const c of clients) await c.sync();
        await sample(i < 2 ? '确认当前价 ' + (i + 2) + '/4' : '成交');
      }
      assert.equal(host().gameView.latest.amount, 37);
      assert.equal(host().gameView.auction, null);
      committed();
      await delay(600);
      for (const c of clients)
        assert.equal(
          await c.frame.locator('[data-auction-entrance]').count(),
          0,
        );
      await sample('下一席选画');
    },
  );
});
