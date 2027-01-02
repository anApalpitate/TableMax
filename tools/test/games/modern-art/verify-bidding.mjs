// This suite exercises the retained light table and its own controls.
import assert from 'node:assert/strict';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import * as game from '../../../../games/modern-art/index.ts';
import {
  checkPhoneRotation,
  checkViewports,
  verifyBidding,
  withTable,
} from '../../support/source-table.mjs';

import { assertDraft, assertStable } from '../../support/viewport-matrix.mjs';

// Open and sealed auctions share a submit control. Only the open auction
// exposes an enabled/disabled bid action when the minimum changes.
const openBid = '[data-ma-action=bid]';
const layout = {
  subject: '.ma-auction__paintings .ma-card__art',
  // The sealed-bid player layout uses per-seat envelopes instead of the
  // public participant strip. Read only who still owes a response.
  actor:
    '.ma-auction__participants .ma-active, .ma-theme__envelopes > span:not(.ma-theme__sealed)',
  price: '.ma-auction__price strong',
  action: '.ma-bid [type=submit]',
  regions: [
    '.ma-table',
    '.ma-auction',
    '.ma-auction__paintings',
    '.ma-player__workspace',
    '.ma-bid',
    '.ma-auction__participants',
  ],
  targets:
    '.ma-wallet strong,.ma-bid__range,.ma-bid__step,.ma-bid__submit button,.ma-private-bid,.ma-toolbar button,.ma-round',
};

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
    '.ma-toolbar button',
    '.ma-round',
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
    bottom: q('.ma-table-footer')?.getBoundingClientRect().bottom,
    lot: rect(q('.ma-auction__paintings .ma-card__art')),
    price: rect(q('.ma-auction__price strong')),
    orb,
    overlap,
    summary:
      innerWidth <= 639
        ? [
            ...root.querySelectorAll(
              '.ma-player-footer .ma-latest__copy p:first-child > :is(strong,span)',
            ),
          ].map((n) => ({
            overflow: n.scrollWidth - n.clientWidth,
            height: n.scrollHeight - n.clientHeight,
          }))
        : [],
    wallet: rect(q('.ma-wallet')),
    input: rect(q('#ma-bid-amount')),
    controls: [...root.querySelectorAll('.ma-bid button,.ma-bid input')].map(
      rect,
    ),
  };
};

const names = ['夏至', '云帆', '青禾', '安娜'];

function checkLayout(m) {
  assert.ok(m.scrollWidth <= m.width + 1, 'Horizontal table overflow');
  assert.deepEqual(
    m.overlap,
    [],
    'Resting interaction button overlaps game controls',
  );
  assert(
    m.summary.every((row) => row.overflow <= 1 && row.height <= 1),
    'Saved actor and action clipped',
  );
  if (m.bottom !== undefined)
    assert.ok(m.bottom <= m.height + 1, 'Management footer below viewport');
  for (const control of m.controls) {
    assert.ok(
      control.width >= 44 && control.height >= 44 && control.font >= 18,
      'Bid target too small',
    );
  }
}

// Only the disposable, newly created SQLite fixture receives a failing write.
async function rejectOnce(directory, submit, phone, committed) {
  const before = committed();
  const db = new DatabaseSync(join(directory, 'room.sqlite'));
  try {
    db.exec(
      "CREATE TRIGGER reject_bid BEFORE UPDATE OF data ON saves BEGIN SELECT RAISE(ABORT,'simulated save failure'); END",
    );
    await submit.tap();
    await phone.frame.getByText(/操作未确认保存/).waitFor();
    assert.deepEqual(committed(), before);
    const metrics = await phone.capture('rejected', measure);
    checkLayout(metrics);
    assert.equal(
      await phone.frame.locator('.ma-sale-receipt,.ma-private-bid').count(),
      0,
    );
    db.exec('DROP TRIGGER reject_bid');
    return metrics;
  } finally {
    db.close();
  }
}

await verifyBidding('modern-art', async (env) => {
  const { report } = env;
  report.scenes = [];
  for (const scene of ['open', 'sealed']) {
    const sealed = scene === 'sealed';
    const seed = 1;
    await withTable(
      env,
      { surface: 'flat', scene, game, names, seed },
      async ({
        open,
        tokens,
        act,
        host,
        view,
        committed,
        send,
        hostToken,
        submissions,
        retryLast,
      }) => {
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
        await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
        const lots = new Map();
        for (const c of clients)
          await c.frame.locator('.ma-auction__paintings').waitFor();
        const captureAll = async (label) => {
          for (const c of clients) {
            const m = await c.capture(label, measure);
            checkLayout(m);
            if (label !== 'sold')
              assert.ok(
                m.lot?.width > 0 && m.price?.height > 0,
                'Lot and bid status must be visible',
              );
            if (label === 'start') lots.set(c, m.lot);
            if (label === 'submitted') assertStable(lots.get(c), m.lot);
          }
        };
        const amount = phone.frame.locator('#ma-bid-amount');
        const submit = phone.frame.locator(layout.action);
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
        await checkViewports(env, {
          scene,
          clients,
          measure,
          layout,
          inspect: async (client, { device, width, height }, metrics) => {
            checkLayout(metrics);
            assert.ok(
              metrics.lot?.width > 0 && metrics.price?.height > 0,
              'Missing auction contents',
            );
            if (width === 3840 && height === 2160 && device === 'desktop') {
              const display = await client.frame
                .locator('.ma-auction__paintings')
                .evaluate((el) => {
                  const rect = el.getBoundingClientRect();
                  const art = el
                    .querySelector('.ma-card__art')
                    .getBoundingClientRect();
                  const rack = document.querySelector('#ma-hand-gallery');
                  const bounds = rack.getBoundingClientRect();
                  const cards = [
                    ...rack.querySelectorAll('.ma-hand__card'),
                  ].map((c) => c.getBoundingClientRect());
                  return {
                    offset: Math.abs(
                      rect.x + rect.width / 2 - art.x - art.width / 2,
                    ),
                    visible: cards.filter(
                      (c) =>
                        c.left >= bounds.left - 1 &&
                        c.right <= bounds.right + 1 &&
                        c.top >= bounds.top - 1 &&
                        c.bottom <= bounds.bottom + 1,
                    ).length,
                    total: cards.length,
                    overflow: rack.scrollHeight - rack.clientHeight,
                  };
                });
              assert.ok(
                metrics.lot.width >= 385 && display.offset < 2,
                JSON.stringify({ display, lot: metrics.lot }),
              );
              assert.ok(
                display.visible >= Math.min(6, display.total) &&
                  display.overflow <= 1,
                JSON.stringify(display),
              );
              info.exhibition = display;
              await client.capture('gallery-4k', measure);
            }
            info.sizes.push({ device, width, height, metrics });
          },
        });
        await captureAll('start');
        const hear = await beginPlaybackSample(admin);
        if (sealed) assert.match(await submit.innerText(), /不投标/);
        await amount.fill('37');
        const deskDraft = desk.frame.locator('#ma-bid-amount');
        await deskDraft.fill('19');
        const originalDraft = await deskDraft.inputValue();
        assert.equal(originalDraft, '19');
        await phone.capture('draft', measure);
        info.rotation = await checkPhoneRotation(
          env,
          scene,
          phone,
          submissions,
          () => amount.inputValue(),
        );
        assert.equal(await amount.inputValue(), '37');
        if (!sealed) {
          const rejected = await rejectOnce(
            join(env.work, scene),
            submit,
            phone,
            committed,
          );
          assert.deepEqual(
            rejected.lot,
            lots.get(phone),
            'Failed write displaced the painting',
          );
        }
        assert.equal(await amount.inputValue(), '37');
        assert.equal(host().revision, info.initialRevision);
        const before = host().revision;
        const started = performance.now();
        await phone.commit(submit, { revision: before });
        info.automationTouchToObservedRevisionMs = performance.now() - started;
        assert.equal(host().revision, before + 1);
        await desk.sync();
        assert.equal(
          await desk.frame.locator('#ma-bid-amount').inputValue(),
          '19',
        );
        if (sealed) {
          await phone.page.reload();
          await phone.frame.locator('.ma-private-bid').waitFor();
          assert.equal(view(bidder).gameView.self.sealedBid, 37);
          assert.equal(view(last).gameView.self.sealedBid, null);
          assert.equal(host().gameView.self, null);
          assert.equal(host().gameView.latest.sealedBids, null);
          assert.equal(await phone.frame.locator('.ma-private-bid').count(), 1);
          for (const c of [admin, desk]) {
            await c.sync();
            assert.doesNotMatch(
              await c.frame.locator('.ma-screen').innerText(),
              /(?<!\d)37(?!\d)/,
            );
          }
        } else {
          assert.equal(host().gameView.auction.currentBid, 37);
          info.draft = {
            before: originalDraft,
            after: await deskDraft.inputValue(),
            min: Number(await deskDraft.getAttribute('min')),
            expectedMin: 38,
            disabled: await desk.frame.locator(openBid).isDisabled(),
          };
          assertDraft(info.draft);
        }
        await captureAll('submitted');
        for (const c of clients)
          assert.equal(
            await c.frame
              .locator('.ma-record,.ma-sold-lot,.ma-sale-receipt')
              .count(),
            0,
          );
        const frameStops = await Promise.all(clients.map(beginFrameSample));
        await admin.frame.locator('.ma-screen').evaluate((el) => {
          el.arrivals = [];
          el.reviewObserver = new MutationObserver((records) => {
            for (const record of records)
              for (const node of record.addedNodes)
                if (node.nodeType === 1 && node.matches('.ma-salon-seal'))
                  el.arrivals.push({
                    anonymous: !node.textContent,
                    hidden: node.getAttribute('aria-hidden'),
                  });
          });
          el.reviewObserver.observe(el, { childList: true });
        });
        const checkpointId = host().history.at(-1).id;
        const branch = host().branch;
        for (const token of [seller, other, last]) {
          const action = sealed
            ? { type: 'sealed-bid', amount: token === seller ? 0 : 19 }
            : { type: 'pass' };
          if (token !== last) await act(token, action);
          else {
            const revision = host().revision;
            await desk.sync();
            await desk.commit(
              desk.frame.locator(
                sealed ? layout.action : '[data-ma-action=pass]',
              ),
              { revision },
            );
            // Use the exact envelope from the real player's click for the lost-ACK retry.
            await retryLast(token, action);
            assert.equal(host().revision, revision + 1);
          }
        }
        const result = host().gameView;
        assert.equal(result.auction, null);
        assert.equal(result.latest.amount, 37);
        {
          await admin.frame.locator('.ma-sold-preview').first().waitFor();
          info.collection = await admin.frame
            .locator('.ma-screen')
            .evaluate(async (el) => {
              await new Promise((done) =>
                requestAnimationFrame(() => requestAnimationFrame(done)),
              );
              el.reviewObserver.disconnect();
              return el.arrivals;
            });
          assert.deepEqual(info.collection, [
            { anonymous: true, hidden: 'true' },
          ]);
          for (const c of [desk, phone])
            assert.equal(await c.frame.locator('.ma-salon-seal').count(), 0);
        }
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
        info.frames = await Promise.all(frameStops.map((stop) => stop()));
        const receipt = (c) =>
          c.frame.getByRole('button', { name: /查看成交明细/ });
        for (const c of clients) {
          const button = receipt(c);
          await button.waitFor();
          const payment = button.locator('[data-payment-to=seller]');
          assert.equal(await payment.innerText(), '第 1 席收款');
          assert.ok(await payment.isVisible());
          assert.match(
            await button.getAttribute('aria-label'),
            /收款方为1 席 · 夏至/,
          );
          const box = await button.boundingBox();
          assert.ok(box && box.width >= 44 && box.height >= 44);
          if (c === desk) {
            const geometry = await button.evaluate((el) => {
              const stage = el.closest('.ma-auction');
              const title = stage
                .querySelector('.ma-offer-identity')
                .getBoundingClientRect();
              const status = stage
                .querySelector('.ma-offer-status')
                .getBoundingClientRect();
              const slot = stage.getBoundingClientRect();
              return {
                center: (title.top + status.bottom) / 2,
                stageCenter: slot.top + slot.height / 2,
                bottom: el.getBoundingClientRect().bottom,
                edge: slot.bottom,
              };
            });
            assert.ok(
              Math.abs(geometry.center - geometry.stageCenter) < 55 &&
                geometry.bottom <= geometry.edge + 1,
              JSON.stringify(geometry),
            );
            info.receiptLayout = geometry;
          }
          if (c === phone) await button.tap();
          else await button.click();
          const panel = c.frame.locator('.ma-record');
          await panel.waitFor();
          const bill = await panel.locator('.ma-record__payment').innerText();
          assert.match(bill, /(?<!\d)37(?!\d)/);
          await panel
            .locator('.ma-record__payment .ma-cash .ma-notes')
            .first()
            .waitFor();
          assert.match(bill, /夏至/);
          assert.match(bill, /云帆/);
          assert.equal(
            await panel.locator('.ma-record__art figure').count(),
            1,
          );
          assert.equal(
            await panel.locator('.ma-record__sealed li').count(),
            sealed ? 4 : 0,
          );
          if (sealed)
            assert.match(
              await panel
                .locator('.ma-record__sealed [data-winner]')
                .innerText(),
              /(?<!\d)37(?!\d)/,
            );
          const ok = await panel.evaluate(
            (el) => el.scrollWidth <= el.clientWidth + 1,
          );
          assert(ok, 'Receipt overflows ' + c.device);
          await c.capture('receipt', measure);
          await c.page.keyboard.press('Escape');
          await panel.waitFor({ state: 'detached' });
          assert(await button.evaluate((el) => el === document.activeElement));
        }
        info.playback = await hear();
        const saleCue = info.playback.filter((s) => s.volume === 0.49);
        assert.equal(saleCue.length, 1);
        assert.equal(saleCue[0].result, 'started');
        assert.equal(saleCue[0].revision, host().revision);
        await admin.frame.getByRole('button', { name: /提示音已开启/ }).click();
        assert.match(
          await phone.frame.locator('.ma-sale-receipt').innerText(),
          /你以\s*37\s*拍得/,
        );
        await receipt(phone).tap();
        await phone.frame.locator('.ma-record').waitFor();
        await send(hostToken, { type: 'rollback', checkpointId });
        assert.notEqual(host().branch, branch);
        await phone.sync();
        assert.equal(await phone.frame.locator('.ma-sale-receipt').count(), 0);
        assert.equal(await phone.frame.locator('.ma-record').count(), 0);
        assert.deepEqual(await hear(), info.playback);
        assert.equal(committed().auction.kind, scene);
        Object.assign(info, {
          finalRevision: host().revision,
          confirmed: true,
          checks: {
            rotation: true,
            retrySameAction: true,
            rollback: true,
            saveRejected: !sealed,
            reloadedWhileSealed: sealed,
          },
          winner: 2,
          amount: 37,
          method: sealed
            ? 'Touch submit, reload while sealed, retry the final room action and roll back'
            : 'Touch submit with forced SQLite rejection, explicit resubmit, retry the final room action and roll back',
        });
      },
    );
  }
  await withTable(
    env,
    {
      surface: 'flat',
      game,
      scene: 'dense',
      seed: 1,
      names: [
        '画廊管理员测试员',
        '云帆ArtStudio12',
        'SixteenLetterABC',
        '水墨',
        '青禾',
      ],
    },
    async ({ open, act, tokens, host, view }) => {
      const [seller, bidder, other] = tokens;
      await act(seller, { type: 'offer', cardId: 'manuel-01' });
      await act(other, { type: 'bid', amount: 99 });
      const phone = await open('phone', bidder);
      const admin = await open('host');
      const desktop = await open('desktop', tokens[3]);
      for (const c of [phone, admin, desktop]) {
        await c.frame.locator('.ma-auction__paintings').waitFor();
        checkLayout(await c.capture('limit', measure));
      }
      const field = phone.frame.getByRole('spinbutton', { name: '你的出价' });
      assert.equal(await field.inputValue(), '100');
      await checkViewports(env, {
        scene: 'dense',
        clients: [phone, admin, desktop],
        measure,
        layout,
        include: (item) =>
          item.kind === 'full' ||
          (item.device === 'phone' &&
            ['568x320', '660x390'].includes(item.width + 'x' + item.height)),
        inspect: async (c, item, metrics) => {
          checkLayout(metrics);
          if (item.device === 'phone' && item.kind !== 'full') {
            const submit = c.frame.locator(openBid);
            await submit.scrollIntoViewIfNeeded();
            await submit.tap({ trial: true });
            checkLayout(await c.capture('short-' + item.height, measure));
          }
        },
      });
      await field.fill('101');
      assert.equal(await field.getAttribute('aria-invalid'), 'true');
      await field.fill('100');
      const revision = host().revision;
      await phone.commit(field, { key: 'Enter', revision });
      assert.equal(
        host().gameView.auction.highBidder,
        view(bidder).self.seatId,
      );
      assert.equal(host().gameView.auction.currentBid, 100);
      report.dense = {
        players: 5,
        maximum: 100,
        keyboard: true,
        shortTouch: true,
      };
    },
  );
});
