import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { paintedTable } from '../../support/table-scene.mjs';
import { withBlockedSave } from '../../support/blocked-save.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { seed, names, sequence, voyageGame } from './voyage-fixture.mjs';

function inspect(root) {
  const all = (selector) => [...root.querySelectorAll(selector)];
  const rect = (element) => element.getBoundingClientRect();
  return {
    overflow: document.documentElement.scrollWidth - innerWidth,
    lanes: all('.mn-track').length,
    publicShares: all('[data-mn-finance-share]').length,
    ledger: all('.mn-result-merchant').length,
    prices: all('.mn-market-track [aria-current=true]').map(
      (el) => el.textContent,
    ),
    narrow: all('.mn-confirm button:not(:disabled),.mn-destination').filter(
      (el) =>
        rect(el).height > 0 && Math.min(rect(el).width, rect(el).height) < 43.9,
    ).length,
  };
}
await verifyTable('manila', async (env) => {
  const scene = 'quay',
    diceSeed = 5704;
  env.report.recipe = { seed, diceSeed };
  await withTable(
    { ...env, matrix: true },
    { game: voyageGame(diceSeed), scene, seed, names },
    async ({
      host,
      act,
      send,
      view,
      hostToken,
      open,
      tokens,
      committed,
      retryLast,
    }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const g = () => host().gameView;
      const actor = () => tokens.find((t) => view(t).actions.length);
      const play = async (test) => {
        const token = actor();
        const a = view(token).actions.find(test);
        assert(a, g().phase + ' missing legal action');
        await act(token, a);
      };
      await play((a) => a.type === 'bid' && a.amount === 1);
      while (g().phase === 'auction') await play((a) => a.type === 'pass');
      await play((a) => a.type === 'skip-share');
      await play(
        (a) =>
          a.type === 'setup' &&
          a.cargos.join() === 'silk,jade,ginseng' &&
          a.positions.join() === '5,3,1',
      );
      const station = (id) => play((a) => a.type === 'place' && a.space === id);
      for (const id of [...sequence, 'pirate-1']) await station(id);
      assert.equal(g().phase, 'board');
      assert.equal(actor(), tokens[4]);
      const ready = (role, seat) =>
        paintedTable(env.report, open, role, seat, '.mn-harbor');
      const admin = await ready('host'),
        desk = await ready('desktop', tokens[0]),
        phone = await ready('phone', tokens[4]);
      const clients = [admin, desk, phone];
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      const sync = () => Promise.all(clients.map((c) => c.sync()));
      const snap = async (c, label) => {
        const m = await c.capture(label, inspect);
        assert(m.overflow <= 1);
        assert.equal(m.lanes, 3);
        assert.equal(m.publicShares, 0);
        assert.equal(m.narrow, 0);
        if (g().phase === 'round-result') assert.equal(m.ledger, 5);
      };
      const interact = async (c, el) => {
        if (c === phone) await el.tap();
        else await el.click();
      };
      const save = async (c, btn) => {
        const rev = host().revision;
        await interact(c, btn);
        await c.frame
          .locator('.room-root[data-room-revision="' + (rev + 1) + '"]')
          .waitFor();
        await sync();
        assert.equal(host().revision, rev + 1);
        assert.equal(g().self, null);
      };
      const choose = async (c, target) => {
        await interact(
          c,
          c.frame.locator('[data-manila-drop="' + target + '"]'),
        );
        await c.frame.locator('.mn-confirm').waitFor();
      };
      const confirm = (c) => c.frame.locator('.mn-confirm .mn-primary');
      const draft = async (c, a) => {
        await choose(c, a);
        await save(c, confirm(c));
      };
      const each = async (label) => {
        for (const c of clients) await snap(c, label);
      };
      await each('board');
      const stops = await Promise.all(clients.map(beginFrameSample));
      const hear = await beginPlaybackSample(admin);
      const old = committed(),
        revision = host().revision;
      await choose(phone, 'board:jade');
      await snap(phone, 'gangway');
      await phone.frame
        .locator('.mn-confirm')
        .getByText('取消', { exact: true })
        .tap();
      assert.equal(host().revision, revision);
      await choose(phone, 'board:jade');
      await withBlockedSave(env, scene, async () => {
        await confirm(phone).tap();
        await phone.frame.getByText(/操作未确认保存/).waitFor();
        assert.equal(revision, host().revision);
        assert(isDeepStrictEqual(committed(), old));
        await snap(phone, 'rejected');
        assert(await confirm(phone).isEnabled());
        assert.deepEqual(await hear(), []);
      });
      await save(phone, confirm(phone));
      await retryLast(tokens[4], { type: 'board', cargo: 'jade' });
      assert.equal(host().revision, revision + 1);
      assert.equal(g().boats[1].crew.length, 3);
      assert.equal(g().boats[1].position, 13);
      assert.equal(g().boats[1].destination, 'sea');
      assert.equal(actor(), tokens[4]);
      await snap(admin, 'aboard');
      await phone.frame.getByRole('button', { name: '留在海盗船' }).tap();
      await save(phone, confirm(phone));
      assert.equal(actor(), tokens[0]);
      const owner = view(tokens[0]).self.seatId;
      const cash = () => g().players[owner].cash;
      const start = cash();
      const credit = desk.frame.locator('.mn-credit');
      const finance = async (type) => {
        await credit.click();
        await save(
          desk,
          desk.frame
            .locator('.mn-finance-choice[data-manila-action="' + type + '"]')
            .first(),
        );
      };
      try {
        await finance('mortgage');
        assert.equal(cash(), start + 12);
        assert.equal(g().players[owner].mortgageCount, 1);
        for (const token of tokens.slice(1))
          assert.equal(
            view(token).gameView.players[owner].revealedShares.length,
            0,
          );
        await finance('repay');
        assert.equal(cash(), start - 3);
        assert.equal(g().players[owner].revealedShares.length, 1);
      } catch (error) {
        await desk.page.close();
        throw error;
      }
      await choose(desk, 'space:insurance');
      assert.match(
        await desk.frame.locator('.mn-confirm').innerText(),
        /最多赔 14/,
      );
      await snap(desk, 'risk');
      await save(desk, confirm(desk));
      assert.equal(cash(), start + 7);
      for (const id of ['cargo-ginseng-1', 'shipyard-1', 'port-2', 'pirate-1'])
        await station(id);
      await sync();
      assert.equal(g().phase, 'plunder');
      assert.equal(g().movement, 3);
      const taken = g().boats.find((b) => b.cargo === 'ginseng');
      assert(taken.plundered);
      assert.equal(taken.position, 13);
      assert.equal(taken.crew.length, 0);
      assert.equal(actor(), tokens[4]);
      await each('captured');
      const inspectPort = async (label, expected) => {
        const revision = host().revision;
        await admin.frame.locator('.mn-sail-log').click();
        const scope = admin.frame.locator('.mn-survey-window');
        const held = scope.locator('[data-observe-cargo=ginseng]');
        await held.waitFor();
        assert.equal(await held.textContent(), expected);
        if (label === 'docked') {
          for (const [cargo, caption] of [
            ['silk', '港A'],
            ['jade', '港B'],
          ]) {
            assert.equal(
              await scope
                .locator('[data-observe-cargo=' + cargo + ']')
                .textContent(),
              caption,
            );
          }
        }
        await admin.capture('lookout-' + label, () => true);
        await admin.page.keyboard.press('Escape');
        await scope.waitFor({ state: 'detached' });
        assert.equal(host().revision, revision);
      };
      await inspectPort('unresolved', '海上 13 格');
      assert.equal(await admin.frame.locator('.mn-raider-pennant').count(), 1);
      assert.equal(await admin.frame.locator('.mn-cradle').count(), 0);
      await choose(phone, 'destination:shipyard');
      await snap(phone, 'yard-choice');
      await phone.frame.locator('.mn-action-link').tap();
      await snap(phone, 'inspect-yard');
      const disputed = committed();
      await save(phone, confirm(phone));
      assert.equal(g().phase, 'round-result');
      const result = g().result;
      assert.deepEqual(result.port, ['silk', 'jade']);
      assert.deepEqual(result.shipyard, ['ginseng']);
      assert.deepEqual(result.plundered, ['ginseng']);
      const book = result.finance.players;
      const sum = (values) => Object.values(values).reduce((n, v) => n + v, 0);
      assert.equal(book[owner].expenses.insurance, 6);
      assert.equal(book[owner].borrowed, 12);
      assert.equal(book[owner].redeemed, 15);
      for (const id of g().seatOrder) {
        const row = book[id];
        assert.equal(
          row.closingCash - row.openingCash,
          sum(row.income) - sum(row.expenses) + row.borrowed - row.redeemed,
        );
        assert.equal(row.closingCash, g().players[id].cash);
        assert.equal(
          await admin.frame
            .locator('[data-seat-id="' + id + '"] [data-mn-net]')
            .getAttribute('data-mn-net'),
          String(row.closingCash - row.openingCash),
        );
      }
      for (const token of tokens)
        assert.deepEqual(view(token).gameView.result, result);
      assert.equal(g().market.ginseng, 0);
      await each('settled');
      const preserved = host().revision;
      const ship = phone.frame.locator(
        '.mn-lane[data-mn-cargo="ginseng"] .mn-lane-heading .mn-detail-button',
      );
      await ship.evaluate((el) =>
        el.scrollIntoView({
          block: 'center',
          inline: 'nearest',
          behavior: 'instant',
        }),
      );
      await ship.tap();
      const card = phone.frame.locator('.mn-detail-card');
      await card.waitFor();
      const watch = card.locator('.mn-survey-entry');
      assert(
        await watch.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            r.height >= 44 &&
            el.contains(
              el.ownerDocument.elementFromPoint(
                r.left + r.width / 2,
                r.top + r.height / 2,
              ),
            )
          );
        }),
      );
      await snap(phone, 'settled-ship');
      await watch.tap();
      const observed = phone.frame.locator('.mn-survey-window');
      await observed.waitFor();
      assert.equal(
        await observed.locator('[data-observe-cargo=ginseng]').textContent(),
        '坞A',
      );
      await phone.page.keyboard.press('Escape');
      await observed.waitFor({ state: 'detached' });
      assert.equal(host().revision, preserved);
      await inspectPort('docked', '坞A');
      assert.equal(await admin.frame.locator('.mn-mooring').count(), 2);
      assert.equal(await admin.frame.locator('.mn-cradle').count(), 1);
      for (const c of clients) {
        for (const [id, cargo] of [
          ['port-0', 'silk'],
          ['port-1', 'jade'],
          ['shipyard-0', 'ginseng'],
        ]) {
          const icon = c.frame.locator(
            '[data-mn-space="' + id + '"] [data-mn-berthed="' + cargo + '"]',
          );
          assert.equal(await icon.count(), 1);
          assert(
            await icon.evaluate((node) => {
              const marker = node.getBoundingClientRect();
              const words = node
                .closest('.mn-space-wrap')
                .querySelector('.mn-space-earn .mn-money');
              if (!words || !marker.width) return false;
              const range = document.createRange();
              range.selectNodeContents(words);
              return marker.right <= range.getBoundingClientRect().left + 1;
            }),
            id + ' cargo must not cover the payout on ' + c.device,
          );
        }
      }
      const jump = phone.frame.getByRole('button', {
        name: '查看收支',
        exact: true,
      });
      const receipt = phone.frame.locator('.mn-result-toggle');
      // The landscape toolbar uses display:contents; measure its actual back button.
      const bar = phone.frame.locator('.mn-toolbar > .button');
      const top = (await bar.boundingBox()).y;
      await jump.tap();
      await receipt.tap();
      assert.equal(await receipt.getAttribute('aria-expanded'), 'false');
      await jump.tap();
      assert.equal(await receipt.getAttribute('aria-expanded'), 'true');
      assert(
        await receipt.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return el.contains(
            document.elementFromPoint(
              r.left + r.width / 2,
              r.top + r.height / 2,
            ),
          );
        }),
      );
      await snap(phone, 'receipt');
      assert(Math.abs((await bar.boundingBox()).y - top) < 1);
      assert(await bar.evaluate((el) => el.getBoundingClientRect().top >= -1));
      assert.equal(
        await phone.frame
          .locator('.mn-player-scroll')
          .evaluate((el) => el.scrollTop),
        0,
      );
      assert.match(
        await desk.frame.locator('.mn-result-merchant').first().innerText(),
        /融资 −3/,
      );
      const details = desk.frame.locator('.mn-result-merchant').first();
      await details.locator('summary').click();
      assert.match(await details.innerText(), /抵押借入/);
      assert.match(await details.innerText(), /赎回支出/);
      await snap(desk, 'ledger');
      await details.locator('summary').click();
      env.report.frames = await Promise.all(stops.map((f) => f()));
      const heard = await hear();
      env.report.playback = { saved: heard };
      assert(heard.some((t) => t.result === 'started'));
      assert(heard.every((t) => t.result === 'started'));
      assert.equal(new Set(heard.map((t) => t.revision)).size, heard.length);
      const cp = host().history.at(-1).id;
      await send(hostToken, { type: 'rollback', checkpointId: cp });
      await sync();
      assert(isDeepStrictEqual(committed(), disputed));
      await phone.page.reload();
      await phone.sync();
      assert.equal(
        await phone.frame
          .locator('.mn-result-merchant,.mn-confirm,[data-motion="sail"]')
          .count(),
        0,
      );
      if (host().paused) {
        await send(hostToken, { type: 'resume' });
        await sync();
      }
      assert.deepEqual(await hear(), heard);
      await admin.frame.locator('[data-manila-sound]').click();
      assert.equal(
        await admin.frame
          .locator('[data-manila-sound]')
          .getAttribute('aria-pressed'),
        'false',
      );
      await draft(phone, 'destination:port');
      assert.deepEqual(g().result.shipyard, []);
      assert.equal(g().market.ginseng, 5);
      assert.equal(g().result.finance.players[owner].expenses.insurance, 0);
      await snap(admin, 'port');
      await save(admin, admin.frame.locator('.mn-next-voyage'));
      assert.equal(g().phase, 'auction');
      assert.equal(g().voyage, 2);
      assert.equal(await admin.frame.locator('.mn-voyage-result').count(), 0);
      assert.deepEqual(await hear(), heard);
      env.report.checks = {
        boarding: true,
        plunder: true,
        rejected: true,
        retried: true,
        privateCredit: true,
        financing: [12, 15],
        insurance: [6, 0],
        ginseng: [0, 5],
        balanced: 5,
        synced: 5,
        muted: true,
        rollback: true,
        next: true,
      };
    },
  );
});
