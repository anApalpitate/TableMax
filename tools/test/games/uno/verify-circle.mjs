// This suite exercises the retained light table and its own controls.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { join } from 'node:path';
import { captureBrowserScreenshot } from '../../support/screenshots.mjs';
import * as game from '../../../../games/uno/index.ts';
import {
  checkDraftRotation,
  verifyTable,
  withTable,
} from '../../support/source-table.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { withBlockedSave } from '../../support/blocked-save.mjs';

function layout(root) {
  const seats = [...root.querySelectorAll('.uno-seat')].map((el) =>
    el.getBoundingClientRect(),
  );
  const stacks = [
    ...root.querySelectorAll(
      '.uno-piles .uno-card, .uno-pile-label,.uno-active-color,.uno-table-pending',
    ),
  ].map((el) => el.getBoundingClientRect());
  const hits = (a, b) =>
    a.left < b.right &&
    a.top < b.bottom &&
    b.left < a.right &&
    b.top < a.bottom;
  const direction = root.querySelector('.uno-play-direction');
  const table = root.querySelector('.uno-table')?.getBoundingClientRect();
  const ring = direction?.getBoundingClientRect();
  const faces = [...root.querySelectorAll('.uno-hand-card')]
    .map((el) => el.getBoundingClientRect())
    .filter((b) => b.width);
  const orb = root.ownerDocument
    .querySelector('.interaction-orb')
    ?.getBoundingClientRect();
  const obscured = orb
    ? [...root.querySelectorAll('button,a')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            !el.closest('.interaction-layer') &&
            r.width &&
            r.height &&
            hits(orb, r)
          );
        })
        .map((el) => el.className)
    : [];
  return {
    obscured,
    overlap: seats.some(
      (seat, i) =>
        seats.slice(i + 1).some((b) => hits(seat, b)) ||
        stacks.some((b) => hits(seat, b)),
    ),
    exposed: faces.map(
      (b, i) => Math.min(b.right, faces[i + 1]?.left ?? b.right) - b.left,
    ),
    ringBox: ring?.toJSON(),
    tableBox: table?.toJSON(),
    ringInside:
      table &&
      ring &&
      ring.top >= table.top - 0.5 &&
      ring.bottom <= table.bottom + 0.5,
    totalSeatArea: Math.round(
      seats.reduce((n, s) => n + s.width * s.height, 0),
    ),
    direction: direction?.getAttribute('aria-label'),
    seats: seats.length,
    hand: root.querySelectorAll('.uno-hand-card').length,
    evidence: root.querySelectorAll('.uno-challenge-result').length,
    overflow: document.documentElement.scrollWidth - innerWidth,
  };
}
await verifyTable('uno', async (env) => {
  const scene = 'circle';
  await withTable(
    { ...env, matrix: true },
    {
      surface: 'flat',
      scene,
      game,
      seed: 70,
      names: ['夏至', '凯文', '石榴', '晴天', '小叶', '阿暖'],
    },
    async ({
      open,
      host,
      view,
      act,
      send,
      committed,
      retryLast,
      submissions,
      tokens,
      hostToken,
    }) => {
      const table = () => host().gameView;
      const tokenFor = (id) => tokens.find((t) => view(t).self.seatId === id);
      const [challenger, wildSeat, twoSeat, reverseSeat] = tokens;
      assert.equal(tokenFor(table().turnSeat), reverseSeat);
      const admin = await open('host'),
        phone = await open('phone', reverseSeat),
        desk = await open('desktop', twoSeat);
      const clients = [admin, desk, phone];
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      const sync = () => Promise.all(clients.map((c) => c.sync()));
      const save = async (c, b) => {
        const rev = host().revision;
        await c.commit(b, { observer: admin });
        await sync();
        assert.equal(host().revision, rev + 1);
      };
      const snap = async (c, label) => {
        const m = await c.capture(label, layout);
        assert.equal(m.seats, 6);
        assert.equal(m.evidence, 0);
        assert.equal(m.overlap, false);
        if (c === phone) assert.deepEqual(m.obscured, [], label);
        assert(m.overflow <= 1);
        if (c === admin) assert.equal(m.hand, 0);
        if (c === desk)
          assert(
            m.ringInside,
            'Direction ring crosses the seat or status area',
          );
        assert(
          m.exposed.every((n) => n >= 44),
          JSON.stringify({ device: c.device, label, pitch: m.exposed }),
        );
        assert.equal(
          m.direction,
          table().direction === 1 ? '顺时针行牌' : '逆时针行牌',
        );
      };
      const card = (c, id) =>
        c.frame.locator('.uno-hand-card[data-card-id="' + id + '"]');
      const waitCue = async (cue) =>
        admin.frame
          .locator('[data-uno-cue="' + cue + '"]')
          .waitFor({ state: 'attached' });
      const inMotion = async (cue) => {
        await waitCue(cue);
        await admin.page.waitForFunction((key) => {
          const symbol = document.querySelector(
            '[data-uno-cue="' + key + '"] .uno-effect-symbol',
          );
          return symbol
            ?.getAnimations()
            .some((a) => a.playState === 'running' && a.currentTime >= 300);
        }, cue);
        const name = 'circle-host-action-' + cue + '.png';
        await captureBrowserScreenshot(admin.page, {
          path: join(env.output, name),
          animations: 'allow',
        });
        (env.report.motion ??= []).push({
          name,
          cue,
          revision: host().revision,
        });
      };
      await admin.frame.locator('.uno-table').waitFor();
      for (const c of clients) await snap(c, 'start');
      const start = submissions();
      const stripStart = phone.frame.locator('.uno-hand-scroll');
      const hand = stripStart.locator('[data-card-id]');
      const ids = () =>
        hand.evaluateAll((nodes) => nodes.map((n) => n.dataset.cardId));
      const initial = await ids();
      const input = await phone.page.context().newCDPSession(phone.page);
      const touch = (type, x, y) =>
        input.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: x === undefined ? [] : [{ x, y, id: 1 }],
        });
      // Seven cards can all fit in the wider landscape hand. Exercise the
      // swipe on a real short viewport where cards extend beyond the well.
      await phone.page.setViewportSize({ width: 660, height: 390 });
      await stripStart.scrollIntoViewIfNeeded();
      assert(
        await stripStart.evaluate((el) => el.scrollWidth > el.clientWidth),
        'The swipe probe needs a hand wider than its viewport',
      );
      const handle = await hand.nth(4).boundingBox();
      const x = handle.x + 18,
        y = handle.y + 48;
      await touch('touchStart', x, y);
      for (const delta of [18, 46, 80, 106])
        await touch('touchMove', x - delta, y);
      await touch('touchEnd');
      assert(await stripStart.evaluate((el) => el.scrollLeft > 0));
      assert.deepEqual(await ids(), initial);
      assert.equal(submissions(), start);
      await phone.page.setViewportSize({ width: 844, height: 390 });
      await phone.measureScreen(layout);
      await hand.first().press('Home');
      const first = await hand.first().boundingBox();
      await touch('touchStart', first.x + 16, first.y + 48);
      await phone.frame.locator('.uno-hand-card--dragging').waitFor();
      await touch('touchMove', first.x + 110, first.y + 48);
      await touch('touchCancel');
      await phone.frame
        .locator('.uno-hand-card--dragging')
        .waitFor({ state: 'detached' });
      assert.deepEqual(await ids(), initial);
      await touch('touchStart', first.x + 16, first.y + 48);
      await phone.frame.locator('.uno-hand-card--dragging').waitFor();
      await touch('touchMove', first.x + 90, first.y + 48);
      await phone.page.setViewportSize({ width: 660, height: 390 });
      await phone.frame
        .locator('.uno-hand-card--dragging')
        .waitFor({ state: 'detached' });
      await touch('touchEnd');
      await phone.page.setViewportSize({ width: 844, height: 390 });
      assert.deepEqual(await ids(), initial);
      assert.equal(submissions(), start);
      await hand.first().press('Alt+ArrowRight');
      assert.deepEqual(await ids(), [
        initial[1],
        initial[0],
        ...initial.slice(2),
      ]);
      await hand.nth(1).press('Alt+ArrowLeft');
      assert.deepEqual(await ids(), initial);
      await input.detach();
      assert.equal(submissions(), start);
      await phone.page.reload();
      await phone.frame.locator('.uno-hand-card').first().waitFor();
      assert.deepEqual(await ids(), initial);
      env.report.hand = {
        swipe: true,
        cancel: true,
        keyboard: true,
        resume: true,
        submissions: submissions() - start,
      };
      const samples = await Promise.all(clients.map(beginFrameSample));
      const hear = await beginPlaybackSample(admin);
      await save(phone, card(phone, 'blue-reverse-b'));
      await waitCue('reverse');
      const reverse = admin.frame.locator('[data-uno-cue="reverse"]');
      assert.equal(await reverse.getAttribute('data-uno-direction'), '-1');
      assert.equal(
        await reverse.locator('.uno-cue-caption').innerText(),
        '逆时针',
      );
      const symbols = await reverse
        .locator('.uno-cue-emblem')
        .evaluate((el) => getComputedStyle(el).scale);
      assert.match(symbols, /^-1/);
      const flight = reverse.locator('[data-flight=play]');
      const originalFlight = await flight.elementHandle();
      for (const [width, height] of [
        [1464, 824],
        [1280, 720],
      ]) {
        await admin.page.setViewportSize({ width, height });
        const path = await admin.page
          .waitForFunction(
            () => {
              const flight = document.querySelector(
                '.uno-saved-effect[data-uno-cue="reverse"] [data-flight="play"]',
              );
              const top = document
                .querySelector('.uno-discard-pile > .uno-card')
                ?.getBoundingClientRect();
              if (!flight || !top) return false;
              const trace = (window.sceneFlightTrace ??= []);
              trace.push([
                innerWidth,
                performance.now(),
                flight.hidden,
                getComputedStyle(flight).visibility,
                flight.style.getPropertyValue('--to-x'),
                flight.style.getPropertyValue('--to-y'),
                top.x + top.width / 2,
                top.y + top.height / 2,
              ]);
              if (
                flight.hidden ||
                getComputedStyle(flight).visibility !== 'visible'
              )
                return false;
              const value = (axis) =>
                parseFloat(flight.style.getPropertyValue('--to-' + axis));
              return (
                Math.hypot(
                  value('x') - top.x - top.width / 2,
                  value('y') - top.y - top.height / 2,
                ) < 1
              );
            },
            null,
            { timeout: 950 },
          )
          .finally(async () => {
            env.report.flightTrace = await admin.page.evaluate(
              () => window.sceneFlightTrace,
            );
          });
        await path.dispose();
        assert(await originalFlight.evaluate((node) => node.isConnected));
      }
      await originalFlight.dispose();
      env.report.reframed = 'reverse';
      await inMotion('reverse');
      assert.equal(
        await phone.frame
          .locator('.uno-drawing-card:visible,.uno-flying-card:visible')
          .count(),
        0,
      );
      assert.equal(table().direction, -1);
      assert.equal(tokenFor(table().turnSeat), twoSeat);
      await snap(admin, 'reverse');
      await snap(desk, 'turn');
      await save(desk, card(desk, 'blue-draw-two-b'));
      await waitCue('draw-two');
      assert.equal(table().drawPenalty.count, 2);
      assert.equal(tokenFor(table().turnSeat), wildSeat);
      const wild = await open('phone', wildSeat);
      clients.push(wild);
      const choose = card(wild, 'wild-draw-four-3');
      const green = wild.frame.locator('.uno-color-choice--green');
      const before = committed();
      await choose.tap();
      await snap(wild, 'choose');
      await checkDraftRotation(env, scene, wild, submissions, () =>
        wild.frame.locator('.uno-wild-selection').innerText(),
      );
      await wild.frame.getByRole('button', { name: '取消', exact: true }).tap();
      assert.deepEqual(committed(), before);
      await choose.tap();
      const audioAt = (await hear()).length;
      const rev = host().revision;
      await withBlockedSave(env, scene, async () => {
        await green.tap();
        await wild.frame.getByText(/操作未确认保存/).waitFor();
        assert.equal(host().revision, rev);
        assert.deepEqual(committed(), before);
        await snap(wild, 'rejected');
        const hits = await wild.frame.locator('.uno-color-choice').evaluateAll(
          (nodes) =>
            nodes.filter((node) => {
              const r = node.getBoundingClientRect();
              return (
                r.top >= 0 &&
                r.bottom <= innerHeight + 1 &&
                r.height >= 44 &&
                node.contains(
                  document.elementFromPoint(
                    r.left + r.width / 2,
                    r.top + r.height / 2,
                  ),
                )
              );
            }).length,
        );
        assert.equal(hits, 4);
        assert(await green.isVisible());
        assert.equal((await hear()).length, audioAt);
      });
      await save(wild, green);
      await retryLast(wildSeat, {
        type: 'play',
        cardId: 'wild-draw-four-3',
        color: 'green',
      });
      assert.equal(host().revision, rev + 1);
      assert.equal(table().drawPenalty.count, 6);
      await inMotion('draw-four');
      assert.equal(
        await admin.frame
          .locator('[data-uno-cue="draw-four"] .uno-cue-caption')
          .innerText(),
        '累计补 6 张',
      );
      assert.equal(table().activeColor, 'green');
      assert.equal(tokenFor(table().turnSeat), challenger);
      const reply = await open('desktop', challenger);
      clients.push(reply);
      await snap(admin, 'chain');
      await snap(reply, 'challenge');
      const pending = committed();
      try {
        await save(
          reply,
          reply.frame.getByRole('button', { name: '质疑 +4', exact: true }),
        );
        assert.equal(table().latest.drawCount, 6);
        assert.deepEqual(table().latest.targets, [view(wildSeat).self.seatId]);
        assert.equal(table().self, null);
        await reply.frame.locator('.uno-challenge-result').waitFor();
        for (const t of tokens)
          assert.equal(
            Boolean(view(t).gameView.self.challengeEvidence),
            t === challenger,
          );
        for (const c of clients.filter((c) => c !== reply))
          assert.equal(
            await c.frame.locator('.uno-challenge-result').count(),
            0,
          );
        await inMotion('challenge-success');
        await snap(admin, 'verdict');
        await reply.frame.getByRole('button', { name: '关闭质疑证据' }).click();
      } catch (error) {
        await reply.page.close();
        throw error;
      }
      const overview = wild.frame.getByRole('slider', { name: '浏览长手牌' });
      const strip = wild.frame.locator('.uno-hand-scroll');
      await overview.scrollIntoViewIfNeeded();
      const box = await overview.boundingBox();
      assert(box && box.height >= 44);
      const position = () => strip.evaluate((n) => n.scrollLeft);
      await overview.press('Home');
      const atStart = await position();
      const prior = host().revision;
      await overview.tap({ position: { x: box.width - 7, y: box.height / 2 } });
      await strip.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      const atEnd = await position();
      assert(atEnd > atStart + 44);
      assert.equal(host().revision, prior);
      assert.equal(await wild.frame.locator('.uno-wild-selection').count(), 0);
      env.report.overview = {
        cards: await strip.locator('.uno-hand-card').count(),
        atStart,
        atEnd,
        revisionUnchanged: true,
      };
      env.report.frames = await Promise.all(samples.map((f) => f()));
      const sounds = await hear();
      env.report.playback = { primary: sounds };
      assert.equal(sounds.length, 4);
      assert(sounds.every((s) => s.result === 'started'));
      assert.equal(new Set(sounds.map((s) => s.revision)).size, 4);
      await send(hostToken, {
        type: 'rollback',
        checkpointId: host().history.at(-1).id,
      });
      await sync();
      assert(
        isDeepStrictEqual(committed(), pending),
        'Must restore the exact pending six-card challenge',
      );
      assert.equal(await admin.frame.locator('.uno-saved-effect').count(), 0);
      await reply.page.reload();
      await reply.sync();
      assert.equal(
        await reply.frame.locator('.uno-challenge-result').count(),
        0,
      );
      assert.deepEqual(await hear(), sounds);
      assert(host().paused);
      await save(
        admin,
        admin.frame.getByRole('button', { name: '恢复', exact: true }),
      );
      assert(!host().paused);
      assert.deepEqual(await hear(), sounds);
      await admin.frame.getByRole('button', { name: /提示音已开启/ }).click();
      await save(
        reply,
        reply.frame.getByRole('button', { name: '接受摸 6 张' }),
      );
      assert.equal(table().latest.drawCount, 6);
      let moves = 0;
      while (!table().unoWindow && moves < 70) {
        const t = tokenFor(table().turnSeat);
        const choices = view(t).actions;
        const choice =
          choices.find((a) => a.type === 'play' && !a.uno) ?? choices[0];
        await act(t, choice);
        moves++;
      }
      await sync();
      assert(table().unoWindow);
      const offender = table().unoWindow.seatId;
      assert.equal(table().players[offender].handCount, 1);
      const caller = clients[tokenFor(offender) === reverseSeat ? 1 : 2];
      const catchButton = caller.frame.getByRole('button', {
        name: '质疑漏喊 UNO',
        exact: true,
      });
      await catchButton.waitFor();
      await snap(caller, 'catch-open');
      await save(caller, catchButton);
      await inMotion('catch-uno');
      assert.equal(table().latest.drawCount, 2);
      assert.equal(table().players[offender].handCount, 3);
      await snap(admin, 'caught');
      assert.deepEqual(await hear(), sounds);
      env.report.checks = {
        reverse: true,
        chain: 6,
        wildRetry: true,
        privateChallenge: true,
        rollback: true,
        reload: true,
        muted: true,
        moves,
        caught: true,
      };
    },
  );
});
