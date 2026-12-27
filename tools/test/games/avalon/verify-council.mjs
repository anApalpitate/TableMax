// This suite exercises the retained light table and its own controls.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { AVATAR_PRESETS } from '../../../../packages/protocol/src/avatars.ts';
import * as game from '../../../../games/avalon/index.ts';
import {
  checkDraftRotation,
  withTable,
  verifyTable,
} from '../../support/source-table.mjs';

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
  '拿铁',
];
function measure(root) {
  const doc = root.ownerDocument,
    view = doc.defaultView;
  const box = (el) => (el ? { ...el.getBoundingClientRect().toJSON() } : null);
  const q = (s) => root.querySelector(s);
  const seats = [...root.querySelectorAll('.av-seat')];
  const orb = doc.querySelector('.interaction-orb');
  const r = orb?.getBoundingClientRect();
  const covered = r
    ? [...doc.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2)]
        .filter(
          (el) => !el.closest('.interaction-layer') && el.matches('button,a'),
        )
        .map((el) => el.className)
    : [];
  return {
    width: view.innerWidth,
    height: view.innerHeight,
    overflow: doc.documentElement.scrollWidth - view.innerWidth,
    scroll: doc.documentElement.scrollHeight,
    stage: box(q('.av-council')),
    controls: box(q('.av-player-controls')),
    header: box(q('.av-toolbar')),
    orb: box(orb),
    covered,
    seats: seats.map((s) => ({
      w: s.clientWidth,
      x: s.scrollWidth,
      h: s.clientHeight,
      y: s.scrollHeight,
    })),
  };
}
await verifyTable('avalon', async (env) => {
  // Sockets, SQLite and the real app are active. No identity, private vote
  // or token is persisted to the public report.
  const checks = (env.report.checks = []);
  const snap = async (c, label) => {
    const m = await c.capture(label, measure);
    assert.ok(m.overflow <= 1, JSON.stringify(m));
    assert.deepEqual(m.covered, []);
    if (
      c.device === 'phone' &&
      ['draft', 'narrow-draft', 'speaking', 'vote', 'quest'].includes(label)
    ) {
      assert.equal(m.seats.length, 10);
      assert(
        m.stage.top >= 0 &&
          m.stage.bottom <= m.height + 1 &&
          m.controls.top >= 0 &&
          m.controls.bottom <= m.height + 1,
        JSON.stringify(m),
      );
      assert(
        m.seats.every((s) => s.h >= 42 && s.w >= 42),
        'All ten seat buttons retain 44px including borders',
      );
    }
    assert.ok(
      m.seats.every((s) => s.w + 1 >= s.x && s.h + 1 >= s.y),
      'Council seat content fits',
    );
    return m;
  };
  await withTable(
    { ...env, matrix: true },
    { surface: 'flat', game, scene: 'council', seed: 5, names },
    async ({
      tokens,
      open,
      act,
      host,
      view,
      committed,
      send,
      hostToken,
      submissions,
    }) => {
      const avatars = host().seats.map((seat) => seat.avatarId);
      assert.equal(avatars.length, 10);
      assert.equal(new Set(avatars).size, 10);
      assert.deepEqual(avatars.slice(0, 7), [
        'avatar-20',
        'avatar-21',
        'avatar-22',
        'avatar-23',
        'avatar-24',
        'avatar-25',
        'avatar-26',
      ]);
      for (const id of avatars)
        assert.ok(AVATAR_PRESETS.some((entry) => entry.id === id));
      checks.push(
        'ten distinct valid avatars retain the first seven historical choices',
      );
      const table = () => host().gameView;
      const bySeat = (id) => tokens.find((t) => view(t).self.seatId === id);
      const leader = bySeat(table().leader),
        first = tokens.find((t) => t !== leader);
      const admin = await open('host'),
        phone = await open('phone', leader),
        desk = await open('desktop', first);
      for (const c of [admin, phone, desk])
        await c.frame.locator('.av-council').waitFor();
      const safe = async () => {
        assert.equal(table().self, null);
        assert.equal(table().revealedRoles, null);
        for (const c of [admin, desk, phone]) {
          await c.sync();
          assert.equal(
            await c.frame.locator('.av-role-card,[data-av-secret]').count(),
            0,
          );
        }
      };
      const press = (c, button) => c.commit(button);
      await safe();
      const hr = await admin.frame.locator('.av-council').boundingBox();
      assert.ok(hr && hr.width > 500);
      assert.equal(await admin.frame.locator('.av-seat img').count(), 10);
      await snap(admin, 'reveal');
      await snap(phone, 'reveal');
      const role = phone.frame.locator('[data-av-action=identity]');
      try {
        await role.tap();
        const secret = phone.frame.locator('[data-av-secret]');
        await secret.waitFor();
        assert.equal(await secret.locator('[data-role]').count(), 1);
        await secret.evaluate((el) =>
          el.ownerDocument.defaultView.dispatchEvent(new Event('blur')),
        );
        await secret.waitFor({ state: 'detached' });
        await safe();
        await role.tap();
        await press(phone, phone.frame.locator('[data-av-action=acknowledge]'));
      } catch (error) {
        // withTable normally captures all clients on failure. Do not record a
        // failed identity panel, even in this generated room.
        await phone.page.close();
        throw error;
      }
      for (const t of tokens.filter((t) => t !== leader))
        await act(t, { type: 'acknowledge' });
      await safe();
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      const samples = await Promise.all(
        [admin, desk, phone].map(beginFrameSample),
      );
      checks.push(
        'private identity needs explicit reveal, removed on blur; no identity in host or other player',
      );
      const cmds = view(leader).actions.filter(
        (a) => a.type === 'propose-team',
      );
      const members = cmds.find((a) =>
        a.team.includes(view(leader).self.seatId),
      ).team;
      const seat = (id) => phone.frame.locator('[data-seat-id="' + id + '"]');
      const confirm = phone.frame.locator('[data-av-action=propose]'),
        clear = phone.frame.locator('[data-av-action=clear-team]');
      const previous = host().revision;
      await confirm.waitFor();
      assert.ok(await confirm.isDisabled());
      for (const id of members) await seat(id).tap();
      await snap(phone, 'draft');
      await checkDraftRotation(env, 'council', phone, submissions, () =>
        phone.frame
          .locator('.av-seat[aria-pressed=true]')
          .evaluateAll((nodes) => nodes.map((n) => n.dataset.seatId)),
      );
      assert.equal(
        await phone.frame.locator('[data-draft=true]').count(),
        members.length,
      );
      assert.equal(await desk.frame.locator('[data-draft=true]').count(), 0);
      assert.ok(await confirm.isEnabled());
      assert.equal(
        await phone.frame.locator('.av-seat:enabled').count(),
        members.length,
      );
      assert.equal(await admin.frame.locator('.av-seat--selected').count(), 0);
      await clear.tap();
      assert.equal(await phone.frame.locator('.av-seat--selected').count(), 0);
      assert.equal(host().revision, previous);
      for (const id of [...members].reverse()) await seat(id).tap();
      await phone.page.setViewportSize({ width: 568, height: 320 });
      await snap(phone, 'narrow-draft');
      await phone.page.setViewportSize({ width: 844, height: 390 });
      assert.equal(
        await phone.frame.locator('.av-seat[aria-pressed=true]').count(),
        members.length,
      );
      assert.equal(host().revision, previous);
      const db = new DatabaseSync(join(env.work, 'council', 'room.sqlite'));
      try {
        db.exec(
          "CREATE TRIGGER deny_proposal BEFORE UPDATE OF data ON saves BEGIN SELECT RAISE(ABORT,'fixture save rejection'); END",
        );
        await confirm.tap();
        await phone.frame.getByText(/操作未确认保存/).waitFor();
        assert.equal(host().revision, previous);
        assert.equal(committed().phase, 'team');
        assert.equal(
          await admin.frame.locator('[data-avalon-effect=team]').count(),
          0,
        );
        assert.equal(
          await admin.frame.locator('.av-seat--selected').count(),
          0,
        );
        for (const client of [admin, phone, desk])
          assert.equal(
            await client.frame.locator('.av-team-ribbons').count(),
            0,
          );
        await snap(phone, 'rejected');
        db.exec('DROP TRIGGER deny_proposal');
      } finally {
        db.close();
      }
      assert.equal(
        await phone.frame.locator('.av-seat[aria-pressed=true]').count(),
        members.length,
      );
      await press(phone, confirm);
      await safe();
      assert.deepEqual(table().team, members);
      assert.equal(table().phase, 'discussion');
      checks.push(
        'only legal team additions; private draft retained across widths, clearing and reselection require no save',
      );
      const speaker = await open('phone', bySeat(table().discussion.current));
      await speaker.frame
        .locator('[data-av-action=finish-discussion]')
        .waitFor();
      await snap(speaker, 'speaking');
      await snap(admin, 'speaking');
      await snap(desk, 'speaking');
      for (const client of [desk, admin]) {
        const ribbons = client.frame.locator('.av-team-ribbons [data-ribbon]');
        assert.deepEqual(
          (
            await ribbons.evaluateAll((rows) =>
              rows.map((n) => n.dataset.ribbon),
            )
          ).sort(),
          [...table().team].sort(),
        );
        await ribbons.evaluateAll((nodes) => {
          for (const n of nodes) {
            const p = n.querySelector('path');
            if (
              p.getTotalLength() < 1 ||
              getComputedStyle(n).display === 'none'
            )
              throw Error('Missing confirmed team ribbon');
          }
        });
      }
      assert.equal(
        await admin.frame
          .locator('.av-public-footer button')
          .evaluate((el) => el.getBoundingClientRect().height >= 44),
        true,
      );
      await press(
        speaker,
        speaker.frame.locator('[data-av-action=finish-discussion]'),
      );
      for (let i = 1; i < names.length; i++) {
        assert.equal(table().phase, 'discussion');
        await act(bySeat(table().discussion.current), {
          type: 'finish-discussion',
        });
      }
      assert.equal(table().phase, 'vote');
      await safe();
      await snap(phone, 'vote');
      const hear = await beginPlaybackSample(admin);
      const silent = await beginPlaybackSample(phone);
      await phone.frame.getByRole('button', { name: '点击启用提示音' }).tap();
      await phone.frame
        .getByRole('button', { name: '提示音已开启，点击静音' })
        .tap();
      await phone.frame
        .getByRole('button', { name: '提示音已静音，点击开启' })
        .waitFor();
      await press(phone, phone.frame.locator('[data-av-action=vote-approve]'));
      await safe();
      assert.equal(table().submittedSeats.length, 1);
      assert.equal(table().history.length, 0);
      assert.equal(
        await admin.frame.locator('.av-seal-row [data-filled=true]').count(),
        1,
      );
      assert.equal(
        await admin.frame
          .locator(
            '[data-avalon-effect=approved],[data-avalon-effect=rejected]',
          )
          .count(),
        0,
      );
      for (const c of [admin, desk])
        assert.equal(
          await c.frame.locator('.av-ballot-badge,.av-vote-inline').count(),
          0,
        );
      await snap(admin, 'sealed');
      await admin.page.waitForFunction(() =>
        window.tablePlayback.some((e) => e.result === 'started'),
      );
      const sealed = await hear();
      assert.deepEqual(sealed, [
        {
          revision: host().revision,
          muted: false,
          volume: 0.34,
          result: 'started',
        },
      ]);
      for (const t of tokens.filter((t) => t !== leader))
        await act(t, {
          type: 'vote-team',
          vote: t === first ? 'reject' : 'approve',
        });
      await safe();
      assert.equal(table().phase, 'quest');
      assert.equal(table().history.length, 1);
      assert.equal(Object.keys(table().history[0].votes).length, 10);
      assert.equal(table().history[0].votes[view(first).self.seatId], 'reject');
      const announced = admin.frame.locator('[data-avalon-effect=approved]');
      await announced.waitFor();
      assert.match(await announced.textContent(), /赞成\s*9\s*反对\s*1/);
      assert.equal(await announced.getAttribute('data-reduced'), 'false');
      const still = phone.frame.locator('[data-avalon-effect=approved]');
      assert.equal(await still.getAttribute('data-reduced'), 'true');
      checks.push(
        'Delayed until all ballots: same 9:1 public verdict with motion and reduced motion',
      );
      checks.push(
        'one sealed vote private until complete; all ten public ballots after last vote',
      );
      await snap(phone, 'quest');
      await snap(admin, 'quest');
      const verdict = (await hear()).filter(
        (s) => s.revision === host().revision,
      );
      assert.deepEqual(verdict, [
        {
          revision: host().revision,
          muted: false,
          volume: 0.56,
          result: 'started',
        },
      ]);
      await press(phone, phone.frame.locator('[data-av-action=quest-success]'));
      await safe();
      assert.equal(table().quests.length, 0);
      assert.equal(table().submittedSeats.length, 1);
      assert.equal(view(first).gameView.self.questCard, null);
      await admin.page.waitForFunction(
        (rev) =>
          window.tablePlayback.some(
            (e) => e.revision === rev && e.result === 'started',
          ),
        host().revision,
      );
      const cp = host().history.at(-1).id;
      for (const id of members.filter((id) => bySeat(id) !== leader))
        await act(bySeat(id), { type: 'quest-card', card: 'success' });
      await safe();
      assert.equal(table().quests[0].failCount, 0);
      assert.equal(committed().phase, 'team');
      env.report.frames = await Promise.all(samples.map((stop) => stop()));
      const resolved = admin.frame.locator(
        '[data-avalon-effect=quest-success]',
      );
      await resolved.waitFor();
      assert.match(await resolved.textContent(), /失败牌\s*0\s*\/\s*3/);
      await snap(admin, 'verdict');
      const events = await hear();
      env.report.playback = { events, muted: await silent() };
      assert.deepEqual(env.report.playback.muted, []);
      assert.ok(events.every((e) => e.result === 'started'));
      assert.equal(new Set(events.map((s) => s.revision)).size, events.length);
      assert.deepEqual(events.at(-1), {
        revision: host().revision,
        muted: false,
        volume: 0.56,
        result: 'started',
      });
      const review = phone.frame.locator('.av-quest-review');
      await review.tap();
      await phone.frame.locator('.av-review').waitFor();
      assert.equal(
        await phone.frame.locator('.av-review .av-public-ballot').count(),
        10,
      );
      assert.match(
        await phone.frame.locator('.av-review').innerText(),
        /匿名失败牌 0/,
      );
      assert.equal(
        await phone.frame
          .locator('.av-review .av-role-card,.av-review [data-role]')
          .count(),
        0,
      );
      await snap(phone, 'review');
      await phone.frame
        .locator('.av-review')
        .getByRole('button', { name: '关闭面板' })
        .tap();
      assert.ok(
        await review.evaluate((el) => el === el.ownerDocument.activeElement),
      );
      await review.tap();
      await phone.frame.locator('.av-review').waitFor();
      const branch = host().branch;
      await send(hostToken, { type: 'rollback', checkpointId: cp });
      await safe();
      assert.notEqual(host().branch, branch);
      assert.equal(committed().phase, 'quest');
      assert.equal(await phone.frame.locator('.av-review').count(), 0);
      await phone.page.reload();
      await phone.frame.locator('.av-council').waitFor();
      assert.equal(
        await phone.frame.locator('[data-avalon-effect]').count(),
        0,
      );
      await safe();
      assert.equal(await phone.frame.locator('.av-review').count(), 0);
      assert.equal(table().quests.length, 0);
      checks.push(
        'public quest review only reveals anonymous totals and team ballots, focus restored and stale review removed on rollback',
      );
      assert.deepEqual(await hear(), events);

      // Replay the real branch after rollback. Targets come only from the
      // acting seat, and the public table has no access to their selection.
      if (host().paused) await send(hostToken, { type: 'resume' });
      const completeQuest = async () => {
        const participants = table().team.filter(
          (id) => !table().submittedSeats.includes(id),
        );
        await Promise.all(
          participants.map((id) =>
            act(bySeat(id), { type: 'quest-card', card: 'success' }),
          ),
        );
      };
      await completeQuest();
      for (let n = 1; n < 3; n++) {
        assert.equal(table().phase, 'team');
        const proposer = bySeat(table().leader);
        await act(
          proposer,
          view(proposer).actions.find((a) => a.type === 'propose-team'),
        );
        for (let i = 0; i < names.length; i++) {
          assert.equal(table().phase, 'discussion');
          await act(bySeat(table().discussion.current), {
            type: 'finish-discussion',
          });
        }
        assert.equal(table().phase, 'vote');
        await Promise.all(
          tokens.map((t) => act(t, { type: 'vote-team', vote: 'approve' })),
        );
        assert.equal(table().phase, 'quest');
        await completeQuest();
      }
      assert.equal(table().phase, 'assassinate');
      assert.equal(table().revealedRoles, null);
      const killer = bySeat(table().assassin);
      const actor = killer === leader ? phone : await open('phone', killer);
      const target = view(killer).actions.find(
        (a) => a.type === 'assassinate',
      ).target;
      const decision = actor.frame.locator('[data-av-action=assassinate]');
      await decision.waitFor();
      assert(await decision.isDisabled());
      await actor.page.reload();
      await decision.waitFor();
      assert.equal(
        await actor.frame
          .locator('[data-av-secret],.av-revealed-roles')
          .count(),
        0,
      );
      const start = submissions();
      await actor.frame
        .locator('.av-seat[data-seat-id="' + target + '"]')
        .tap();
      assert(await decision.isEnabled());
      const name = host().seats.find((s) => s.id === target).name;
      assert((await decision.innerText()).includes(name));
      await admin.sync();
      assert.equal(
        await admin.frame
          .locator('[data-target=true],.av-revealed-roles,[data-av-secret]')
          .count(),
        0,
      );
      assert.equal(table().assassinationTarget, null);
      assert.equal(submissions(), start);
      await snap(admin, 'last-decision');
      await press(actor, decision);
      await admin.frame.locator('.av-assassination-result').waitFor();
      assert.equal(table().phase, 'ended');
      assert.equal(table().assassinationTarget, target);
      assert.equal(submissions(), start + 1);
      assert.equal(
        await admin.frame.locator('.av-revealed-roles article').count(),
        names.length,
      );
      assert.equal(
        await admin.frame
          .locator('.av-assassination-result strong')
          .innerText(),
        name,
      );
      await snap(admin, 'ending');
      checks.push(
        'two concurrent voting rounds after recovery, private nomination of a legal assassination target and final public reveal after one confirmation',
      );
    },
  );
});
