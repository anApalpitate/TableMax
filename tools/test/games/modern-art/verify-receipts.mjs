// This suite exercises the retained light table and its own controls.
import assert from 'node:assert/strict';
import * as game from '../../../../games/modern-art/index.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';

function geometry(el) {
  const q = (s) => el.querySelector(s);
  const trigger = q('.ma-revenue-open');
  return {
    height: trigger?.getBoundingClientRect().height,
    overflow: document.documentElement.scrollWidth - innerWidth,
    clipped: [
      ...el.querySelectorAll(
        '.ma-player-footer .ma-latest__copy p:first-child>:is(strong,span)',
      ),
    ].filter(
      (n) =>
        n.scrollWidth > n.clientWidth + 1 ||
        n.scrollHeight > n.clientHeight + 1,
    ).length,
    buttons: el.querySelectorAll('.ma-sale-receipt,.ma-sold-lot').length,
    income: el.querySelectorAll('.ma-results__income>[data-seat-id]').length,
    wallet: !!q('.ma-wallet'),
    paintings: el.querySelectorAll('.ma-auction__paintings .ma-card__art')
      .length,
  };
}

await verifyTable('modern-art', async (env) => {
  const names = ['伊宁', '贝林', '怀青', '晓光', '晨星'];
  await withTable(
    env,
    { surface: 'flat', game, scene: 'salon', seed: 19, names },
    async ({ act, committed, open, tokens, view, host }) => {
      const g = () => host().gameView;
      const admin = await open('host'),
        phone = await open('phone', tokens[1]),
        desktop = await open('desktop', tokens[2]);
      const clients = [admin, desktop, phone];
      const sync = () => Promise.all(clients.map((c) => c.sync()));
      const snap = async (c, label) => {
        const m = await c.capture(label, geometry);
        assert.ok(m.overflow <= 1);
        if (c === admin) assert(!m.wallet);
        if (c === phone) assert.equal(m.clipped, 0);
        if (g().roundResult) {
          assert.equal(m.income, 5);
          assert(m.height >= 44);
        }
      };
      const tap = async (c, locator) => {
        if (c === phone) await locator.tap();
        else await locator.click();
      };
      await admin.frame.getByRole('button', { name: /提示音已开启/ }).click();
      const heard = await beginPlaybackSample(admin);
      const modes = new Set();
      let steps = 0,
        sales = 0,
        pairs = 0,
        selfBuys = 0;
      const results = [];
      const inspectIncome = async () => {
        const result = g().roundResult;
        assert(result);
        const end = g().phase === 'ended';
        const restored = committed();
        assert.equal(restored.results.length, result.round);
        const amounts = Object.values(result.income);
        let works = 0;
        for (const seat of g().seatOrder) {
          const total = result.paintings[seat].reduce(
            (n, c) => n + result.values[c.artistId],
            0,
          );
          works += result.paintings[seat].length;
          assert.equal(total, result.income[seat]);
          assert.equal(
            g().players[seat].cash,
            end ? restored.cash[seat] : null,
          );
        }
        await sync();
        for (const c of clients) {
          const button = c.frame.getByRole('button', {
            name: '收入明细',
            exact: true,
          });
          await button.waitFor();
          if (end || result.round === 1) await snap(c, 'round-' + result.round);
          await tap(c, button);
          const panel = c.frame.locator('.ma-record');
          await panel.waitFor();
          const rows = await panel
            .locator('[data-ma-income-seat]')
            .evaluateAll((list) =>
              list.map((el) =>
                [...el.querySelectorAll('[data-ma-subtotal]')].reduce(
                  (n, cell) => n + Number(cell.dataset.maSubtotal),
                  0,
                ),
              ),
            );
          assert.deepEqual(
            rows,
            g().seatOrder.map((id) => result.income[id]),
          );
          assert(
            await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          );
          if (end || result.round === 1)
            await snap(c, 'income-' + result.round);
          await c.page.keyboard.press('Escape');
          await panel.waitFor({ state: 'detached' });
        }
        results.push({
          round: result.round,
          reason: result.reason,
          works,
          amounts,
        });
      };
      while (steps < 500) {
        const table = g();
        assert.equal(table.self, null);
        if (table.roundResult) {
          await inspectIncome();
          if (table.phase === 'ended') break;
          const revision = host().revision;
          await admin.frame.locator('.ma-next-round').click();
          await admin.frame
            .locator('.room-root[data-room-revision="' + (revision + 1) + '"]')
            .waitFor();
          await sync();
          assert.equal(g().phase, 'offer');
          continue;
        }
        const actor = tokens.find((t) => view(t).actions.length);
        const actions = view(actor).actions;
        const auction = table.auction;
        const mode = auction?.kind;
        const paired = auction?.cards.length === 2;
        if (mode && !modes.has(mode)) {
          modes.add(mode);
          await sync();
          await snap(admin, mode);
        }
        if (paired && !pairs) {
          await sync();
          await snap(phone, 'paired');
        }
        const candidate =
          actions.find((a) => a.type === 'add-double') ??
          actions.find((a) => a.type === 'set-price' && a.amount === 12) ??
          actions.find(
            (a) =>
              a.type === 'sealed-bid' && a.amount === tokens.indexOf(actor) + 4,
          ) ??
          actions.find(
            (a) => a.type === 'bid' && !auction.currentBid && a.amount === 9,
          ) ??
          actions.find((a) => a.type === 'pass') ??
          actions[0];
        assert(candidate);
        await act(actor, candidate);
        steps++;
        const after = g();
        if (after.latest?.verb === 'sale') {
          const last = after.latest;
          assert.equal(last.sealedBids !== null, mode === 'sealed');
          assert(last.winner);
          assert.equal(after.finalCash, null);
          sales++;
          if (paired) pairs++;
          if (last.winner === last.actor) {
            selfBuys++;
            if (selfBuys === 1) {
              await sync();
              const receipt = admin.frame.locator('.ma-sold-lot');
              for (const c of clients) {
                const tag = c.frame.locator('[data-payment-to=bank]');
                assert.equal(await tag.innerText(), '银行收款');
                assert.ok(await tag.isVisible());
              }
              await snap(phone, 'self-buy');
              await receipt.click();
              const review = admin.frame.locator('.ma-record');
              assert.match(await review.innerText(), /银行/);
              await snap(admin, 'bank');
              await admin.page.keyboard.press('Escape');
              await review.waitFor({ state: 'detached' });
            }
          }
        }
        if (after.auction?.kind === 'sealed')
          assert.equal(after.latest.sealedBids, null);
      }
      assert.equal(g().phase, 'ended');
      assert.equal(results.length, 4);
      assert.equal(modes.size, 5);
      assert(selfBuys > 0 && pairs > 0);
      assert.deepEqual(await heard(), []);
      env.report.match = {
        steps,
        sales,
        pairs,
        selfBuys,
        modes: [...modes],
        results,
        muted: true,
      };
    },
  );
});
