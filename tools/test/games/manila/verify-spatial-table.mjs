import { motionShot, watchMotion } from '../../support/motion-check.mjs';
import { seed, names, sequence, voyageGame } from './voyage-fixture.mjs';
import { checkBidEntry } from '../../support/bid-entry.mjs';
import assert from 'node:assert/strict';
import { bot, rules } from '../../../../games/manila/index.ts';
import { withBlockedSave } from '../../support/blocked-save.mjs';
import { verifyTable, withTable } from '../../support/source-table.mjs';

// Read only the projected public berth, never a view or the action packet.
// The browser clock and the worker clock share the same absolute origin.
async function observeBerth(client) {
  const worker = client.page
    .workers()
    .find((w) => w.url().endsWith('/scene-worker.js'));
  assert(worker);
  const point = await worker.evaluateHandle(() => {
    const bridge = self.TablePilotFrame,
      shown = bridge.shown;
    const mark = {};
    bridge.shown = function (id, seq, payload) {
      shown(id, seq, payload);
      const spot = JSON.parse(payload).tags?.landed;
      if (spot && !mark.box) {
        mark.box = spot;
        mark.at = performance.timeOrigin + performance.now();
        bridge.shown = shown;
      }
    };
    return mark;
  });
  return async (env, label, revision) => {
    await client.sync();
    const layer = client.frame.locator(
      '.mh-view[data-render=stage] [data-frame=ready]',
    );
    await layer.waitFor();
    const { box, at } = await point.evaluate((v) => v);
    await point.dispose();
    assert(
      box?.length === 4 && box.every((n) => n > 0 && n < 1),
      'No saved crossing in the 3D scene',
    );
    const rect = await layer.boundingBox();
    const region = {
      x: rect.x + box[0] * rect.width,
      y: rect.y + box[1] * rect.height,
      edge: box[2] * rect.width,
    };
    assert(region.edge >= 30);
    // A short bright torus is drawn directly by Godot before it disperses.
    // Compare the real composited pixels on arrival and after it has faded.
    await client.page.evaluate(async (at) => {
      const ms = at + 645 - performance.timeOrigin - performance.now();
      if (ms > 0) await new Promise((r) => setTimeout(r, ms));
    }, at);
    const metrics = { ...region };
    const landing = await motionShot(env, client, label, revision, metrics);
    await client.page.waitForTimeout(550);
    const after = await client.page.screenshot({ type: 'png' });
    const counts = await client.frame.evaluate(
      async ({ region, images }) => {
        const values = [];
        for (const data of images) {
          const image = new Image();
          image.src = 'data:image/png;base64,' + data;
          await image.decode();
          const canvas = document.createElement('canvas');
          const scale = image.naturalWidth / innerWidth;
          const edge =
            (canvas.width =
            canvas.height =
              Math.round(region.edge * scale * 1.5));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(
            image,
            edge / 2 - region.x * scale,
            edge / 2 - region.y * scale,
          );
          const rgba = ctx.getImageData(0, 0, edge, edge).data;
          let lit = 0;
          for (let i = 0; i < rgba.length; i += 4)
            if (rgba[i] > 222 && rgba[i + 1] > 199 && rgba[i + 2] > 116) lit++;
          values.push(lit);
        }
        return values;
      },
      { region, images: [landing, after].map((p) => p.toString('base64')) },
    );
    metrics.lights = counts;
    assert(counts[0] > counts[1] + 12, JSON.stringify(metrics));
  };
}

async function sampleHarbor(client, label, mode) {
  const view = client.frame.locator('.mh-view[data-render=' + mode + ']');
  await view.waitFor({ timeout: 42000 });
  if (mode === 'stage')
    await view
      .locator('[data-frame=ready][data-drawn=yes]')
      .waitFor({ timeout: 42000 });
  const layout = await client.capture(label, () => {
    const deck = document.querySelector('.mh-view');
    const box = deck.getBoundingClientRect();
    const fares = [...deck.querySelectorAll('.mh-fare .mh-money')];
    const signs = [...deck.querySelectorAll('.mh-lane, .mh-post')];
    const boats = [...deck.querySelectorAll('.mh-hull')];
    const bounds = signs.map((el) => el.getBoundingClientRect());
    const top = Math.min(...bounds.map((r) => r.top)) - box.top;
    const bottom = box.bottom - Math.max(...bounds.map((r) => r.bottom));
    return {
      rendering: deck.dataset.render,
      rows: signs.length,
      fares: fares.length,
      boats: boats.length,
      clearances: [top, bottom],
      height: box.height,
      overflow: signs.flatMap((el) => {
        const ink = el.querySelector('.mh-seal');
        return ink.scrollHeight > ink.clientHeight + 1 ||
          ink.scrollWidth > ink.clientWidth + 1
          ? [
              [
                el.dataset.spot,
                ink.clientWidth,
                ink.clientHeight,
                ink.scrollWidth,
                ink.scrollHeight,
              ],
            ]
          : [];
      }),
      visible: signs.every((el) => {
        const r = el.getBoundingClientRect(),
          ink = el.querySelector('.mh-seal');
        return (
          r.left >= box.left - 1 &&
          r.right <= box.right + 1 &&
          r.top >= box.top - 1 &&
          r.bottom <= box.bottom + 1 &&
          ink.scrollHeight <= ink.clientHeight + 1 &&
          ink.scrollWidth <= ink.clientWidth + 1
        );
      }),
      fleet: boats.map((el) => {
        const r = el.getBoundingClientRect();
        return [el.parentElement.dataset.vessel, r.width, r.height];
      }),
      hit: [...deck.querySelectorAll('.mh-seal:enabled')].every((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.height >= 43.9 &&
          r.width >= 43.9 &&
          el.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
          )
        );
      }),
    };
  });
  assert.equal(layout.rendering, mode);
  assert.equal(layout.rows, 14);
  assert.equal(layout.boats, mode === 'stage' ? 0 : 3);
  assert(
    layout.fares >= 10 && layout.visible && layout.hit,
    JSON.stringify(layout),
  );
  assert(layout.fleet.every(([, w, h]) => w >= 48 && h >= 32));
  assert(
    Math.abs(layout.clearances[0] - layout.clearances[1]) <
      layout.height * 0.09,
    JSON.stringify(layout),
  );
}
async function delayedFleet(open, token, host, submissions) {
  const snapshot = [host().revision, submissions()];
  const reader = await open('phone', token, { surface: 'spatial' });
  // Finish the initial navigation before intercepting the reload's worker.
  await reader.frame
    .locator('.mh-view[data-render=stage]')
    .waitFor({ timeout: 45000 });
  const page = reader.page;
  let release;
  const gate = new Promise((ok) => {
    release = ok;
  });
  const source = '**/scene-worker.js*';
  let waits = 0;
  const hold = async (route) => {
    waits++;
    await gate;
    await route.continue();
  };
  await page.route(source, hold);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await reader.sync();
    await sampleHarbor(reader, 'waiting-for-engine', 'chart');
    assert.equal(waits, 1);
  } finally {
    release();
  }
  await sampleHarbor(reader, 'harbor', 'stage');
  await page.unroute(source, hold);
  await page.setViewportSize({ width: 568, height: 320 });
  // Let the resize observer invalidate the previous frame before testing
  // readiness. The renderer briefly paints a chart while anchors realign.
  await reader.measureScreen(() => true);
  await sampleHarbor(reader, 'harbor-short', 'stage');
  await page.locator('.mh-view[data-render=stage] [data-choice=silk]').tap();
  await page.locator('[data-act=confirm]').waitFor();
  await reader.capture('choose-stage', () => true);
  await page.locator('[data-act=cancel]').tap();
  await page.addInitScript(() => {
    Object.defineProperty(window, 'WebGL2RenderingContext', {
      value: undefined,
      configurable: true,
    });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await reader.sync();
  await reader.frame.locator('.mh-table[data-art=fallback]').waitFor();
  await sampleHarbor(reader, 'no-webgl', 'plain');
  assert.deepEqual([host().revision, submissions()], snapshot);
}
const game = {
  bot,
  rules: {
    ...rules,
    apply: (state, raw, seat, context) =>
      rules.apply(state, raw, seat, {
        ...context,
        random: { next: () => 0.95 },
      }),
  },
};

await verifyTable('manila', async (env) => {
  await withTable(
    env,
    { game: voyageGame(176592), scene: 'boarding', seed, names },
    async ({ open, host, hostToken, send, view, tokens, act, committed }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const actor = () => tokens.find((t) => view(t).actions.length);
      const play = async (predicate) => {
        const token = actor();
        const move = view(token).actions.find(predicate);
        assert.ok(move, host().gameView.phase);
        await act(token, move);
      };
      await play((a) => a.type === 'bid' && a.amount === 1);
      while (host().gameView.phase === 'auction')
        await play((a) => a.type === 'pass');
      await play((a) => a.type === 'skip-share');
      await play(
        (a) =>
          a.type === 'setup' &&
          a.cargos.join() === 'silk,jade,ginseng' &&
          a.positions.join() === '5,3,1',
      );
      for (const space of [...sequence, 'cargo-ginseng-1'])
        await play((a) => a.type === 'place' && a.space === space);
      const before = committed();
      assert.equal(before.phase, 'board');
      assert.deepEqual(
        before.boats.map((b) => b.position),
        [14, 13, 7],
      );
      const seat = actor();
      const pirate = view(seat).self.seatId;
      assert.equal(pirate, host().gameView.turnSeat);
      const revision = host().revision;
      const admin = await open('host', hostToken, { surface: 'spatial' });
      const player = await open('phone', seat, { surface: 'spatial' });
      const ready = async (client) =>
        client.frame
          .locator(
            '.mh-view[data-render=stage] [data-frame=ready][data-drawn=yes] canvas[data-renderer]',
          )
          .waitFor({ timeout: 45000 });
      await Promise.all([ready(admin), ready(player)]);
      const jade = player.frame.locator('[data-choice=jade]');
      await jade.waitFor();
      assert.equal(await admin.frame.locator('[data-choice=jade]').count(), 0);
      assert.match(await jade.textContent(), /3 号舱免费/);
      assert.match(
        await admin.frame.locator('[data-spot=lane-jade]').textContent(),
        /可登 3 号舱/,
      );
      assert.equal(
        await player.frame
          .locator('[data-choice=silk],[data-choice=ginseng]')
          .count(),
        0,
      );
      assert.equal(
        await admin.frame
          .locator('[data-spot=lane-jade] .mh-wake-line')
          .getAttribute('aria-label'),
        '13 格，距入港还差 1 格',
      );
      await admin.capture('public', () => true);
      await player.page.emulateMedia({ reducedMotion: 'no-preference' });
      await player.capture('options', () => true);
      await jade.tap();
      const confirm = player.frame.locator('[data-act=confirm]');
      await confirm.waitFor();
      await player.page.waitForTimeout(320);
      await player.capture('preview', () => true);
      const guard = player.page.locator(
        '.phone-orientation-guard[open][data-turn-to=landscape]',
      );
      await player.page.setViewportSize({ width: 320, height: 568 });
      await guard.waitFor();
      await player.page.locator('[data-player-root][inert]').waitFor();
      await player.page.setViewportSize({ width: 568, height: 320 });
      await guard.waitFor({ state: 'hidden' });
      await ready(player);
      await confirm.waitFor();
      assert.equal(await jade.getAttribute('aria-pressed'), 'true');
      const bounds = await player.capture('compact', (root) =>
        [
          ...root.querySelectorAll(
            '.mh-boarding button,.mh-stay button,[data-act=confirm],[data-act=cancel]',
          ),
        ].map((el) => {
          const r = el.getBoundingClientRect();
          return {
            hit: el.contains(
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            ),
            width: r.width,
            height: r.height,
            over: el.scrollWidth - el.clientWidth,
          };
        }),
      );
      assert.equal(bounds.length, 4);
      assert.ok(
        bounds.every(
          (b) => b.width >= 43.9 && b.height >= 43.9 && b.hit && b.over <= 1,
        ),
        JSON.stringify(bounds),
      );
      assert.equal(host().revision, revision);
      await player.page.setViewportSize({ width: 844, height: 390 });
      await ready(player);
      await player.frame.locator('[data-act=cancel]').tap();
      assert.equal(await jade.getAttribute('aria-pressed'), 'false');
      assert.equal(host().revision, revision);
      await jade.focus();
      await jade.press('Enter');
      await confirm.waitFor();
      assert.deepEqual(committed(), before);
      await withBlockedSave(env, 'boarding', async () => {
        await confirm.tap();
        await player.frame
          .getByRole('alert')
          .filter({ hasText: '未保存，可重试' })
          .waitFor();
        assert.equal(host().revision, revision);
        assert.deepEqual(committed(), before);
        assert.equal(await jade.getAttribute('aria-pressed'), 'true');
      });
      await player.commit(confirm, { observer: admin });
      assert.equal(host().revision, revision + 1);
      const after = committed();
      assert.deepEqual(after.boats[1].crew, [...before.boats[1].crew, pirate]);
      await Promise.all([ready(admin), ready(player)]);
      await admin.page.waitForTimeout(1100);
      await admin.capture('moored', () => true);
      await player.capture('aboard', () => true);
      env.report.boarding = {
        positions: before.boats.map((b) => b.position),
        revision,
        crew: after.boats[1].crew.length,
      };
    },
  );
  // A second legal dice stream brings all three boats to 13. Two different
  // pirates act consecutively. No state is injected and no slot is forced.
  await withTable(
    env,
    { game: voyageGame(6041), scene: 'fleet', seed, names },
    async ({
      open,
      host,
      hostToken,
      send,
      tokens,
      view,
      act,
      committed,
      submissions,
    }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const actor = () => tokens.find((k) => view(k).actions.length);
      const play = async (match) => {
        const k = actor(),
          choice = view(k).actions.find(match);
        assert(choice, host().gameView.phase + ' ' + String(match));
        await act(k, choice);
      };
      await play((a) => a.type === 'bid' && a.amount === 1);
      while (host().gameView.phase === 'auction')
        await play((a) => a.type === 'pass');
      await play((a) => a.type === 'skip-share');
      await play(
        (a) =>
          a.type === 'setup' &&
          a.cargos.join() === 'silk,jade,ginseng' &&
          a.positions.join() === '5,3,1',
      );
      for (const space of [...sequence.slice(0, -1), 'pirate-1', 'port-1'])
        await play((a) => a.type === 'place' && a.space === space);
      const first = actor(),
        second = tokens.find(
          (k) =>
            view(k).self.seatId ===
            host().gameView.spaces.find((s) => s.id === 'pirate-1').occupant,
        );
      assert(first && second && first !== second);
      assert.deepEqual(
        committed().boats.map((b) => b.position),
        [13, 13, 13],
      );
      assert.equal(host().gameView.phase, 'board');
      const ready = async (client) => {
        await client.sync();
        await client.frame
          .locator(
            '.mh-view[data-render=stage] [data-frame=ready][data-drawn=yes] canvas[data-renderer]',
          )
          .waitFor({ timeout: 45000 });
      };
      const admin = await open('host', hostToken, { surface: 'spatial' });
      const captain = await open('phone', first, { surface: 'spatial' });
      const mate = await open('desktop', second, { surface: 'flat' });
      for (const c of [admin, captain]) {
        await c.page.emulateMedia({ reducedMotion: 'no-preference' });
        await c.frame.locator('.mh-table[data-still=false]').waitFor();
        await ready(c);
      }
      const boardable = (c) =>
        c.frame.locator('.mh-boarding button[data-choice]');
      assert.equal(await boardable(admin).count(), 0);
      assert.equal(await boardable(mate).count(), 0);
      assert.equal(await boardable(captain).count(), 3);
      await captain.capture('three-ships', () => true);
      const slot = (client, id) =>
        client.frame.locator('.mh-boarding button[data-choice=' + id + ']');
      const count = submissions();
      const before = committed();
      await slot(captain, 'jade').tap();
      await slot(captain, 'silk').tap();
      assert.equal(
        await slot(captain, 'silk').getAttribute('aria-pressed'),
        'true',
      );
      assert.equal(
        await slot(captain, 'jade').getAttribute('aria-pressed'),
        'false',
      );
      assert.equal(submissions(), count);
      assert.deepEqual(committed(), before);
      const confirm = (c) => c.frame.locator('[data-act=confirm]');
      const flash = await observeBerth(captain);
      await captain.commit(confirm(captain), { observer: admin });
      assert.equal(actor(), second);
      const silk = committed();
      assert.deepEqual(silk.boats[0].crew, [
        ...before.boats[0].crew,
        view(first).self.seatId,
      ]);
      assert.deepEqual(silk.boats[1].crew, before.boats[1].crew);
      // The glint lives only from 552–955 ms on the captain's renderer.
      // Do not gate its sample on either peer's GPU or the leap screenshot.
      await Promise.all([
        ready(admin),
        mate.sync(),
        flash(env, 'captain-landed', host().revision),
        ready(captain).then(() =>
          motionShot(env, captain, 'captain-leap', host().revision, {
            motion: 'boarding',
          }),
        ),
      ]);
      await slot(mate, 'jade').waitFor();
      assert.equal(await boardable(captain).count(), 0);
      assert.equal(await boardable(mate).count(), 2);
      assert.equal(await slot(mate, 'silk').count(), 0);
      assert.match(await slot(mate, 'jade').textContent(), /3 号舱免费/);
      await mate.capture('next', () => true);
      await admin.capture('occupied', () => true);
      await slot(mate, 'jade').focus();
      await slot(mate, 'jade').press('Enter');
      assert.equal(submissions(), count + 1);
      const secondArrival = await observeBerth(admin);
      await mate.commit(confirm(mate), { key: 'Enter', observer: admin });
      await secondArrival(env, 'mate-landed', host().revision);
      const landed = committed();
      assert.deepEqual(landed.boats[1].crew, [
        ...before.boats[1].crew,
        view(second).self.seatId,
      ]);
      assert.deepEqual(landed.boats[0].crew, silk.boats[0].crew);
      assert.equal(landed.phase, 'place');
      assert.equal(submissions(), count + 2);
      await ready(admin);
      await admin.page.waitForTimeout(960);
      await admin.capture('both-aboard', () => true);
      assert.equal(await admin.frame.locator('.mh-lane .mh-die').count(), 0);
      const crew = [admin, captain, mate];
      const pendingDice = async (c) => {
        const dice = c.frame.locator('.mh-lane .mh-die');
        assert.deepEqual(
          await dice.evaluateAll((nodes) =>
            nodes.map((el) => el.getAttribute('aria-label')),
          ),
          ['丝绸', '翡翠', '人参'].map((n) => n + '，第三掷待投'),
        );
        assert.equal(
          await c.frame.locator('.mh-throw,.mh-roll,.mh-last-die').count(),
          0,
        );
        const visible = await dice.evaluateAll((nodes) =>
          nodes.map((el) => {
            const r = el.getBoundingClientRect(),
              lane = el.closest('.mh-lane').getBoundingClientRect();
            return (
              r.width >= 23 &&
              r.left >= lane.left - 1 &&
              r.right <= lane.right + 1 &&
              r.top >= lane.top - 1 &&
              r.bottom <= lane.bottom + 1
            );
          }),
        );
        assert.deepEqual(visible, [true, true, true]);
      };
      for (let i = 0; i < names.length; i++) {
        const post =
          actor() === first
            ? 'pilot-small'
            : actor() === second
              ? 'pilot-large'
              : null;
        await play((a) =>
          post ? a.type === 'place' && a.space === post : a.type === 'pass',
        );
      }
      assert.equal(host().gameView.phase, 'pilot-small');
      await Promise.all([ready(admin), ready(captain), mate.sync()]);
      for (const c of crew) {
        await pendingDice(c);
        await c.capture('pilot', () => true);
      }
      await captain.frame.locator('[data-journal]').click();
      await captain.frame.getByRole('button', { name: '船队与岗位' }).click();
      const history = captain.frame.locator('.mh-history .mh-die');
      assert.equal(await history.count(), 6);
      assert.deepEqual(
        await history.evaluateAll((nodes) =>
          nodes.map((el) => el.getAttribute('aria-label')),
        ),
        landed.boats.flatMap((b, i) =>
          landed.dice.map(
            (d) =>
              ['丝绸', '翡翠', '人参'][i] + '，' + d.values[b.cargo] + ' 点',
          ),
        ),
      );
      await captain.capture('history', () => true);
      await captain.frame.getByRole('button', { name: '合上账册' }).click();
      await captain.page.setViewportSize({ width: 568, height: 320 });
      await captain.measureScreen(() => true);
      await ready(captain);
      await pendingDice(captain);
      await captain.frame.getByRole('button', { name: '丝绸后退一格' }).tap();
      await pendingDice(captain);
      const pilot = (c) => c.frame.locator('[data-act=pilot]');
      await captain.commit(pilot(captain), { observer: admin });
      assert.equal(committed().phase, 'pilot-large');
      assert.deepEqual(committed().dice, landed.dice);
      await Promise.all([ready(admin), ready(captain), mate.sync()]);
      for (const c of crew) await pendingDice(c);
      await captain.capture('large-short', () => true);
      await mate.frame.getByRole('button', { name: '翡翠后退一格' }).click();
      await withBlockedSave(env, 'fleet', async () => {
        await pilot(mate).click();
        await mate.frame
          .getByRole('alert')
          .filter({ hasText: '未保存，可重试' })
          .waitFor();
        assert.deepEqual(committed().dice, landed.dice);
        await pendingDice(mate);
      });
      const observers = [admin, captain];
      const throws = await Promise.all(
        observers.map((c) =>
          watchMotion(
            c,
            '.mh-throw',
            ['mh-land', 'mh-toss', 'mh-reveal', 'mh-sail'],
            1090,
          ),
        ),
      );
      const arrivals = await Promise.all(
        observers.map((c) =>
          watchMotion(c, '.mh-landings', ['mh-land', 'mh-moor'], 860),
        ),
      );
      await mate.commit(pilot(mate), { observer: admin });
      const saved = committed();
      assert.equal(saved.dice.length, 3);
      const actual = saved.dice[2];
      await Promise.all(
        observers.map(async (c, i) => {
          const receipt = c.frame.locator('.mh-throw');
          await receipt.waitFor();
          assert.deepEqual(
            await receipt
              .locator('.mh-die')
              .evaluateAll((nodes) =>
                nodes.map((el) => el.getAttribute('aria-label')),
              ),
            saved.boats.map(
              (b, i) =>
                ['丝绸', '翡翠', '人参'][i] +
                '，' +
                actual.values[b.cargo] +
                ' 点',
            ),
          );
          assert.equal(await c.frame.locator('.mh-landings').count(), 0);
          await throws[i](
            env,
            'third-roll',
            host().revision,
            ({ animated }) => {
              assert.equal(
                animated.filter((name) => name === 'mh-toss').length,
                3,
              );
              assert.equal(
                animated.filter((name) => name === 'mh-reveal').length,
                3,
              );
            },
          );
          await arrivals[i](env, 'landings', host().revision, async () => {
            assert.equal(await receipt.count(), 0);
            assert.deepEqual(
              await c.frame
                .locator('.mh-landings [data-landing]')
                .evaluateAll((nodes) => nodes.map((el) => el.dataset.landing)),
              saved.boats.map((b) => b.destination),
            );
          });
        }),
      );
      await mate.sync();
      assert.equal(
        await mate.frame.locator('.mh-throw,.mh-landings').count(),
        0,
      );
      await captain.page.reload();
      await captain.sync();
      await captain.frame.locator('.mh-table').waitFor();
      assert.equal(
        await captain.frame.locator('.mh-throw,.mh-landings').count(),
        0,
      );
      env.report.pilots = {
        pending: 3,
        history: 6,
        final: actual,
        phase: saved.phase,
      };
      env.report.doubleBoarding = {
        positions: [13, 13, 13],
        choices: [3, 2],
        separateSeats: true,
        saved: 2,
      };
    },
  );
  const scene = 'spatial-voyages';
  await withTable(
    env,
    { game, scene, seed: 23882, names: ['远帆', '兰舟', '白帆'] },
    async ({
      open,
      host,
      hostToken,
      view,
      tokens,
      send,
      act,
      committed,
      submissions,
    }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const tokenFor = (id) =>
        tokens.find((token) => view(token).self.seatId === id);
      const actor = () => tokenFor(host().gameView.turnSeat);
      const opening = actor();
      const guest = tokens.find((token) => token !== opening);
      // The first human normally owns the room and is also the opening harbor master.
      await send(hostToken, { type: 'set-owner', seatId: null });
      assert.equal(host().capabilities.control, true);
      assert.equal(view(opening).capabilities.control, false);
      assert.equal(view(guest).capabilities.control, false);
      const play = async (match) => {
        const token = actor();
        const choice = view(token).actions.find(match);
        assert.ok(choice, host().gameView.phase);
        await act(token, choice);
      };
      const admin = await open('host', hostToken, { surface: 'spatial' });
      const player = await open('phone', opening, { surface: 'flat' });
      const observer = await open('desktop', guest, { surface: 'flat' });
      const gamePhase = ({ frame }, phase) =>
        frame.locator(`.mh-table[data-phase=${phase}]`).waitFor();
      const control = ({ frame }, action) =>
        frame.locator(`[data-act=${action}]`);
      const drawing = admin.frame.locator(
        '.mh-view[data-render=stage] [data-frame=ready][data-drawn=yes] canvas[data-renderer]',
      );
      await drawing.waitFor({ timeout: 45000 });
      await gamePhase(player, 'auction');
      assert.equal(
        await player.frame.locator('.mh-view').getAttribute('data-render'),
        'plain',
      );
      assert.equal(
        await player.frame.locator('.tm-pilot-stage,canvas').count(),
        0,
      );
      assert.equal(await admin.frame.locator('[data-wallet-seat]').count(), 0);
      assert.equal(
        await player.frame
          .locator('[data-wallet-seat]')
          .getAttribute('data-wallet-seat'),
        view(opening).self.seatId,
      );
      assert.equal(
        await observer.frame
          .locator('[data-wallet-seat]')
          .getAttribute('data-wallet-seat'),
        view(guest).self.seatId,
      );

      const amount = player.frame.getByRole('spinbutton', { name: '出价金额' });
      // A real touch can be re-targeted to a new button even when React
      // replaced the original. Hold both kinds of offer across a price change.
      const other = tokens.find((t) => t !== opening && t !== guest);
      const session = await player.page.context().newCDPSession(player.page);
      try {
        for (const [key, bidder, price] of [
          ['bid', guest, 1],
          ['exit', other, 2],
        ]) {
          const target = control(player, key);
          const box = await target.boundingBox();
          const n = submissions();
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [
              { x: box.x + box.width / 2, y: box.y + box.height / 2 },
            ],
          });
          await act(
            bidder,
            view(bidder).actions.find(
              (a) => a.type === 'bid' && a.amount === price,
            ),
          );
          await player.sync();
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          });
          await player.measureScreen(() => true);
          assert.equal(
            submissions(),
            n + 1,
            key + ' applied to a different price',
          );
          assert.equal(host().gameView.auction.bid, price);
          assert.deepEqual(host().gameView.auction.passed, []);
        }
      } finally {
        await session.detach();
      }
      await checkBidEntry(player, amount, control(player, 'bid'));
      await amount.fill('4');
      // Another seat bids while the first bidder is still editing.
      const competing = view(guest).actions.find(
        (a) => a.type === 'bid' && a.amount === 5,
      );
      assert(competing);
      await act(guest, competing);
      await player.sync();
      assert.equal(await amount.inputValue(), '4');
      assert.equal(
        await amount.evaluate((el) => el.ownerDocument.activeElement === el),
        true,
      );
      assert(await control(player, 'bid').isDisabled());
      assert.equal(await amount.getAttribute('min'), '6');
      const last = committed();
      const revision = host().revision;
      await amount.fill('40');
      let rejected = submissions();
      await withBlockedSave(env, scene, async () => {
        await control(player, 'bid').tap();
        await player.frame
          .getByRole('alert')
          .filter({ hasText: '未保存，可重试' })
          .waitFor();
        assert.equal(submissions(), rejected + 1);
        assert.equal(host().revision, revision);
        assert.deepEqual(committed(), last);
        assert.match(await control(player, 'bid').textContent(), /40/);
      });
      await player.commit(control(player, 'bid'), { observer: admin });
      rejected = submissions();
      while (host().gameView.phase === 'auction')
        await play((action) => action.type === 'pass');
      assert.ok(submissions() > rejected);
      await Promise.all(
        [admin, player, observer].map((client) => client.sync()),
      );
      await gamePhase(player, 'financing');
      await player.frame.locator('button[data-ticket]').first().tap();
      assert.equal(await control(admin, 'commit-share').count(), 0);
      assert.equal(await control(observer, 'commit-share').count(), 0);
      await player.commit(control(player, 'commit-share'), { observer: admin });

      for (let voyage = 1; voyage <= 5; voyage++) {
        if (voyage > 1)
          while (host().gameView.phase === 'auction')
            await play((action) => action.type === 'pass');
        await play((action) => action.type === 'skip-share');
        await play(
          (action) =>
            action.type === 'setup' &&
            action.cargos.join() === 'silk,ginseng,jade' &&
            action.positions.join() === '3,3,3',
        );
        if (voyage === 1) {
          await player.sync();
          await sampleHarbor(player, 'chart', 'plain');

          assert.equal(actor(), opening);
          const stamp = [host().revision, submissions()];
          await player.page.setViewportSize({ width: 568, height: 320 });
          await sampleHarbor(player, 'chart-short', 'plain');
          await player.frame.locator('[data-choice="silk"]').tap();
          assert(await player.frame.locator('.mh-cost .mh-money').isVisible());
          await player.capture('choose-cargo', () => true);
          await control(player, 'cancel').tap();
          assert.deepEqual([host().revision, submissions()], stamp);
          await player.frame.locator('[data-journal]').tap();
          await play((action) => action.type === 'pass');
          await player.sync();
          const tabs = player.frame.locator('.mh-paper');
          await tabs.waitFor();
          assert(
            await tabs.evaluate(
              (el) =>
                el.querySelector('.mh-paper-body').clientHeight >=
                innerHeight * 0.9,
            ),
          );
          await tabs.getByRole('button', { name: '船队与岗位' }).tap();
          assert.equal(await tabs.locator('.mh-run').count(), 3);
          await player.capture('port-distance', () => ({ width: innerWidth }));
          await tabs.getByRole('button', { name: '合上账册' }).tap();
          await player.page.setViewportSize({ width: 844, height: 390 });
          const fresh = tokens.find((t) => t !== opening && t !== guest);
          if (actor() !== fresh) await play((action) => action.type === 'pass');
          assert.equal(actor(), fresh);
          await delayedFleet(open, fresh, host, submissions);
        }
        while (host().gameView.phase === 'place')
          await play((action) => action.type === 'pass');
        await Promise.all(
          [admin, player, observer].map((client) => client.sync()),
        );
        if (voyage === 5) break;
        await gamePhase(player, 'round-result');
        assert.equal(await control(observer, 'next').count(), 0);
        assert.equal(await control(player, 'replay').count(), 0);
        assert.deepEqual(
          host().gameView.players[view(opening).self.seatId].revealedShares,
          [],
        );
        assert.equal(host().gameView.result.voyage, voyage);
        assert.deepEqual(view(opening).lifecycleActions, []);
        assert.ok(
          view(opening).actions.some(({ type }) => type === 'next-voyage'),
        );
        assert.ok(
          host().lifecycleActions.some(({ type }) => type === 'next-voyage'),
        );
        if (voyage === 1) {
          await player.capture('voyage', () => true);
          await admin.frame
            .locator('.mh-view[data-render=stage] .mh-ledger')
            .waitFor();
          await admin.capture('voyage', () => true);
        }
        if (voyage <= 2) {
          const director = voyage === 1 ? admin : player;
          await director.commit(control(director, 'next'), { observer: admin });
        } else {
          await play((action) => action.type === 'next-voyage');
        }
        assert.equal(host().gameView.voyage, voyage + 1);
        assert.equal(host().gameView.result, null);
      }

      await gamePhase(admin, 'ended');
      await gamePhase(player, 'ended');
      assert.equal(host().gameView.market.silk, 30);
      assert.equal(await control(admin, 'next').count(), 0);
      assert.equal(await control(player, 'next').count(), 0);
      assert.equal(await control(player, 'replay').count(), 0);
      assert.ok(await control(admin, 'replay').isEnabled());
      await control(player, 'ledger').tap();
      const wealth = player.frame.getByRole('dialog', { name: '航次账册' });
      await wealth
        .getByText('现金 + 股份市值 − 每张未赎回抵押股份 ₱15')
        .waitFor();
      assert.equal(
        await wealth.locator('[data-winner=true]').count(),
        host().gameView.winners.length,
      );
      for (const name of ['远帆', '兰舟', '白帆'])
        await wealth.getByText(name, { exact: true }).waitFor();
      env.report.spatialVoyages = {
        voyages: 5,
        unchangedAfterRejectedSave: true,
        observed: ['host', 'phone', 'desktop'],
      };
    },
  );
});
