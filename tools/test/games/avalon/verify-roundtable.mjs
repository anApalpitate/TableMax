import { watchMotion } from '../../support/motion-check.mjs';
import assert from 'node:assert/strict';
import * as game from '../../../../games/avalon/index.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { checkTablePaint } from '../../support/table-scene.mjs';

const names = [
  '夏至',
  '云帆',
  '青禾',
  '安娜',
  '枫林',
  '云川',
  '子衿',
  '夜莺',
  '夏洛',
  '长桌上的铜盏',
];
const button = (client, name) =>
  client.frame.getByRole('button', { name, exact: typeof name === 'string' });
const tableRoot = (client) => client.frame.locator('main.avl');
const press = (client, target) =>
  client.device === 'phone' ? target.tap() : target.click();

function surface(root) {
  const doc = root.ownerDocument;
  const table = root.querySelector('main.avl');
  const seats = [...table.querySelectorAll('.avl-seat')];
  const visible = (node) => {
    const { x, y, width, height } = node.getBoundingClientRect();
    const center = doc.elementFromPoint(x + width / 2, y + height / 2);
    return width >= 44 && height >= 44 && node.contains(center);
  };
  return {
    phase: table.dataset.phase,
    painted: table.querySelector('.avl-hall canvas').dataset.painted,
    seats: seats.length,
    selected: seats.filter((seat) => seat.dataset.state === 'draft').length,
    unavailable: seats.filter(
      (seat) => seat.matches('button:enabled') && !visible(seat),
    ).length,
    overflow: doc.documentElement.scrollWidth - doc.defaultView.innerWidth,
    dialog: !!doc.querySelector('dialog.avl-book[open]'),
  };
}

await verifyTable('avalon', async (env) => {
  const checks = (env.report.checks = []);
  await withTable(
    env,
    {
      game: { ...game, variantId: 'configured' },
      scene: 'roundtable',
      seed: 5,
      names,
    },
    async ({ tokens, open, act, host, view, committed, submissions }) => {
      const table = () => host().gameView;
      const seatId = (token) => view(token).self.seatId;
      const bySeat = (id) => {
        const token = tokens.find((candidate) => seatId(candidate) === id);
        assert(token, 'Server announced a seat outside the fixture');
        return token;
      };
      const number = (id) => table().seatOrder.indexOf(id) + 1;
      const leader = bySeat(table().leader);
      const watcher = tokens.find((token) => token !== leader);
      const admin = await open('host');
      const phone = await open('phone', leader, { surface: 'flat' });
      const desk = await open('desktop', watcher);
      const clients = [phone, desk, admin];
      for (const c of [phone, admin]) {
        await c.page.emulateMedia({ reducedMotion: 'no-preference' });
        await c.frame.locator('.avl[data-still=false]').waitFor();
      }
      const watch = (c, selector, time) =>
        watchMotion(
          c,
          selector,
          [
            'avl-cross',
            'avl-mix',
            'avl-verdict',
            'avl-break-seal',
            'avl-unveil',
            'avl-count-in',
            'avl-seal',
          ],
          time,
          '.avl',
        );
      async function cover(client, panel) {
        const count = submissions(),
          rev = host().revision;
        await press(client, button(client, '遮住'));
        await panel.locator('.avl-covered').waitFor();
        assert.equal(
          await panel
            .locator('.avl-mission,.avl-secret,.avl-portrait,[data-card]')
            .count(),
          0,
        );
        await press(client, button(client, '继续查看'));
        await panel.locator('.avl-secret,.avl-mission').waitFor();
        assert.equal(host().revision, rev);
        assert.equal(submissions(), count);
      }
      const maskOnly = async (c, number) => {
        const layer = c.frame.locator('.avl-pack');
        assert.equal(await layer.locator('.avl-back').count(), number);
        assert.equal(
          await layer
            .locator(
              '[data-seat], [data-card], [data-role], .avl-seal, img, button, [data-vote]',
            )
            .count(),
          0,
        );
        assert.equal(await c.frame.locator('.avl-unmasked').count(), 0);
        const equalBacks = await layer
          .locator('.avl-back')
          .evaluateAll((cards) =>
            cards.every(
              (x) =>
                x.innerHTML === cards[0].innerHTML && !x.textContent.trim(),
            ),
          );
        assert(equalBacks);
      };
      const sync = async () => {
        await Promise.all(clients.map((client) => client.sync()));
        for (const client of clients)
          await tableRoot(client).locator('.avl-seat').last().waitFor();
      };
      const privateAbsent = async () => {
        assert.equal(table().self, null);
        assert.equal(table().revealedRoles, null);
        for (const client of clients)
          assert.equal(
            await client.frame
              .locator('dialog.avl-book[open] .avl-secret')
              .count(),
            0,
          );
      };
      const snap = async (client, label) => {
        const m = await client.capture(label, surface);
        assert.equal(m.phase, table().phase);
        assert.equal(m.seats, names.length);
        assert.equal(m.painted, client.device === 'phone' ? 'false' : 'true');
        assert.equal(m.dialog, false);
        assert.ok(m.overflow <= 1);
        assert.equal(
          m.unavailable,
          0,
          'An enabled knight is clipped or obstructed',
        );
        return m;
      };
      const seatButton = (client, id) =>
        client.frame.locator('button.avl-seat[data-seat="' + number(id) + '"]');
      // Private button captions stay out of screenshot measurements and
      // action metadata. The same revision and submission checks still apply.
      const measuredSecret = async (client, target) => {
        const { revision, branch } = host();
        const count = submissions();
        try {
          await press(client, target);
          await admin.frame
            .locator('.room-root[data-room-revision="' + (revision + 1) + '"]')
            .waitFor();
          assert.equal(host().revision, revision + 1);
          assert.equal(host().branch, branch);
          assert.equal(submissions(), count + 1);
          await sync();
        } catch (error) {
          await client.page.close();
          throw error;
        }
      };

      await checkTablePaint(admin.frame, 'avalon', 'host');
      await checkTablePaint(phone.frame, 'avalon', 'phone', true);
      await checkTablePaint(desk.frame, 'avalon', 'desktop');
      await phone.page.setViewportSize({ width: 568, height: 320 });
      await sync();
      await privateAbsent();
      for (const client of clients) {
        assert.equal(
          await client.frame
            .locator('.avl-seat .avl-seen[data-ready=false]')
            .count(),
          names.length,
        );
        assert.equal(
          await client.frame.locator('.avl-seat .avl-name img').count(),
          names.length,
        );
      }
      await snap(phone, 'reveal');
      await snap(admin, 'reveal');

      try {
        const identity = phone.frame.getByRole('dialog', { name: '查看身份' });
        await press(phone, button(phone, '查看并确认身份'));
        await identity.waitFor();
        await cover(phone, identity);
        const clues = view(leader).gameView.self.knowledge;
        const permitted = [...clues.merlinCandidates, ...clues.evilSeats];
        assert.equal(
          await identity.locator('header .avl-person img').count(),
          1,
        );
        assert.equal(
          await identity.locator('.avl-secret .avl-person img').count(),
          permitted.length,
        );
        // Only a Boolean leaves the secret panel. Do not export its contents.
        assert(
          await identity
            .locator('.avl-secret .avl-person')
            .evaluateAll((chips) =>
              chips.every(
                (c) => c.textContent.trim() && c.querySelector('img'),
              ),
            ),
        );
        assert.ok(
          (await identity.locator('.avl-secret h2').textContent())?.trim(),
        );
        assert.equal(
          await admin.frame.locator('dialog.avl-book[open]').count(),
          0,
        );
        assert.equal(
          await desk.frame.locator('dialog.avl-book[open]').count(),
          0,
        );
        await identity.evaluate((dialog) =>
          dialog.ownerDocument.defaultView.dispatchEvent(new Event('blur')),
        );
        await identity.waitFor({ state: 'detached' });
        assert.equal(table().submittedSeats.length, 0);
        await press(phone, button(phone, '查看并确认身份'));
        await measuredSecret(
          phone,
          identity.getByRole('button', { name: '收起并确认身份' }),
        );
        assert.equal(table().submittedSeats.length, 1);
        assert.equal(
          await admin.frame.locator('.avl-seen[data-ready=true]').count(),
          1,
        );
      } catch (error) {
        if (!phone.page.isClosed()) await phone.page.close();
        throw error;
      }
      await button(desk, '圆桌纪事').click();
      const ledger = desk.frame.getByRole('dialog', { name: '圆桌纪事' });
      await ledger.getByRole('button', { name: '席位发言' }).click();
      for (const token of tokens)
        if (token !== leader) await act(token, { type: 'acknowledge' });
      await sync();
      assert.equal(table().phase, 'team');
      assert(await ledger.locator('.avl-seats-book').isVisible());
      await ledger.getByRole('button', { name: '关闭', exact: true }).click();
      assert.equal(await admin.frame.locator('button.avl-station').count(), 0);
      assert.equal(
        await admin.frame.locator('.avl-station[aria-label]').count(),
        5,
      );
      const route = admin.frame.locator('.avl-route');
      assert(
        await route.evaluate((el) => {
          const painted =
            el.previousElementSibling?.getAttribute('data-painted');
          return (
            painted === 'true' &&
            !getComputedStyle(el).backgroundImage.includes('url(')
          );
        }),
        'The route must not paint the flat backdrop over the five islands',
      );
      await privateAbsent();
      checks.push(
        'explicit identity reveal, blur dismissal and public isolation',
      );

      const saboteur = tokens.find(
        (token) => view(token).gameView.self.alignment === 'evil',
      );
      assert(saboteur, 'A ten-seat table must have an evil faction');
      const first = view(leader).actions.find(
        (action) =>
          action.type === 'propose-team' &&
          action.team.includes(seatId(leader)) &&
          action.team.includes(seatId(saboteur)),
      );
      assert(first, 'No legal team for the planned first mission');
      // Inspect playback on the public display, with the browser muted.
      await button(admin, '设置').first().click();
      await button(admin, '关闭面板').last().click();
      await admin.frame.evaluate(() => {
        window.councilSample = [];
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          const revision = Number(
            document.querySelector('.room-root').dataset.roomRevision,
          );
          const res = play.call(this);
          res.then(
            () =>
              window.councilSample.push({
                revision,
                length: Math.round(this.duration * 1000),
              }),
            () => {},
          );
          return res;
        };
      });
      async function cue(length) {
        const revision = host().revision;
        await admin.frame.waitForFunction(
          ({ revision, length }) =>
            window.councilSample.some(
              (s) => s.revision === revision && Math.abs(s.length - length) < 3,
            ),
          { revision, length },
          { timeout: 4000 },
        );
        (env.report.playedMs ??= []).push(length);
      }
      const preview = phone.checkpoint();
      const proposal = button(phone, /^确认提名/);
      assert.equal(
        await phone.frame.locator('.avl-choices .avl-commit').isDisabled(),
        true,
      );
      for (const id of first.team) await press(phone, seatButton(phone, id));
      assert.deepEqual(phone.checkpoint(), preview);
      assert.equal(
        await phone.frame.locator('.avl-choices .avl-seal img').count(),
        first.team.length,
      );
      assert.equal(
        await admin.frame.locator('.avl-banner b .avl-seal img').count(),
        1,
      );
      assert.equal((await snap(phone, 'draft')).selected, first.team.length);
      assert.equal((await snap(admin, 'waiting')).selected, 0);
      assert.equal(
        await desk.frame.locator('.avl-seat[data-state="draft"]').count(),
        0,
      );
      await phone.commit(proposal, { observer: admin });
      await sync();
      assert.equal(table().phase, 'discussion');
      await cue(790);
      for (const client of clients) {
        assert.equal(
          await client.frame.locator('.avl-banner .avl-company img').count(),
          first.team.length,
        );
        assert.equal(
          await client.frame.locator('.avl-banner b .avl-seal img').count(),
          1,
        );
      }
      await snap(admin, 'speaker');
      assert.deepEqual(table().team, first.team);
      assert.deepEqual(committed().team, first.team);
      checks.push(
        'light phone submits one legal nomination, drafts kept off other views',
      );

      async function discuss(real) {
        while (table().phase === 'discussion') {
          const token = bySeat(table().discussion.current);
          if (real && token === leader) {
            await phone.sync();
            await phone.commit(button(phone, '发言完成'), { observer: admin });
          } else await act(token, { type: 'finish-discussion' });
        }
        await sync();
        assert.equal(table().phase, 'vote');
      }

      async function vote(real) {
        const history = table().history.length;
        if (real) {
          await measuredSecret(phone, button(phone, '反对'));
          assert.equal(table().history.length, history);
          assert.equal(table().submittedSeats.length, 1);
          assert.ok(view(leader).gameView.self.vote === 'reject');
          assert.ok(view(watcher).gameView.self.vote === null);
          assert.equal(await admin.frame.locator('.avl-last').count(), 0);
          assert.equal(await desk.frame.locator('.avl-last').count(), 0);
          await privateAbsent();
          await snap(admin, 'sealed-vote');
          assert.equal(
            await admin.frame
              .locator('.avl-pack,.avl-traveller,.avl-unmasked')
              .count(),
            0,
          );
        }
        for (const token of tokens) {
          if (token === tokens.at(-1)) await sync();
          if (real && token === watcher)
            await measuredSecret(desk, button(desk, '赞成'));
          else if (!real || token !== leader)
            await act(token, { type: 'vote-team', vote: 'approve' });
        }
        await sync();
        assert.equal(table().phase, 'quest');
        assert.equal(table().history.length, history + 1);
        assert.equal(
          Object.keys(table().history.at(-1).votes).length,
          names.length,
        );
        assert.equal(table().history.at(-1).approved, true);
        if (real)
          assert.ok(table().history.at(-1).votes[seatId(leader)] === 'reject');
      }

      await discuss(true);
      const depart = await watch(admin, '.avl-traveller', 952);
      const stamps = await watch(phone, '.avl-last', 183);
      await vote(true);
      await Promise.all([
        depart(env, 'expedition', host().revision, async ({ animated }) => {
          assert.equal(
            animated.filter((name) => name === 'avl-cross').length,
            first.team.length,
          );
          assert.equal(
            animated.filter((name) => name === 'avl-break-seal').length,
            names.length,
          );
          assert.equal(
            await admin.frame.locator('.avl-traveller .avl-seal img').count(),
            first.team.length,
          );
        }),
        stamps(env, 'votes', host().revision, async () => {
          assert.equal(
            await phone.frame.locator('.avl-last[data-yes=false]').count(),
            1,
          );
        }),
      ]);
      assert.equal(await desk.frame.locator('.avl-ceremony').count(), 0);
      await cue(1680);
      checks.push('touch and mouse ballots, revealed only after all ten votes');
      const missionClient =
        saboteur === leader
          ? phone
          : await open('phone', saboteur, { surface: 'flat' });
      if (missionClient !== phone) clients.push(missionClient);
      const missionDialog = missionClient.frame.getByRole('dialog', {
        name: '密封任务牌',
      });
      try {
        await press(missionClient, button(missionClient, '查看任务牌'));
        await missionDialog.waitFor();
        await cover(missionClient, missionDialog);
        assert.equal(
          await admin.frame.locator('dialog.avl-book[open]').count(),
          0,
        );
        await measuredSecret(
          missionClient,
          missionDialog.getByRole('button', { name: '密交失败', exact: true }),
        );
      } catch (error) {
        if (!missionClient.page.isClosed()) await missionClient.page.close();
        throw error;
      }
      assert.equal(table().quests.length, 0);
      assert.equal(table().submittedSeats.length, 1);
      assert.equal(Object.hasOwn(table(), 'questCards'), false);
      assert.ok(view(saboteur).gameView.self.questCard === 'fail');
      const uninvolved = tokens.find(
        (token) => !first.team.includes(seatId(token)),
      );
      assert(uninvolved);
      assert.ok(view(uninvolved).gameView.self.questCard === null);
      assert.equal(
        await admin.frame.locator('.avl-pack,.avl-unmasked').count(),
        0,
      );
      const shuffle = await watch(admin, '.avl-back', 354);
      const handover = await watch(phone, '.avl-crown-fly', 346);
      for (const id of first.team)
        if (id !== seatId(saboteur)) {
          await sync();
          await act(bySeat(id), { type: 'quest-card', card: 'success' });
        }
      await sync();
      await Promise.all([
        shuffle(env, 'mix', host().revision, async () => {
          await maskOnly(admin, first.team.length);
          assert.equal(
            await admin.frame.locator('.avl-station[data-done]').count(),
            0,
          );
          assert.equal(
            await admin.frame
              .locator('.avl-outcome')
              .evaluate((el) => getComputedStyle(el).opacity),
            '0',
          );
        }),
        handover(env, 'handover', host().revision, async () => {
          await maskOnly(phone, first.team.length);
          const clear = await phone.frame.evaluate(
            () =>
              document.querySelector('.avl-crown-fly').getBoundingClientRect()
                .top >=
              document.querySelector('.avl-banner').getBoundingClientRect()
                .bottom,
          );
          assert(clear, 'Crown crossed behind the compact heading');
        }),
      ]);
      await cue(1270);
      assert.equal(table().quests.at(-1).failCount, 1);
      assert.equal(table().quests.at(-1).succeeded, false);
      assert.equal(Object.hasOwn(table().quests.at(-1), 'cards'), false);
      assert.equal(Object.hasOwn(table(), 'questCards'), false);
      await privateAbsent();
      await snap(admin, 'mission-result');
      checks.push(
        'mission action via private dialog, only aggregate result published',
      );

      for (let i = 0; i < 3; i++) {
        assert.equal(table().phase, 'team');
        const token = bySeat(table().leader);
        const nomination = view(token).actions.find(
          (action) => action.type === 'propose-team',
        );
        assert(nomination);
        await act(token, nomination);
        if (i === 0) {
          await sync();
          assert.equal(
            await admin.frame.locator('.avl-seat[data-speaking]').count(),
            1,
          );
          await button(phone, '圆桌纪事').tap();
          const diff = phone.frame.locator('.avl-difference');
          await diff.waitFor();
          assert.ok((await diff.innerText()).includes('上次公开表决'));
          await diff.scrollIntoViewIfNeeded();
          await phone.capture('compare-teams', () => ({ width: innerWidth }));
          await button(phone, '关闭').tap();
        }
        await discuss(false);
        await vote(false);
        const success =
          i === 0 ? await watch(admin, '.avl-outcome', 1030) : null;
        const compact =
          i === 0 ? await watch(phone, '.avl-outcome', 1030) : null;
        for (const id of nomination.team) {
          if (id === nomination.team.at(-1)) await sync();
          await act(bySeat(id), { type: 'quest-card', card: 'success' });
        }
        await sync();
        if (success && compact)
          await Promise.all([
            success(env, 'success', host().revision, async () =>
              assert.equal(
                await admin.frame
                  .locator('.avl-outcome')
                  .getAttribute('data-won'),
                'true',
              ),
            ),
            compact(env, 'success', host().revision, async () =>
              maskOnly(phone, nomination.team.length),
            ),
          ]);
        await cue(1200);
      }
      await sync();
      assert.equal(table().successCount, 3);
      assert.equal(table().phase, 'assassinate');
      await privateAbsent();
      const assassin = bySeat(table().assassin);
      const player =
        assassin === leader
          ? phone
          : assassin === saboteur
            ? missionClient
            : await open('phone', assassin, { surface: 'flat' });
      if (!clients.includes(player)) clients.push(player);
      await sync();
      assert.equal(await admin.frame.locator('button.avl-seat').count(), 0);
      const merlin = tokens.find(
        (token) => view(token).gameView.self.role === 'merlin',
      );
      assert(merlin, 'No Merlin in configured ten-seat match');
      const target = seatId(merlin);
      assert.ok(
        view(assassin).actions.some(
          (action) => action.type === 'assassinate' && action.target === target,
        ),
      );
      const before = player.checkpoint();
      await press(player, seatButton(player, target));
      assert.deepEqual(player.checkpoint(), before);
      assert.equal(
        await admin.frame.locator('.avl-seat[data-state="draft"]').count(),
        0,
      );
      assert.equal(table().assassinationTarget, null);
      assert.equal(table().revealedRoles, null);
      assert.equal(
        await player.frame.locator('.avl-choices .avl-seal img').count(),
        1,
      );
      assert.equal(await admin.frame.locator('.avl-unmasked').count(), 0);
      const release = await watch(admin, '.avl-unmasked', 356);
      await player.commit(button(player, /^确认刺杀/), { observer: admin });
      await release(env, 'unveil', host().revision, ({ animated }) => {
        assert.equal(
          animated.filter((n) => n === 'avl-unveil').length,
          names.length,
        );
      });
      await sync();
      assert.equal(table().phase, 'ended');
      assert.equal(table().assassinationTarget, target);
      assert.equal(table().winReason, 'merlin-assassinated');
      assert.equal(table().winner, 'evil');
      assert.equal(Object.keys(table().revealedRoles).length, names.length);
      assert.ok(committed().assassinationTarget === target);
      assert.deepEqual(
        view(leader).gameView.revealedRoles,
        table().revealedRoles,
      );
      await admin.frame
        .locator('.avl-ceremony')
        .waitFor({ state: 'detached', timeout: 2600 });
      for (const client of clients) {
        assert.equal(
          await client.frame
            .locator(
              '.avl-seat:not(:has(.avl-helm)) .avl-unmasked .avl-portrait',
            )
            .count(),
          names.length,
        );
      }
      checks.push(
        'privacy shade, ten public votes together, travelling party, anonymous shuffle and public finale',
      );
      await snap(admin, 'end');
      await snap(player, 'end');
      checks.push(
        'assassin target remains a private draft until single saved confirmation, terminal roles converge',
      );
    },
  );
});
