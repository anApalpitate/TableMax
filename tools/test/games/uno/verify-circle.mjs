// Six human fixtures on the current public track, spatial and light player tables.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { Lens } from '../../../../packages/web-host/src/miniature/space.ts';
import * as game from '../../../../games/uno/index.ts';
import {
  checkDraftRotation,
  verifyTable,
  withTable,
} from '../../support/source-table.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { watchMotion, motionShot } from '../../support/motion-check.mjs';
import { withBlockedSave } from '../../support/blocked-save.mjs';

// Sample the public render only. The local visual clock is stepped during a
// saved effect so even a slow WebGL backend renders the same points on its
// path. The service clock, action windows and player clocks run normally.
async function observeMotion(admin) {
  await admin.frame.evaluate(() => {
    const now = performance.now.bind(performance);
    const native = WebGL2RenderingContext.prototype.bufferSubData;
    const probe = (window.motion = {
      at: null,
      elapsed: 0,
      poses: [],
      arm() {
        this.at = now();
        this.elapsed = 0;
        this.poses = [];
      },
      release() {
        this.at = null;
        this.poses = [];
      },
    });
    performance.now = () =>
      probe.at === null ? now() : probe.at + probe.elapsed;
    WebGL2RenderingContext.prototype.bufferSubData = function (...args) {
      // The shared renderer reuses allocation. Only uploaded instances
      // within the live slice are poses, not capacity left from a prior frame.
      const [target, offset, items, start = 0, count = items?.length - start] =
        args;
      if (
        probe.at !== null &&
        this.canvas.classList.contains('u8-lacquer') &&
        target === this.ARRAY_BUFFER &&
        offset === 0 &&
        items instanceof Float32Array &&
        count > 0 &&
        count % 13 === 0 &&
        start + count <= items.length
      ) {
        for (let i = start; i < start + count; i += 13) {
          // Miniature uploads a pose as three axes, an origin, then emphasis.
          const y = items[i + 10];
          if (y === 155 || (y >= 135 && y <= 140)) {
            probe.poses.push([items[i + 9], y, items[i + 11]]);
            if (probe.poses.length > 100) probe.poses.shift();
          }
        }
      }
      return native.apply(this, args);
    };
  });
  const at = async (ms, width = 0) => {
    const shot = await admin.frame.evaluate(
      async ([ms, width]) => {
        const el = document.querySelector('.u8-table');
        const top = el.querySelectorAll(':scope > .u8-object')[1];
        const p = window.motion;
        for (let i = 0; i < 60; i++) {
          if (!width || el.clientWidth === width) break;
          await new Promise((done) => requestAnimationFrame(done));
        }
        if (!width || p.elapsed !== ms) p.poses = [];
        p.elapsed = ms;
        for (let i = 0; i < 3; i++)
          await new Promise((done) => requestAnimationFrame(done));
        const rect = top.getBoundingClientRect(),
          r = el.getBoundingClientRect();
        return {
          w: el.clientWidth,
          h: el.clientHeight,
          poses: p.poses,
          destination: [
            ((rect.x + rect.width / 2 - r.x) * el.clientWidth) / r.width,
            ((rect.y + rect.height / 2 - r.y) * el.clientHeight) / r.height,
          ],
        };
      },
      [ms, width],
    );
    if (width) assert.equal(shot.w, width);
    return shot;
  };
  return {
    arm: () => admin.frame.evaluate(() => window.motion.arm()),
    release: () => admin.frame.evaluate(() => window.motion.release()),
    reframeStatic: () => at(300),
    async flight(ms, copies) {
      const shot = await at(ms);
      const levels = new Set(shot.poses.map((p) => p[1]));
      for (let n = 0; n < copies; n++)
        assert(
          levels.has(135 + n),
          'Missing public draw ' + (n + 1) + ' at ' + ms + 'ms',
        );
      const play = shot.poses.findLast((p) => p[1] === 155);
      if (!copies) assert(play, 'No public card in flight');
      return shot;
    },
    async reframe(width, height) {
      await admin.frame.evaluate(() => {
        window.motion.poses = [];
      });
      await admin.page.setViewportSize({ width, height });
      const shot = await at(401, width);
      const pose = shot.poses.findLast((p) => p[1] === 155);
      assert(pose, 'No saved card after resize');
      const [x, y] = new Lens(shot.w, shot.h, 0.99).screen(pose);
      const distance = Math.hypot(
        x - shot.destination[0],
        y - shot.destination[1],
      );
      assert(
        distance < 1,
        JSON.stringify({
          width,
          height,
          x,
          y,
          expected: shot.destination,
          distance,
        }),
      );
      return { width, height, distance };
    },
  };
}
function layout(root) {
  const seats = [...root.querySelectorAll('.u8-marker, .u8-rival')].map((el) =>
    el.getBoundingClientRect(),
  );
  const stacks = [
    ...root.querySelectorAll('.u8-object,.u8-active,.u8-levy,.u8-signal'),
  ].map((el) => el.getBoundingClientRect());
  const hits = (a, b) =>
    a.left < b.right &&
    a.top < b.bottom &&
    b.left < a.right &&
    b.top < a.bottom;
  const direction = root.querySelector('.u8-flow');
  const table = root.querySelector('.u8-hood')?.getBoundingClientRect();
  const ring = direction?.getBoundingClientRect();
  const faces = [...root.querySelectorAll('.u8-held')]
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
    seats:
      seats.length +
      (root.querySelector('.u8-table[data-role=player]') ? 1 : 0),
    hand: root.querySelectorAll('.u8-held').length,
    evidence: root.querySelectorAll('.u8-proof-cards').length,
    overflow: document.documentElement.scrollWidth - innerWidth,
  };
}

// Check the running clocks before sampling both ends of the visible pulse.
// Only local CSS animation times change. The real room and game run as usual.
async function guidance(env, client, revision, mode, direction = 1) {
  const table = client.frame.locator('.u8-table[data-guide=true]');
  await table.waitFor();
  const host = client.device === 'host';
  const art = await table.getAttribute('data-art');
  const lane = table.locator('.u8-racers');
  assert.equal(await lane.getAttribute('data-way'), String(direction));
  assert.equal(
    await lane.locator('.u8-paper-car:visible').count(),
    art === 'painted' ? 0 : 6,
  );
  assert.equal(
    await lane.locator('.u8-paper-car[data-active=true]').count(),
    1,
  );
  if (host) {
    assert.equal(
      await table
        .locator('.u8-held, [data-only=true], [data-u=draw], [data-u=accept]')
        .count(),
      0,
    );
    assert.equal(
      await table.locator('.u8-marker[data-active=true]').count(),
      1,
    );
  } else {
    assert.equal(await table.locator('.u8-rival + .u8-rival').count(), 4);
    const legal = table.locator('.u8-held[data-legal=true]');
    if (mode === 'play') assert.ok(await legal.count());
    else assert.equal(await legal.count(), 0);
    assert.equal(
      await table.locator('[data-only=true]').count(),
      mode === 'play' ? 0 : 1,
    );
  }
  const metrics = await table.evaluate(
    async (root, { mode, direction }) => {
      const lights = [...root.querySelectorAll('.u8-beacon')];
      const playing = mode === 'play';
      const target = playing
        ? root.querySelector('.u8-held[data-legal=true]')
        : root.querySelector('[data-only=true]');
      const pseudo = mode === 'accept' ? null : '::before';
      const names = ['u8-direction', 'u8-ready', 'u8-edge', 'u8-draw-guide'];
      const animations = root
        .getAnimations({ subtree: true })
        .filter((a) => names.includes(a.animationName));
      await Promise.all(animations.map((a) => a.ready));
      const start = animations.map((a) => a.currentTime);
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
      const running = animations.every(
        (a, i) =>
          a.playState === 'running' &&
          a.currentTime > start[i] &&
          a.effect.getTiming().iterations === Infinity,
      );
      const sweep = lights.map((light) =>
        parseFloat(getComputedStyle(light).animationDelay),
      );
      const ordered = sweep.every(
        (delay, i) => !i || direction * (delay - sweep[i - 1]) > 0,
      );
      const valid = [...root.querySelectorAll('.u8-held')].every(
        (el) =>
          (getComputedStyle(el, '::before').animationName === 'u8-edge') ===
          (el.dataset.legal === 'true'),
      );
      const badges = [...root.querySelectorAll('.u8-marker')].map((el) =>
        el.getBoundingClientRect(),
      );
      const visible = lights.every((light) => {
        const b = light.getBoundingClientRect();
        return (
          b.width > 0 &&
          b.height > 0 &&
          b.left >= 0 &&
          b.right <= innerWidth &&
          b.top >= 0 &&
          b.bottom <= innerHeight &&
          badges.every(
            (rect) =>
              b.left >= rect.right ||
              b.right <= rect.left ||
              b.bottom <= rect.top ||
              b.top >= rect.bottom,
          )
        );
      });
      for (const a of animations) a.pause();
      await Promise.all(animations.map((a) => a.ready));
      function sample(peak) {
        for (const a of animations) {
          const t = a.effect.getTiming();
          a.currentTime =
            t.duration *
            (peak ? (a.animationName === 'u8-direction' ? 0.18 : 0.5) : 0);
        }
        const light = getComputedStyle(lights[0]);
        return {
          stroke: light.stroke,
          width: parseFloat(light.strokeWidth),
          opacity: target
            ? parseFloat(getComputedStyle(target, pseudo).opacity)
            : null,
        };
      }
      return {
        running,
        ordered,
        valid,
        visible,
        lights: lights.length,
        base: sample(false),
        peak: sample(true),
      };
    },
    { mode, direction },
  );
  try {
    assert.ok(
      metrics.running && metrics.ordered && metrics.valid && metrics.visible,
      JSON.stringify(metrics),
    );
    assert.equal(metrics.lights, host ? 12 : 6);
    assert.notEqual(metrics.base.stroke, metrics.peak.stroke);
    assert.ok(metrics.base.width < metrics.peak.width);
    if (!host)
      assert.ok(
        metrics.peak.opacity - metrics.base.opacity > 0.25,
        JSON.stringify(metrics),
      );
    await motionShot(
      env,
      client,
      mode + '-' + art + (direction === -1 ? '-reverse' : ''),
      revision,
      metrics,
    );
  } finally {
    await table.evaluate((root) => {
      for (const a of root.getAnimations({ subtree: true }))
        if (
          a.playState === 'paused' &&
          ['u8-direction', 'u8-ready', 'u8-edge', 'u8-draw-guide'].includes(
            a.animationName,
          )
        )
          a.play();
    });
  }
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
      const admin = await open('host', hostToken, { surface: 'spatial' }),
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
          table().direction === 1 ? '顺时针' : '逆时针',
        );
      };
      const card = (c, id) =>
        c.frame.locator('.u8-held[data-card-id="' + id + '"]');
      const hand = phone.frame.locator('.u8-held');
      const order = (c) =>
        c.frame
          .locator('.u8-held')
          .evaluateAll((els) => els.map((el) => el.dataset.cardId));
      const move = async (c, run) => {
        const input = await c.page.context().newCDPSession(c.page);
        const touch = (type, x, y) =>
          input.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: x === undefined ? [] : [{ x, y, id: 1 }],
          });
        try {
          await run(touch);
        } finally {
          await input.detach();
        }
      };
      const warm = async (c) => {
        const f = c.frame;
        const menu = f.locator('.table-menu[open]');
        await f
          .locator('.u8-hood')
          .getByRole('button', { name: '设置' })
          .click();
        await menu.waitFor();
        return {
          menu,
          close: () => menu.getByRole('button', { name: '关闭面板' }).click(),
        };
      };
      await admin.frame.locator('.u8-table[data-art=painted] canvas').waitFor();
      await admin.frame.locator('.u8-table[data-quiet=false]').waitFor();
      await desk.frame.locator('.u8-table[data-art=paper]').waitFor();
      await phone.frame.locator('.u8-table[data-quiet=true]').waitFor();
      for (const c of clients) await snap(c, 'start');
      const flatHost = await open('host', hostToken, { surface: 'flat' });
      await flatHost.frame.locator('.u8-marker').first().waitFor();
      await snap(flatHost, 'flat');
      await flatHost.page.emulateMedia({ reducedMotion: 'no-preference' });
      await guidance(env, flatHost, host().revision, 'track');
      await guidance(env, admin, host().revision, 'track');
      await flatHost.page.close();
      for (const device of ['desktop', 'phone']) {
        for (const surface of ['flat', 'spatial']) {
          const c =
            device === 'phone' && surface === 'flat'
              ? phone
              : await open(device, reverseSeat, { surface });
          await c.page.emulateMedia({ reducedMotion: 'no-preference' });
          const art = surface === 'flat' ? 'paper' : 'painted';
          await c.frame
            .locator('.u8-table[data-art=' + art + '][data-guide=true]')
            .waitFor();
          await guidance(env, c, host().revision, 'play');
          const legal = c.frame.locator('.u8-held[data-legal=true]').first();
          await legal.focus();
          assert.equal(
            await legal.evaluate(
              (el) => getComputedStyle(el, '::before').animationName,
            ),
            'none',
          );
          await legal.blur();
          if (c !== phone) await c.page.close();
          else {
            await phone.page.emulateMedia({ reducedMotion: 'reduce' });
            await phone.frame.locator('.u8-table[data-quiet=true]').waitFor();
          }
        }
      }
      const lane = phone.frame.locator('.u8-racers');
      const lights = lane.locator('.u8-beacon');
      assert.equal(await lane.locator('.u8-paper-car:visible').count(), 6);
      assert.equal(
        await lane.locator('.u8-paper-car[data-active=true]').count(),
        1,
      );
      assert.equal(await lights.count(), 6);
      assert.equal(
        await lights
          .first()
          .evaluate((el) => getComputedStyle(el).animationName),
        'none',
      );
      assert.equal(await lane.getAttribute('data-way'), '1');
      const start = submissions();
      const initial = await order(phone);
      assert.equal(initial.length, 7);
      const count = phone.frame.locator('.u8-locate');
      const legal = new Set(
        view(reverseSeat)
          .actions.filter((a) => a.type === 'play')
          .map((a) => a.cardId),
      );
      assert.equal(await count.innerText(), '可出 ' + legal.size);
      assert.equal(
        await hand.evaluateAll(
          (items) =>
            items.filter(
              (e) =>
                e.dataset.legal === 'true' &&
                getComputedStyle(e, '::after').content !== 'none',
            ).length,
        ),
        legal.size,
      );
      await count.tap();
      assert.equal(submissions(), start);
      assert.equal(await desk.frame.locator('.u8-locate').count(), 0);
      const held = phone.frame.locator('.u8-held[data-dragging=true]');
      await move(phone, async (touch) => {
        const b = await hand.first().boundingBox(),
          x = b.x + b.width / 2,
          y = b.y + b.height / 2;
        // A rapid sweep of a hand that already fits must not reorder or submit.
        await touch('touchStart', x, y);
        await touch('touchMove', x + 98, y);
        await touch('touchEnd');
        assert.deepEqual(await order(phone), initial);
        await touch('touchStart', x, y);
        await held.waitFor();
        await touch('touchMove', x + 90, y);
        await touch('touchCancel');
        await held.waitFor({ state: 'detached' });
        assert.deepEqual(await order(phone), initial);
        await touch('touchStart', x, y);
        await held.waitFor();
        await touch('touchMove', x + 90, y);
        await phone.page.setViewportSize({ width: 660, height: 390 });
        await held.waitFor({ state: 'detached' });
        await touch('touchEnd');
        await phone.page.setViewportSize({ width: 844, height: 390 });
        await phone.measureScreen(layout);
        assert.deepEqual(await order(phone), initial);
      });
      await hand.first().press('Alt+ArrowRight');
      const arranged = [initial[1], initial[0], ...initial.slice(2)];
      assert.deepEqual(await order(phone), arranged);
      await phone.page.reload();
      await phone.sync();
      await hand.first().waitFor();
      assert.deepEqual(await order(phone), arranged);
      await hand.nth(1).press('Alt+ArrowLeft');
      assert.deepEqual(await order(phone), initial);
      assert.equal(submissions(), start);
      env.report.hand = {
        cancel: true,
        keyboard: true,
        resume: true,
        submissions: submissions() - start,
      };
      const menu = await warm(admin);
      await menu.menu
        .getByRole('switch', { name: '声音', exact: true, checked: true })
        .waitFor();
      await menu.close();
      const samples = await Promise.all(clients.map(beginFrameSample));
      const hear = await beginPlaybackSample(admin);
      const motion = await observeMotion(admin);
      await motion.arm();
      await save(phone, card(phone, 'blue-reverse-b'));
      const origin = await motion.flight(120, 0);
      assert.equal(table().direction, -1);
      assert.equal(await lane.getAttribute('data-way'), '-1');
      assert.equal(
        await lane.locator('.u8-paper-car').nth(2).getAttribute('data-active'),
        'true',
      );
      const reverse = admin.frame.locator('.u8-flow');
      assert.equal(await reverse.getAttribute('aria-label'), '逆时针');
      assert.match(
        await reverse.locator('svg g').getAttribute('transform'),
        /scale\(-1 1\)/,
      );
      assert.equal(tokenFor(table().turnSeat), twoSeat);
      const canvas = await admin.frame.locator('.u8-lacquer').elementHandle();
      const path = await motion.flight(300, 0);
      const center = (row) => row.poses.find((p) => p[1] === 155);
      assert.notDeepEqual(center(origin), center(path));
      await snap(admin, 'reverse');
      env.report.flightTrace = [];
      for (const [width, height] of [
        [1464, 824],
        [1280, 720],
      ]) {
        env.report.flightTrace.push(await motion.reframe(width, height));
        assert(await canvas.evaluate((el) => el.isConnected));
      }
      await canvas.dispose();
      await motion.release();
      assert.equal(
        await phone.frame
          .locator('.u8-table[data-quiet=true][data-art=paper]')
          .count(),
        1,
      );
      assert.equal(await phone.frame.locator('.u8-table canvas').count(), 0);
      await guidance(env, admin, host().revision, 'track', -1);
      await snap(desk, 'turn');
      await save(desk, card(desk, 'blue-draw-two-b'));
      await admin.frame.locator('.u8-levy').waitFor();
      assert.equal(table().drawPenalty.count, 2);
      assert.equal(
        await phone.frame.locator('.u8-levy-burst').innerText(),
        '+2',
      );
      assert.equal(tokenFor(table().turnSeat), wildSeat);
      const wild = await open('phone', wildSeat);
      clients.push(wild);
      const choose = card(wild, 'wild-draw-four-3');
      const green = wild.frame.locator('[data-u="color-green"]');
      const before = committed();
      await choose.tap();
      await snap(wild, 'choose');
      await checkDraftRotation(env, scene, wild, submissions, () =>
        wild.frame.locator('.u8-dial').innerText(),
      );
      await wild.frame.locator('[data-u=cancel]').tap();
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
        const hits = await wild.frame.locator('.u8-knob').evaluateAll(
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
      const dye = await watchMotion(
        admin,
        '.u8-tint',
        ['u8-change', 'u8-fan'],
        380,
        '.u8-journey',
      );
      await motion.arm();
      await save(wild, green);
      await dye(env, 'tint', host().revision, async ({ animated }) => {
        assert.equal(animated.filter((n) => n === 'u8-fan').length, 4);
        assert.equal(
          await admin.frame
            .locator('.u8-tint')
            .evaluate((e) => e.style.getPropertyValue('--tone').trim()),
          '#14945e',
        );
      });
      await retryLast(wildSeat, {
        type: 'play',
        cardId: 'wild-draw-four-3',
        color: 'green',
      });
      assert.equal(host().revision, rev + 1);
      assert.equal(table().drawPenalty.count, 6);
      await motion.flight(300, 0);
      assert.match(
        await admin.frame.locator('.u8-levy').innerText(),
        /累计补\s*6\s*张/,
      );
      assert.equal(table().activeColor, 'green');
      assert.equal(tokenFor(table().turnSeat), challenger);
      await snap(admin, 'chain');
      await motion.release();
      const reply = await open('desktop', challenger);
      clients.push(reply);
      await reply.frame
        .locator('.u8-table[data-role=player] [data-u=challenge]:enabled')
        .waitFor();
      await snap(reply, 'challenge');
      for (const c of [admin, phone, reply])
        assert.equal(await c.frame.locator('.u8-levy-burst').innerText(), '+6');
      const pending = committed();
      try {
        await motion.arm();
        await save(reply, reply.frame.locator('[data-u=challenge]'));
        assert.equal(table().latest.drawCount, 6);
        for (const c of clients)
          assert.equal(await c.frame.locator('.u8-levy-burst').count(), 0);
        assert.deepEqual(table().latest.targets, [view(wildSeat).self.seatId]);
        assert.equal(table().self, null);
        for (const t of tokens)
          assert.equal(
            Boolean(view(t).gameView.self.challengeEvidence),
            t === challenger,
          );
        for (const c of clients.filter((c) => c !== reply))
          assert.equal(
            await c.frame.locator('[data-u=proof],.u8-proof-cards').count(),
            0,
          );
        await motion.flight(300, 6);
        await snap(admin, 'verdict');
        await motion.release();
        const evidence = view(challenger).gameView.self.challengeEvidence;
        await reply.frame.locator('[data-u=proof]').click();
        assert.equal(
          await reply.frame.locator('.u8-proof-cards b').count(),
          evidence.cards.length,
        );
        await reply.frame.getByRole('button', { name: '关闭赛况' }).click();
      } catch (error) {
        await reply.page.close();
        throw error;
      }
      const prior = host().revision,
        beforeSwipe = submissions();
      await wild.page.setViewportSize({ width: 568, height: 320 });
      await wild.measureScreen(layout);
      const forward = wild.frame.locator('.u8-palm [data-step=next]');
      await forward.waitFor();
      const box = await forward.boundingBox();
      assert(box && box.height >= 43.9 && box.width >= 43.9);
      const handAfter = wild.frame.locator('.u8-held');
      const pos = async () =>
        Number(await handAfter.first().getAttribute('data-pos'));
      await handAfter.first().press('Home');
      const begin = await pos();
      const cards = await order(wild);
      await move(wild, async (touch) => {
        const handle = await handAfter.nth(4).boundingBox();
        const x = handle.x + handle.width / 2,
          y = handle.y + handle.height / 2;
        await touch('touchStart', x, y);
        for (const dx of [18, 46, 80, 120]) await touch('touchMove', x - dx, y);
        await touch('touchEnd');
      });
      await wild.frame
        .locator('.u8-held[data-pos="0"]')
        .waitFor({ state: 'detached' });
      assert((await pos()) > begin);
      await handAfter.first().press('Home');
      assert.deepEqual(await order(wild), cards);
      await forward.tap();
      const end = await pos();
      assert(end > begin);
      const seenPositions = await handAfter.evaluateAll((nodes) =>
        nodes.map((el) => Number(el.dataset.pos)),
      );
      const total = view(wildSeat).gameView.self.hand.length;
      assert.equal(seenPositions.at(-1), total - 1);
      assert.equal(new Set([...cards, ...(await order(wild))]).size, total);
      assert.equal(host().revision, prior);
      assert.equal(submissions(), beforeSwipe);
      assert.equal(await wild.frame.locator('.u8-dial').count(), 0);
      env.report.overview = {
        cards: total,
        atStart: begin,
        atEnd: end,
        swipe: true,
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
      await motion.arm();
      const staticFrame = await motion.reframeStatic();
      assert.equal(staticFrame.poses.length, 0);
      await motion.release();
      await reply.page.reload();
      await reply.sync();
      await reply.frame.locator('.u8-table[data-role=player]').waitFor();
      assert.equal(
        await reply.frame.locator('[data-u=proof],.u8-proof-cards').count(),
        0,
      );
      assert.deepEqual(await hear(), sounds);
      assert(host().paused);
      await save(admin, admin.frame.locator('.table-resume'));
      assert(!host().paused);
      assert.deepEqual(await hear(), sounds);
      const settings = await warm(admin);
      await settings.menu
        .getByRole('switch', { name: '声音', exact: true, checked: true })
        .click();
      await settings.menu
        .getByRole('switch', { name: '声音', exact: true, checked: false })
        .waitFor();
      await settings.close();
      await save(reply, reply.frame.locator('[data-u=accept]'));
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
      const caller = clients[tokenFor(offender) === reverseSeat ? 1 : 2],
        catchButton = caller.frame.locator('[data-u=catch]');
      await catchButton.waitFor();
      await snap(caller, 'catch-open');
      await motion.arm();
      await save(caller, catchButton);
      await motion.flight(300, 2);
      assert.equal(table().latest.drawCount, 2);
      assert.equal(table().players[offender].handCount, 3);
      await snap(admin, 'caught');
      await motion.release();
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

  await withTable(
    env,
    {
      game,
      scene: 'lap',
      seed: 150,
      surface: 'flat',
      names: ['天青', '小栗', '黄鹂', '海风'],
    },
    async ({ host, open, tokens, view, submissions }) => {
      const board = () => host().gameView;
      const seat = (i) => view(tokens[i]).self.seatId;
      const admin = await open('host', undefined, { surface: 'spatial' }),
        phone = await open('phone', tokens[0]),
        drawer = await open('desktop', tokens[2]),
        reverse = await open('phone', tokens[3], { surface: 'spatial' });
      const clients = [admin, phone, drawer, reverse];
      const sync = () => Promise.all(clients.map((c) => c.sync()));
      for (const c of clients) {
        await c.page.emulateMedia({ reducedMotion: 'no-preference' });
        await c.frame.locator('.u8-table[data-quiet=false]').waitFor();
      }
      const origin = host().revision;
      const accepted = submissions();
      const button = (c, name) => c.frame.locator('[data-u="' + name + '"]');
      const card = (c, id) =>
        c.frame.locator('.u8-held[data-card-id="' + id + '"]');
      const observe = (c, node, at = 170) =>
        watchMotion(
          c,
          node,
          [
            'u8-lap',
            'u8-deal',
            'u8-stop-turn',
            'u8-close-hand',
            'u8-uncover',
            'u8-receive',
            'u8-flip-direction',
          ],
          at,
          '.u8-table',
        );
      const skip = card(phone, 'red-skip-b');
      assert.equal(
        await skip.evaluate(
          (el) => getComputedStyle(el, '::after').animationName,
        ),
        'u8-ready',
      );
      assert.equal(
        await phone.frame
          .locator('.u8-beacon')
          .first()
          .evaluate((el) => getComputedStyle(el).animationName),
        'u8-direction',
      );
      assert.equal(
        await button(phone, 'draw').getAttribute('data-only'),
        'false',
      );
      const pos = await skip.boundingBox();
      const oldFace = await phone.frame
        .locator('.u8-discard .u8-paper')
        .innerText();
      assert(pos);
      const flight = await observe(phone, '.u8-flight[data-trip=play]', 198);
      const noTurn = await observe(admin, '.u8-no-turn', 290);
      await phone.commit(skip, { observer: admin });
      await Promise.all([
        flight(env, 'leave', host().revision, async ({ animated }) => {
          assert(animated.includes('u8-close-hand'));
          assert(animated.includes('u8-uncover'));
          // Read all four observations in the same rendered frame. Holding CSS
          // keyframes doesn't stop the room or the receipt's expiry timer.
          const sample = await phone.frame
            .locator('.u8-flight')
            .evaluate((el) => {
              const under = document.querySelector('.u8-discard .u8-under');
              return {
                visible: under.checkVisibility({ visibilityProperty: true }),
                text: under.innerText,
                start: el.offsetLeft + el.offsetWidth / 2,
                hand: document.querySelectorAll('.u8-held').length,
              };
            });
          assert(sample.visible);
          assert.equal(sample.text, oldFace);
          assert(
            Math.abs(sample.start - pos.x - pos.width / 2) < 2,
            JSON.stringify({ sample, pos }),
          );
          assert.equal(sample.hand, 6);
        }),
        noTurn(env, 'skip', host().revision),
      ]);
      await sync();
      assert.equal(board().turnSeat, seat(2));
      assert.deepEqual(board().latest.targets, [seat(1)]);
      await phone.frame.locator('.u8-rival[data-impact="跳过"]').waitFor();
      await admin.frame.locator('.u8-marker[data-impact="跳过"]').waitFor();
      await phone.capture('skip-receipt', () => ({ width: innerWidth }));
      const onlyDraw = !view(tokens[2]).actions.some((a) => a.type === 'play');
      assert.equal(
        await button(drawer, 'draw').getAttribute('data-only'),
        String(onlyDraw),
      );
      assert.equal(
        await button(drawer, 'draw').evaluate(
          (el) => getComputedStyle(el, '::before').animationName,
        ),
        onlyDraw ? 'u8-draw-guide' : 'none',
      );
      const draw = await observe(drawer, '.u8-flight[data-trip=draw]', 177);
      const witness = await observe(phone, '.u8-flight[data-trip=draw]', 169);
      await drawer.commit(button(drawer, 'draw'), { observer: admin });
      await Promise.all([
        draw(env, 'receive', host().revision, async ({ animated }) => {
          assert(animated.includes('u8-receive'));
          const gap = await drawer.frame.evaluate(() => {
            const shown = document.querySelector(
              '.u8-held[data-motion=arrive]',
            );
            const f = document.querySelector('.u8-flight');
            const x =
              parseFloat(f.style.left) +
              parseFloat(f.style.width) / 2 +
              parseFloat(f.style.getPropertyValue('--du'));
            return Math.abs(x - parseFloat(shown.style.left));
          });
          assert(gap < 1);
        }),
        witness(env, 'back', host().revision, async () => {
          assert.equal(
            await phone.frame.locator('.u8-flight').textContent(),
            '◆',
          );
          assert.equal(
            await phone.frame.locator('.u8-held[data-motion=arrive]').count(),
            0,
          );
        }),
      ]);
      await sync();
      assert.equal(board().latest.drawCount, 1);
      assert.equal(board().self, null);
      if (board().stage === 'drawn')
        await drawer.commit(button(drawer, 'pass'), { observer: admin });
      await sync();
      assert.equal(board().turnSeat, seat(3));
      const streak = await observe(admin, '.u8-wave path', 292);
      const dash = await observe(reverse, '.u8-wave path', 236);
      await reverse.commit(card(reverse, 'red-reverse-b'), { observer: admin });
      await Promise.all([
        streak(env, 'streak', host().revision),
        dash(env, 'direction', host().revision),
      ]);
      await sync();
      assert.equal(board().direction, -1);
      assert.equal(board().turnSeat, seat(2));
      assert.equal(host().revision - origin, submissions() - accepted);
      assert.equal(
        await admin.frame
          .locator('.u8-held,.u8-proof-cards,.u8-flight')
          .count(),
        0,
      );
      await reverse.frame
        .locator('.u8-journey')
        .waitFor({ state: 'detached', timeout: 2200 });
      env.report.lap = {
        reverse: true,
        skip: true,
        hand: true,
        draw: true,
        actions: submissions() - accepted,
      };
    },
  );

  await withTable(
    env,
    {
      game,
      scene: 'guide',
      seed: 1,
      surface: 'spatial',
      names: ['夏至', '凯文', '石榴', '晴天', '小叶', '阿暖'],
    },
    async ({ open, view, tokens, host, submissions }) => {
      assert.deepEqual(
        view(tokens[0]).actions.map((a) => a.type),
        ['draw'],
      );
      const phone = await open('phone', tokens[0]);
      const cards = phone.frame.locator('.u8-held[data-legal=true]');
      const stack = phone.frame.locator('[data-u=draw]');
      const animation = () =>
        stack.evaluate((el) => getComputedStyle(el, '::before').animationName);
      await phone.page.emulateMedia({ reducedMotion: 'no-preference' });
      await phone.frame
        .locator('.u8-table[data-art=painted][data-quiet=false]')
        .waitFor();
      assert.equal(await cards.count(), 0);
      assert.equal(await stack.getAttribute('data-only'), 'true');
      assert.equal(await animation(), 'u8-draw-guide');
      await guidance(env, phone, host().revision, 'draw');
      const desk = await open('desktop', tokens[0], { surface: 'flat' });
      await desk.frame.locator('.u8-table[data-art=paper]').waitFor();
      await desk.page.emulateMedia({ reducedMotion: 'no-preference' });
      await guidance(env, desk, host().revision, 'draw');
      await desk.page.close();
      await phone.capture('only-draw', layout);
      await phone.page.emulateMedia({ reducedMotion: 'reduce' });
      await phone.frame.locator('.u8-table[data-quiet=true]').waitFor();
      assert.equal(await animation(), 'none');
      const start = submissions();
      await phone.commit(stack);
      assert.equal(host().gameView.latest.drawCount, 1);
      assert.equal(submissions(), start + 1);
      assert.equal(await stack.getAttribute('data-only'), 'false');
    },
  );

  await withTable(
    env,
    {
      game,
      scene: 'penalty',
      seed: 17,
      surface: 'flat',
      names: ['夏至', '凯文', '石榴', '晴天', '小叶', '阿暖'],
    },
    async ({ open, tokens, view, submissions, host }) => {
      assert.deepEqual(
        view(tokens[2]).actions.map((a) => a.type),
        ['accept-draw-penalty'],
      );
      const c = await open('phone', tokens[2]);
      const accept = c.frame.locator('[data-u=accept]');
      await c.page.emulateMedia({ reducedMotion: 'no-preference' });
      await c.frame.locator('.u8-table[data-guide=true]').waitFor();
      await accept.waitFor();
      assert.equal(await accept.getAttribute('data-only'), 'true');
      assert.equal(
        await accept.evaluate((e) => getComputedStyle(e).animationName),
        'u8-draw-guide',
      );
      assert(await c.frame.locator('[data-u=draw]').isDisabled());
      await guidance(env, c, host().revision, 'accept');
      const desk = await open('desktop', tokens[2], { surface: 'spatial' });
      await desk.frame.locator('.u8-table[data-art=painted]').waitFor();
      await desk.page.emulateMedia({ reducedMotion: 'no-preference' });
      await guidance(env, desk, host().revision, 'accept');
      await desk.page.close();
      await c.capture('forced', layout);
      await c.page.emulateMedia({ reducedMotion: 'reduce' });
      await c.frame.locator('.u8-table[data-quiet=true]').waitFor();
      assert.equal(
        await accept.evaluate((e) => getComputedStyle(e).animationName),
        'none',
      );
      const n = submissions();
      await c.commit(accept);
      assert.equal(submissions(), n + 1);
      assert.equal(host().gameView.drawPenalty, null);
      assert.equal(await c.frame.locator('.u8-levy-burst').count(), 0);
    },
  );
});
