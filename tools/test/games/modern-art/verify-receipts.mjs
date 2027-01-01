// Exercise the light table with the same public receipts as the full scene.
import assert from 'node:assert/strict';
import * as game from '../../../../games/modern-art/index.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { checkTablePaint } from '../../support/table-scene.mjs';

function geometry(el) {
  const q = (s) => el.querySelector(s);
  const trigger = q('.ma-nav [aria-label="馆藏"]');
  return {
    height: trigger?.getBoundingClientRect().height,
    overflow: document.documentElement.scrollWidth - innerWidth,
    clipped: [
      ...el.querySelectorAll(
        '.ma-deal > span, .ma-receipts [data-payout], .ma-receipts strong',
      ),
    ].filter((n) => {
      // A CJK glyph can extend past the line box. Check the painted text
      // against the viewport and every ancestor that actually clips it.
      const range = document.createRange();
      range.selectNodeContents(n);
      const ink = range.getBoundingClientRect();
      if (
        !ink.width ||
        !ink.height ||
        ink.left < -1 ||
        ink.top < -1 ||
        ink.right > innerWidth + 1 ||
        ink.bottom > innerHeight + 1
      )
        return true;
      for (let parent = n; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        const box = parent.getBoundingClientRect();
        if (
          style.overflowX !== 'visible' &&
          (ink.left < box.left - 1 || ink.right > box.right + 1)
        )
          return true;
        if (
          style.overflowY !== 'visible' &&
          (ink.top < box.top - 1 || ink.bottom > box.bottom + 1)
        )
          return true;
      }
      return false;
    }).length,
    buttons: el.querySelectorAll('.ma-sale[data-sale]').length,
    income: el.querySelectorAll('.ma-receipts [data-payout]').length,
    wallet: !!q('.ma-bank .ma-value'),
    paintings: el.querySelectorAll('.ma-portals .ma-print').length,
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
      const button = (scope, name) =>
        scope.getByRole('button', { name, exact: true });
      for (const c of clients)
        await checkTablePaint(c.frame, 'modern-art', c.device, true);
      await button(admin.frame, '设置').first().click();
      const menu = admin.frame.locator('dialog.table-menu[open]');
      const sound = menu.getByRole('switch', { name: '声音', exact: true });
      assert.equal(await sound.getAttribute('aria-checked'), 'true');
      await sound.click();
      assert.equal(await sound.getAttribute('aria-checked'), 'false');
      await button(menu, '关闭面板').last().click();
      await menu.waitFor({ state: 'hidden' });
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
          const gallery = button(c.frame, '馆藏');
          await c.frame.locator('.ma-receipts').waitFor();
          for (const id of g().seatOrder) {
            const seat = c.frame.locator(
              `.ma-receipts button[data-buyer="${id}"]`,
            );
            assert.equal(
              await seat.locator('[data-payout]').getAttribute('data-payout'),
              String(result.income[id]),
            );
            assert.equal(
              await seat.getAttribute('data-victor'),
              String(g().winners.includes(id)),
            );
            if (end)
              assert.equal(
                await seat.locator('strong [data-value=coin]').innerText(),
                String(restored.cash[id]),
              );
            else assert.equal(await seat.locator('strong').count(), 0);
          }
          if (end || result.round === 1) await snap(c, 'round-' + result.round);
          await tap(c, gallery);
          const panel = c.frame.getByRole('dialog', { name: '各席馆藏' });
          await panel.waitFor();
          const rows = await panel.locator('.ma-alcove').evaluateAll((list) =>
            list.map((el) => ({
              income: el
                .querySelector('h3')
                .textContent.match(/收入 \+(\d+)/)?.[1],
              values: [...el.querySelectorAll('.ma-work .ma-method b')]
                .map((cell) => Number(cell.textContent))
                .sort((a, b) => a - b),
            })),
          );
          assert.deepEqual(
            rows,
            g().seatOrder.map((id) => ({
              income: String(result.income[id]),
              values: result.paintings[id]
                .map((card) => result.values[card.artistId])
                .sort((a, b) => a - b),
            })),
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
          await button(admin.frame, `开始第 ${table.round + 1} 轮`).click();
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
              assert(last.amount > 0);
              for (const c of clients) {
                const deal = c.frame.locator(
                  `.ma-sale[data-sale="${last.id}"] .ma-deal`,
                );
                const tag = deal.locator('[data-bank]');
                assert.equal(await tag.innerText(), '银行');
                assert.ok(await tag.isVisible());
                assert.equal(
                  await deal.locator('[data-value=coin]').innerText(),
                  String(last.amount),
                );
              }
              await snap(phone, 'self-buy');
              await button(admin.frame, '记录').click();
              const review = admin.frame.getByRole('dialog', {
                name: '拍卖记录',
              });
              await review
                .locator(`.ma-sale[data-sale="${last.id}"] [data-bank]`)
                .waitFor();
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
      // An empty record does not exercise scrolling. Check that the oldest
      // actual entry is fully reachable after all four rounds.
      await phone.page.setViewportSize({ width: 568, height: 320 });
      await button(phone.frame, '记录').tap();
      const ledger = phone.frame.getByRole('dialog', { name: '拍卖记录' });
      await ledger.waitFor();
      const record = await ledger.locator('.ma-page').evaluate((el) => {
        el.scrollTop = el.scrollHeight;
        const items = el.querySelectorAll('.ma-sales-book > li');
        const last = items[items.length - 1].getBoundingClientRect();
        const rect = el.getBoundingClientRect();
        return {
          count: items.length,
          scroll: el.scrollTop,
          reachable:
            last.bottom <= rect.bottom + 1 &&
            last.top >= rect.top - 1 &&
            rect.bottom <= innerHeight + 1,
        };
      });
      assert.equal(record.count, g().history.length);
      assert(record.scroll > 0 && record.reachable, JSON.stringify(record));
      await phone.capture('full-record', () => [innerWidth, innerHeight]);
      await button(ledger, '关闭').tap();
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
