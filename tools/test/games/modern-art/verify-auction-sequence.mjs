// This suite exercises the retained light table and its own controls.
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
      surface: 'flat',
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
      // Pause this isolated take at the animation itself. The service still
      // completes normally. The separate bidding sampler never changes time.
      const hall = admin.frame.locator('.ma-screen');
      await hall.evaluate((el) => {
        const observer = new MutationObserver(() => {
          const token = el.querySelector('.ma-salon-seal');
          if (!token) return;
          observer.disconnect();
          const animation = token.getAnimations()[0];
          animation.pause();
          const portrait = el.querySelector(
            '[data-ma-buyer] .ma-museum__portrait',
          );
          const light = portrait
            .getAnimations()
            .find((a) => a.effect?.getKeyframes().some((f) => 'filter' in f));
          light?.pause();
          animation.currentTime = animation.effect.getTiming().duration / 2;
          el.saleSample = { token, animation, light };
        });
        observer.observe(el, { childList: true });
      });
      for (const [i, p] of [seller, third, fourth].entries()) {
        await act(p, { type: 'pass' });
        for (const c of clients) await c.sync();
        await sample(i < 2 ? '确认当前价 ' + (i + 2) + '/4' : '成交');
      }
      assert.equal(host().gameView.latest.amount, 37);
      assert.equal(host().gameView.auction, null);
      committed();
      const poses = [];
      for (const [width, height] of [
        [1280, 720],
        [1920, 1080],
        [1280, 720],
      ]) {
        await admin.page.setViewportSize({ width, height });
        const geometry = await hall.evaluate(async (el) => {
          const { token, animation, light } = el.saleSample;
          const tick = () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            );
          await tick();
          await tick();
          const duration = animation.effect.getTiming().duration;
          const center = (target) => {
            const b = target.getBoundingClientRect();
            return [b.left + b.width / 2, b.top + b.height / 2];
          };
          const difference = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
          const time = animation.currentTime;
          const seat = el.querySelectorAll('.ma-museum')[1];
          const destination = center(
            seat.querySelector('.ma-museum__portrait'),
          );
          animation.currentTime = 0;
          await tick();
          const startError = difference(
            center(token),
            center(el.querySelector('.ma-sold-preview')),
          );
          animation.currentTime = duration - 0.001;
          await tick();
          const endError = difference(center(token), destination);
          const progress = animation.effect.getComputedTiming().progress;
          const endpoint = center(token);
          animation.currentTime = time;
          return {
            duration,
            time,
            startError,
            endError,
            progress,
            endpoint,
            light: !!light,
            visible: !token.hidden,
            same: token.getAnimations()[0] === animation,
            buyer: seat.hasAttribute('data-ma-buyer'),
            destination,
          };
        });
        assert.ok(
          geometry.same && geometry.visible && geometry.buyer && geometry.light,
          JSON.stringify(geometry),
        );
        assert.ok(
          geometry.progress >= 0.9999 &&
            geometry.startError < 2 &&
            geometry.endError < 2,
          JSON.stringify(geometry),
        );
        assert.equal(geometry.duration, 460);
        assert.equal(geometry.time, geometry.duration / 2);
        poses.push({ width, height, ...geometry });
      }
      assert.notDeepEqual(poses[0].destination, poses[1].destination);
      assert.deepEqual(poses[0].destination, poses[2].destination);
      env.report.collection = { pausedForGeometry: true, poses };
      await admin.page.emulateMedia({ reducedMotion: 'reduce' });
      await admin.frame
        .locator('.ma-salon-seal')
        .waitFor({ state: 'detached', timeout: 1200 });
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      await delay(600);
      assert.equal(await admin.frame.locator('.ma-salon-seal').count(), 0);
      assert.equal(host().gameView.latest.amount, 37);
      for (const c of clients)
        assert.equal(
          await c.frame.locator('[data-auction-entrance]').count(),
          0,
        );
      await sample('下一席选画');
    },
  );
});
