import assert from 'node:assert/strict';
import * as game from '../../../../games/modern-art/index.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';

const measure = (root) => {
  const rect = (e) => {
    if (!e) return null;
    const { x, y, width, height } = e.getBoundingClientRect();
    return {
      x,
      y,
      width,
      height,
      font: parseFloat(getComputedStyle(e).fontSize),
    };
  };
  const q = (s) => root.querySelector(s);
  const orb = rect(document.querySelector('.interaction-orb'));
  const targets = [
    '.ma-wallet strong',
    '.ma-bid__range',
    '.ma-bid__step',
    '.ma-bid__submit button',
    '.ma-private-bid',
  ];
  const overlap = targets.filter((s) =>
    [...root.querySelectorAll(s)].some((el) => {
      const r = el.getBoundingClientRect();
      return (
        orb &&
        r.right > orb.x &&
        r.left < orb.x + orb.width &&
        r.bottom > orb.y &&
        r.top < orb.y + orb.height
      );
    }),
  );
  return {
    width: innerWidth,
    height: innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    lot: rect(q('.ma-auction__paintings .ma-card__art')),
    price: rect(q('.ma-auction__price strong')),
    orb,
    overlap,
    wallet: rect(q('.ma-wallet')),
    input: rect(q('#ma-bid-amount')),
    controls: [...root.querySelectorAll('.ma-bid button,.ma-bid input')].map(
      rect,
    ),
  };
};

const names = ['夏至', '云帆', '青禾', '安娜'];
await verifyTable('modern-art', async (env) => {
  const { report } = env;
  report.scenes = [];
  for (const scene of ['open', 'sealed']) {
    const sealed = scene === 'sealed';
    const seed = 1;
    await withTable(
      env,
      { scene, game, names, seed },
      async ({ open, tokens, act, host, view, committed }) => {
        const [seller, bidder, other, last] = tokens;
        const lot = view(seller).gameView.self.hand.find(
          (card) => card.auctionKind === scene,
        );
        assert.ok(lot, 'Expected seeded offer');
        await act(seller, { type: 'offer', cardId: lot.id });
        if (!sealed) await act(other, { type: 'bid', amount: 12 });
        assert.equal(host().gameView.auction.kind, scene);
        const desk = await open('desktop', last);
        const phone = await open('phone', bidder);
        const admin = await open('host');
        const clients = [admin, desk, phone];
        for (const c of clients)
          await c.frame.locator('.ma-auction__paintings').waitFor();
        const captureAll = async (label) => {
          for (const c of clients) {
            const m = await c.capture(label, measure);
            assert.ok(m.scrollWidth <= m.width + 1, 'Document overflow');
            if (label !== 'sold')
              assert.ok(
                m.lot?.width > 0 && m.price?.height > 0,
                'Lot and bid status must be visible',
              );
          }
        };
        const amount = phone.frame.locator('#ma-bid-amount');
        const submit = phone.frame.locator('.ma-bid [type=submit]');
        assert.equal(
          await admin.frame
            .locator('.ma-wallet,.ma-bid,.ma-private-bid')
            .count(),
          0,
        );
        const info = {
          scene,
          seed,
          lot: lot.id,
          seller: 1,
          bidder: 2,
          initialRevision: host().revision,
          sizes: [],
        };
        report.scenes.push(info);
        for (const [device, c, sizes] of [
          [
            'phone',
            phone,
            [
              [320, 568],
              [390, 660],
              [390, 844],
            ],
          ],
          [
            'host',
            admin,
            [
              [1920, 1080],
              [2560, 1440],
              [3840, 2160],
              [2560, 1600],
              [3440, 1440],
              [1280, 720],
            ],
          ],
          [
            'desktop',
            desk,
            [
              [1920, 1080],
              [3840, 2160],
              [1280, 720],
            ],
          ],
        ]) {
          for (const [width, height] of sizes) {
            await c.page.setViewportSize({ width, height });
            const metrics = await c.measureScreen(measure);
            assert.ok(
              metrics.lot?.width > 0 && metrics.price?.height > 0,
              'Missing auction contents',
            );
            info.sizes.push({ device, width, height, metrics });
          }
        }
        await captureAll('start');
        await amount.fill('37');
        await desk.frame.locator('#ma-bid-amount').fill('19');
        await phone.capture('draft', measure);
        const before = host().revision;
        const started = performance.now();
        await submit.tap();
        await phone.frame
          .locator('.room-root[data-room-revision="' + (before + 1) + '"]')
          .waitFor();
        info.automationTouchToObservedRevisionMs = performance.now() - started;
        assert.equal(host().revision, before + 1);
        await desk.sync();
        assert.equal(
          await desk.frame.locator('#ma-bid-amount').inputValue(),
          '19',
        );
        if (sealed) {
          assert.equal(view(bidder).gameView.self.sealedBid, 37);
          assert.equal(view(last).gameView.self.sealedBid, null);
          assert.equal(host().gameView.self, null);
          assert.equal(host().gameView.latest.sealedBids, null);
          assert.equal(await phone.frame.locator('.ma-private-bid').count(), 1);
          for (const c of [admin, desk]) {
            await c.sync();
            assert.doesNotMatch(
              await c.frame.locator('.ma-screen').innerText(),
              /37\s*千元/,
            );
          }
        } else {
          assert.equal(host().gameView.auction.currentBid, 37);
          assert.equal(
            await desk.frame.locator('#ma-bid-amount').getAttribute('min'),
            '38',
          );
          assert.ok(
            await desk.frame.locator('[data-ma-action=bid]').isDisabled(),
          );
        }
        await captureAll('submitted');
        for (const token of [seller, other, last]) {
          await act(
            token,
            sealed
              ? { type: 'sealed-bid', amount: token === seller ? 0 : 19 }
              : { type: 'pass' },
          );
        }
        const result = host().gameView;
        assert.equal(result.auction, null);
        assert.equal(result.latest.amount, 37);
        assert.equal(result.latest.winner, view(bidder).self.seatId);
        assert.equal(view(bidder).gameView.self.cash, 63);
        assert.equal(view(seller).gameView.self.cash, 137);
        assert.deepEqual(
          result.players[result.latest.winner].collection.map(
            (card) => card.id,
          ),
          [lot.id],
        );
        const saved = committed();
        assert.deepEqual(saved.collections[result.latest.winner], [lot.id]);
        assert.equal(saved.cash[result.latest.winner], 63);
        assert.equal(saved.cash[view(seller).self.seatId], 137);
        await captureAll('sold');
        Object.assign(info, {
          finalRevision: host().revision,
          confirmed: true,
          winner: 2,
          amount: 37,
          method:
            'one numeric fill and one touch submit, other actions through room.command',
        });
      },
    );
  }
});
