import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { paintedTable } from '../../support/table-scene.mjs';
import { withBlockedSave } from '../../support/blocked-save.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { listenForClips } from '../../support/playing-clips.mjs';
import { seed, names, sequence, voyageGame } from './voyage-fixture.mjs';

function inspect(root) {
  const all = (selector) => [...root.querySelectorAll(selector)];
  const rect = (element) => element.getBoundingClientRect();
  return {
    overflow: document.documentElement.scrollWidth - innerWidth,
    ledger: all('.mh-totals button').length,
    wallets: all('[data-wallet-seat]').map((el) => el.dataset.walletSeat),
    privateCards: all('[data-ticket]').length,
    routes: all('.mh-route-label b').map((el) => el.textContent.trim()),
    narrow: all(
      'button[data-act=confirm],button[data-act=cancel],.mh-dock button,.mh-boarding button,button[data-act=ledger]',
    ).filter(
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
        paintedTable(
          env.report,
          open,
          role,
          seat,
          '.mh-table[data-phase=board]',
        );
      const admin = await ready('host'),
        desk = await ready('desktop', tokens[0]),
        phone = await ready('phone', tokens[4]);
      const clients = [admin, desk, phone];
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      const sync = () => Promise.all(clients.map((c) => c.sync()));
      const snap = async (c, label) => {
        const m = await c.capture(label, inspect);
        assert(m.overflow <= 1);
        assert.equal(m.privateCards, 0);
        assert.deepEqual(
          m.wallets,
          c === admin
            ? []
            : [view(c === desk ? tokens[0] : tokens[4]).self.seatId],
        );
        assert.equal(m.narrow, 0);
        if (g().phase === 'round-result') {
          if (c === admin) assert.equal(m.ledger, 5);
          assert.equal(m.routes.length, 3);
        }
      };
      const interact = async (c, el) => {
        if (c === phone) await el.tap();
        else await el.click();
      };
      const control = (c, id) =>
        c.frame.locator('button[data-act="' + id + '"]');
      const choice = (c, id) =>
        c.frame.locator('button[data-choice="' + id + '"]');
      const journal = (c) => c.frame.getByRole('dialog', { name: '航次账册' });
      const closeBook = async (c) => {
        await c.page.keyboard.press('Escape');
        await journal(c).waitFor({ state: 'detached' });
      };
      const save = async (c, btn) => {
        await c.commit(btn, { observer: admin });
        await sync();
        assert.equal(g().self, null);
      };
      const confirm = (c) => control(c, 'confirm');
      const choose = async (c, id) => {
        const revision = host().revision;
        await interact(c, choice(c, id));
        await confirm(c).waitFor();
        assert.equal(await choice(c, id).getAttribute('aria-pressed'), 'true');
        assert.equal(host().revision, revision);
      };
      const draft = async (c, a) => {
        await choose(c, a);
        await save(c, confirm(c));
      };
      const each = async (label) => {
        for (const c of clients) await snap(c, label);
      };
      await each('board');
      env.report.sounds = [];
      const clips = await listenForClips(
        admin,
        'manila',
        [
          'boarding-v1',
          'wood-v1',
          'coin-v1',
          'premium',
          'pirate-v1',
          'claim',
          'yard-result',
        ],
        env.report,
      );
      const checkSavedSound = (...names) => clips.check(host().revision, names);
      const stops = await Promise.all(clients.map(beginFrameSample));
      const hear = await beginPlaybackSample(admin);
      const old = committed(),
        revision = host().revision;
      await choose(phone, 'jade');
      await snap(phone, 'gangway');
      await control(phone, 'cancel').tap();
      assert.equal(
        await choice(phone, 'jade').getAttribute('aria-pressed'),
        'false',
      );
      assert.equal(host().revision, revision);
      await choose(phone, 'jade');
      await withBlockedSave(env, scene, async () => {
        await confirm(phone).tap();
        await phone.frame
          .getByRole('alert')
          .filter({ hasText: '未保存，可重试' })
          .waitFor();
        assert.equal(revision, host().revision);
        assert(isDeepStrictEqual(committed(), old));
        await snap(phone, 'rejected');
        assert(await confirm(phone).isEnabled());
        assert.deepEqual(await hear(), []);
      });
      await save(phone, confirm(phone));
      await checkSavedSound('boarding-v1');
      await retryLast(tokens[4], { type: 'board', cargo: 'jade' });
      assert.equal(host().revision, revision + 1);
      assert.equal(g().boats[1].crew.length, 3);
      assert.equal(g().boats[1].position, 13);
      assert.equal(g().boats[1].destination, 'sea');
      assert.equal(actor(), tokens[4]);
      await snap(admin, 'aboard');
      await save(phone, choice(phone, 'stay'));
      await checkSavedSound('wood-v1');
      assert.equal(actor(), tokens[0]);
      const owner = view(tokens[0]).self.seatId;
      const cash = () => g().players[owner].cash;
      const start = cash();
      const finance = async (type) => {
        await desk.frame.locator('[data-wallet-seat]').click();
        const dialog = journal(desk);
        await dialog
          .locator('button[data-ticket]')
          .filter({ hasText: type === 'mortgage' ? '质押 +₱12' : '赎回 ₱15' })
          .first()
          .click();
        assert.equal(await admin.frame.locator('[data-ticket]').count(), 0);
        assert.equal(await phone.frame.locator('[data-ticket]').count(), 0);
        await save(desk, control(desk, 'commit-share'));
        await checkSavedSound('coin-v1');
        await dialog.waitFor({ state: 'detached' });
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
      await choose(desk, 'insurance');
      await snap(desk, 'risk');
      assert.match(
        await desk.frame.locator('.mh-placement').innerText(),
        /先收 ₱10.*最多赔 ₱14/s,
      );
      await save(desk, confirm(desk));
      await checkSavedSound('premium');
      assert.equal(cash(), start + 7);
      for (const id of [
        'cargo-ginseng-1',
        'shipyard-1',
        'port-2',
        'pirate-1',
      ]) {
        await station(id);
        await checkSavedSound(id === 'pirate-1' ? 'pirate-v1' : 'wood-v1');
      }
      await sync();
      assert.equal(g().phase, 'plunder');
      assert.equal(g().movement, 3);
      const taken = g().boats.find((b) => b.cargo === 'ginseng');
      assert(taken.plundered);
      assert.equal(taken.position, 13);
      assert.equal(taken.crew.length, 0);
      assert.equal(actor(), tokens[4]);
      await each('captured');
      const inspectPort = async (c, label, expected) => {
        const locked = host().revision;
        await interact(c, c.frame.locator('[data-journal]'));
        const scope = journal(c);
        await scope.waitFor();
        await interact(c, scope.getByRole('button', { name: '船队与岗位' }));
        const vessels = scope.locator('.mh-fleet');
        await vessels.first().waitFor();
        assert.equal(await vessels.count(), 3);
        const position = async (name) =>
          vessels
            .filter({ hasText: name })
            .locator(':scope > span')
            .first()
            .textContent();
        assert.equal(await position('人参船'), expected);
        assert.match(
          await vessels.filter({ hasText: '人参船' }).innerText(),
          /已被掠夺/,
        );
        if (g().result) {
          assert.equal(await position('丝绸船'), '港口A');
          assert.equal(await position('翡翠船'), '港口B');
        }
        await c.capture('lookout-' + label, () => true);
        await closeBook(c);
        assert.equal(host().revision, locked);
      };
      await inspectPort(admin, 'unresolved', '13 格');
      assert.equal(
        await admin.frame.locator('[data-spot=loot-ginseng]').count(),
        1,
      );
      await choose(phone, 'shipyard');
      assert.match(await choice(phone, 'shipyard').innerText(), /保险行赔 ₱6/);
      assert.match(
        await phone.frame.locator('.mh-proposal').innerText(),
        /股价不涨，保险行赔 ₱6/,
      );
      await snap(phone, 'yard-choice');
      await inspectPort(phone, 'inspect-yard', '13 格');
      assert.equal(
        await choice(phone, 'shipyard').getAttribute('aria-pressed'),
        'true',
      );
      const disputed = committed();
      await save(phone, confirm(phone));
      await checkSavedSound('claim', 'yard-result');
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
        const cells = admin.frame
          .locator('button.mh-total-row')
          .filter({ hasText: names[g().seatOrder.indexOf(id)] });
        await cells.waitFor();
        assert.equal(
          await cells.locator(':scope > b').innerText(),
          (row.closingCash > row.openingCash
            ? '+'
            : row.closingCash < row.openingCash
              ? '-'
              : '') +
            '₱' +
            Math.abs(row.closingCash - row.openingCash),
        );
        assert.equal(
          await cells.locator(':scope > strong').innerText(),
          '₱' + row.closingCash,
        );
      }
      for (const token of tokens)
        assert.deepEqual(view(token).gameView.result, result);
      assert.equal(g().market.ginseng, 0);
      await each('settled');
      const preserved = host().revision;
      await inspectPort(admin, 'docked', '修船坞A');
      await inspectPort(phone, 'settled-ship', '修船坞A');
      for (const c of clients) {
        for (const [id, name, place] of [
          ['silk', '丝绸', '港口A'],
          ['jade', '翡翠', '港口B'],
          ['ginseng', '人参', '修船坞A'],
        ]) {
          const label = c.frame.locator(
            '[data-spot=route-' + id + '] .mh-route-label',
          );
          assert.equal(
            (await label.locator('b').textContent()).trim(),
            name + ' ' + place,
          );
          assert(
            await label.evaluate((el) => {
              const box = el.getBoundingClientRect();
              const siblings = [...el.children].map((n) =>
                n.getBoundingClientRect(),
              );
              return (
                box.width > 0 &&
                box.height > 0 &&
                siblings.every(
                  (r) =>
                    r.left >= -1 &&
                    r.right <= innerWidth + 1 &&
                    r.top >= -1 &&
                    r.bottom <= innerHeight + 1,
                ) &&
                siblings[0].bottom <= siblings[1].top + 1
              );
            }),
            id + ' destination and price must stay visible on ' + c.device,
          );
        }
      }
      const jump = control(phone, 'ledger');
      const top = (await jump.boundingBox()).y;
      const hit = async (el) =>
        assert(
          await el.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.height >= 43.9 &&
              r.width >= 43.9 &&
              r.y >= -1 &&
              r.bottom <= innerHeight + 1 &&
              el.contains(
                document.elementFromPoint(
                  r.x + r.width / 2,
                  r.y + r.height / 2,
                ),
              )
            );
          }),
        );
      for (let turn = 0; turn < 2; turn++) {
        await hit(jump);
        await jump.tap();
        const page = journal(phone);
        await page.locator('.mh-receipt').waitFor();
        assert.equal(await page.locator('.mh-person-tabs button').count(), 5);
        const exit = page.getByRole('button', { name: '合上账册' });
        await hit(exit);
        if (turn === 1) await snap(phone, 'receipt');
        await exit.tap();
        await page.waitFor({ state: 'detached' });
        assert(Math.abs((await jump.boundingBox()).y - top) < 1);
      }
      await control(desk, 'ledger').click();
      const details = journal(desk).locator('.mh-receipt');
      await details.waitFor();
      assert.match(await details.innerText(), /借还 -₱3/);
      for (const [label, amount] of [
        ['质押借款', '+₱12'],
        ['赎回', '-₱15'],
        ['保险理赔', '-₱6'],
      ]) {
        assert.equal(
          await details
            .locator('.mh-lines > div')
            .filter({ hasText: label })
            .locator('b')
            .innerText(),
          amount,
        );
      }
      await snap(desk, 'ledger');
      await closeBook(desk);
      assert.equal(host().revision, preserved);
      env.report.frames = await Promise.all(stops.map((f) => f()));
      const heard = await hear();
      env.report.playback = { saved: heard };
      assert(heard.some((t) => t.result === 'started'));
      assert(heard.every((t) => t.result === 'started'));
      // Settlement pays the claim and then rings the bell on the same save.
      // Every other saved step plays exactly one clip. A retry adds none.
      assert.equal(env.report.sounds.length, 10);
      assert.deepEqual(
        heard.map((t) => t.revision),
        env.report.sounds.flatMap((row) => row.actual.map(() => row.revision)),
      );
      const cp = host().history.at(-1).id;
      await send(hostToken, { type: 'rollback', checkpointId: cp });
      await sync();
      assert(isDeepStrictEqual(committed(), disputed));
      const restored = host();
      const pausedRaid = async (label) => {
        assert.equal(host().paused, true);
        assert.equal(host().instanceId, restored.instanceId);
        assert.equal(host().branch, restored.branch);
        assert.equal(host().revision, restored.revision);
        assert.equal(g().phase, 'plunder');
        assert.equal(g().turnSeat, view(tokens[4]).self.seatId);
        for (const token of [hostToken, ...tokens])
          assert.deepEqual(view(token).actions, []);
        // Wait for the real scene, not just the room wrapper. A reload can
        // otherwise race resume and never render the paused player's view.
        const table = phone.frame.locator('.mh-table[data-phase=plunder]');
        await phone.frame.locator('dialog.table-pause[open]').waitFor();
        await phone.frame
          .locator('.mh-table[data-phase=plunder], .table-notice [role=alert]')
          .first()
          .waitFor();
        assert.equal(
          await phone.frame.locator('.table-notice [role=alert]').count(),
          0,
        );
        await table.waitFor();
        assert.equal(await table.getAttribute('data-acting'), 'false');
        assert.equal(
          await table.locator('[data-choice], [data-act=confirm]').count(),
          0,
        );
        assert.equal(await phone.frame.locator('.table-resume').count(), 0);
        await snap(phone, label);
      };
      await pausedRaid('paused');
      await phone.page.reload();
      await phone.sync();
      await pausedRaid('paused-reloaded');
      assert.equal(
        await phone.frame
          .locator(
            '.mh-ledger,[data-act=confirm],[data-choice][aria-pressed=true],.mh-receipt',
          )
          .count(),
        0,
      );
      await send(hostToken, { type: 'resume' });
      await sync();
      assert.equal(actor(), tokens[4]);
      await phone.frame
        .locator('dialog.table-pause[open]')
        .waitFor({ state: 'hidden' });
      await phone.frame
        .locator('.mh-table[data-phase=plunder][data-acting=true]')
        .waitFor();
      for (const id of ['port', 'shipyard']) {
        await choice(phone, id).waitFor();
        assert.equal(await choice(phone, id).isEnabled(), true);
        assert.equal(await choice(admin, id).count(), 0);
        assert.equal(await choice(desk, id).count(), 0);
      }
      await snap(phone, 'resumed');
      assert.deepEqual(committed(), disputed);
      const light = await open('phone', tokens[4], { surface: 'flat' });
      const label = light.frame.locator(
        '.mh-view[data-render=plain] [data-spot=loot-ginseng].mh-now',
      );
      await label.waitFor();
      const card = await light.capture('resumed-light', (root) => {
        const plate = root.querySelector('.mh-now');
        const text = plate.querySelector('b');
        const luminance = (color) => {
          const rgb = color.match(/[\d.]+/g).map(Number);
          if (rgb.length !== 3) throw Error('Expected opaque sRGB label');
          const [r, g, b] = rgb
            .map((n) => n / 255)
            .map((x) =>
              x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
            );
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const fg = luminance(getComputedStyle(text).color);
        const bg = luminance(getComputedStyle(plate).backgroundColor);
        return {
          text: text.innerText,
          contrast: (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05),
        };
      });
      assert.match(card.text, /人参\s*每人\s*₱9/);
      assert(card.contrast >= 4.5, JSON.stringify(card));
      assert.equal(await choice(light, 'port').isEnabled(), true);
      assert.equal(await choice(light, 'shipyard').isEnabled(), true);
      assert.deepEqual(committed(), disputed);
      assert.deepEqual(await hear(), heard);
      await admin.frame
        .locator('.mh-table')
        .getByRole('button', { name: '设置', exact: true })
        .click();
      const menu = admin.frame.locator('dialog.table-menu[open]');
      const sound = menu.getByRole('switch', { name: '声音', exact: true });
      assert.equal(await sound.getAttribute('aria-checked'), 'true');
      await sound.click();
      assert.equal(await sound.getAttribute('aria-checked'), 'false');
      await menu
        .getByRole('button', { name: '关闭面板', exact: true })
        .last()
        .click();
      await menu.waitFor({ state: 'hidden' });
      await draft(phone, 'port');
      assert.deepEqual(g().result.shipyard, []);
      assert.equal(g().market.ginseng, 5);
      assert.equal(g().result.finance.players[owner].expenses.insurance, 0);
      await snap(admin, 'port');
      await save(admin, control(admin, 'next'));
      assert.equal(g().phase, 'auction');
      assert.equal(g().voyage, 2);
      assert.equal(await admin.frame.locator('.mh-ledger').count(), 0);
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
        pausedReload: true,
        next: true,
      };
    },
  );
});
