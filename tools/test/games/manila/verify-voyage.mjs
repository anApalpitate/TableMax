import assert from 'node:assert/strict';
import { withBlockedSave } from '../../support/blocked-save.mjs';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { paintedTable } from '../../support/table-scene.mjs';
import { seed, names, sequence, voyageGame } from './voyage-fixture.mjs';
const scene = 'voyage',
  diceSeed = 176592,
  game = voyageGame(diceSeed);
const position = (state) =>
  state.boats.map(
    ({ cargo, position, destination, destinationIndex, crew }) => ({
      cargo,
      position,
      destination,
      destinationIndex,
      passengers: crew.length,
    }),
  );
// Read the current scene and the actual projected course. The old HTML
// board is absent when a release supplies a Godot table.
async function chart(c, label) {
  await c.frame
    .locator('.mh-view[data-render=stage] canvas[data-renderer]')
    .waitFor();
  const lanes = await c.capture(label, (root) => {
    const doc = root.ownerDocument;
    return [...root.querySelectorAll('.mh-lane,.mh-boarding')].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        name: el.dataset.spot,
        position: el.querySelector('.mh-distance')?.textContent,
        visible:
          r.width > 0 &&
          r.height > 0 &&
          r.left >= -1 &&
          r.right <= innerWidth + 1 &&
          r.top >= -1 &&
          r.bottom <= innerHeight + 1,
        overflow: doc.documentElement.scrollWidth - innerWidth,
        stale: el.querySelectorAll('.mh-die').length,
      };
    });
  });
  assert.equal(lanes.length, 3);
  for (const l of lanes)
    assert(l.visible && l.overflow <= 1 && !l.stale, JSON.stringify(lanes));
  return lanes;
}
async function startTrace(c) {
  return c.frame.evaluateHandle(() => {
    const frames = [];
    const start = performance.now();
    let id;
    function sample() {
      const roll = document.querySelector('.mh-throw');
      const scene = document.querySelector('.mh-table');
      const boats = Array.from(
        roll?.querySelectorAll('.mh-crossing i') ?? [],
        (el) => {
          const line = el.parentElement.getBoundingClientRect();
          const hull = el.getBoundingClientRect();
          const digit =
            el.parentElement.nextElementSibling.getBoundingClientRect();
          const die =
            el.parentElement.previousElementSibling.getBoundingClientRect();
          return {
            x: (hull.x - line.x) / (line.width - hull.width),
            loaded:
              !!el.querySelector('svg') && hull.width > 0 && hull.height > 0,
            overlaps:
              hull.bottom > digit.top + 1 ||
              (hull.top < die.bottom - 1 &&
                getComputedStyle(el.parentElement.previousElementSibling)
                  .transform === 'none'),
          };
        },
      );
      frames.push({
        ms: Math.round(performance.now() - start),
        phase: scene?.dataset.phase,
        boats,
        faces: Array.from(roll?.querySelectorAll('.mh-die') ?? [], (n) =>
          n.getAttribute('aria-label'),
        ),
        arrival: !!document.querySelector('.mh-landings'),
      });
      id = requestAnimationFrame(sample);
    }
    sample();
    return () => {
      cancelAnimationFrame(id);
      return frames;
    };
  });
}
async function checkTravel(c, stop, before, after) {
  const frames = await stop.evaluate((done) => done());
  await stop.dispose();
  const motion = frames.filter((f) => f.boats.length);
  assert.equal(frames[0].phase, 'place');
  assert.equal(frames.at(-1).phase, 'board');
  const arrival = frames.find((f) => f.arrival);
  if (c.device === 'phone-reduced') {
    assert.equal(motion.length, 0);
    assert(!arrival);
  } else {
    assert(
      motion.length > 2 && arrival && arrival.ms > motion.at(-1).ms,
      c.device + ' roll before arrival',
    );
    for (const f of motion) {
      assert.equal(f.boats.length, 3);
      assert(
        f.boats.every((b) => b.loaded && !b.overlaps),
        JSON.stringify(f),
      );
      assert.deepEqual(
        f.faces,
        after.boats.map(
          (b, i) =>
            ['丝绸', '翡翠', '人参'][i] +
            '，' +
            after.dice[1].values[b.cargo] +
            ' 点',
        ),
      );
    }
    for (const [i, b] of before.boats.entries()) {
      const path = motion.map((f) => f.boats[i].x * 14);
      const end = after.boats[i].position;
      assert(
        Math.abs(path[0] - b.position) < 0.05 &&
          Math.abs(path.at(-1) - end) < 0.05,
        JSON.stringify(path),
      );
      assert(
        end > b.position &&
          new Set(path).size > 2 &&
          path.some(
            (x) => Math.abs((x - b.position) / (end - b.position) - 0.5) < 0.3,
          ),
        c.device + ' skipped midcourse',
      );
    }
  }
  return {
    device: c.device,
    frames: frames.length,
    rolling: motion.length,
    arrival: arrival?.ms,
  };
}

await verifyTable('manila', async (env) => {
  const report = env.report;
  report.recipe = { seed, diceSeed, sequence };
  await withTable(
    env,
    { game, scene, seed, names },
    async ({ open, act, view, host, hostToken, send, committed, tokens }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const actor = () => tokens.find((token) => view(token).actions.length);
      const doAction = async (predicate) => {
        const seat = actor();
        const a = view(seat).actions.find(predicate);
        assert(a, host().gameView.phase + ' lacks action');
        await act(seat, a);
      };
      await doAction((a) => a.type === 'bid' && a.amount === 1);
      while (host().gameView.phase === 'auction')
        await doAction((a) => a.type === 'pass');
      await doAction((a) => a.type === 'skip-share');
      await doAction(
        (a) =>
          a.type === 'setup' &&
          a.cargos.join(',') === 'silk,jade,ginseng' &&
          a.positions.join(',') === '5,3,1',
      );
      for (const id of sequence)
        await doAction((a) => a.type === 'place' && a.space === id);
      const before = committed();
      report.before = position(before);
      assert.deepEqual(
        before.boats.map((b) => b.position),
        [9, 8, 3],
      );
      assert.equal(before.movement, 1);
      const mover = actor();
      assert.equal(mover, tokens[4]);
      const ready = (role, seat) =>
        paintedTable(report, open, role, seat, '.mh-table');
      const admin = await ready('host'),
        player = await ready('desktop', mover),
        phone = await ready('phone', tokens[1]),
        still = await ready('phone', tokens[2]),
        tablet = await ready('phone', tokens[3]);
      still.device = 'phone-reduced';
      tablet.device = 'tablet';
      await tablet.page.setViewportSize({ width: 900, height: 621 });
      await still.page.setViewportSize({ width: 740, height: 360 });
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      await player.page.emulateMedia({ reducedMotion: 'no-preference' });
      await phone.page.emulateMedia({ reducedMotion: 'no-preference' });
      await tablet.page.emulateMedia({ reducedMotion: 'no-preference' });
      const clients = [admin, player, phone, still, tablet];
      report.reduced = still.device;
      for (const c of clients) {
        const lanes = await chart(c, 'before');
        assert.deepEqual(
          lanes.map((l) => Number(l.position)),
          [9, 8, 3],
        );
        await c.frame.locator('[data-journal]').click();
        await c.frame.getByRole('button', { name: '船队与岗位' }).click();
        const tracks = c.frame.locator('.mh-run');
        assert.deepEqual(
          await tracks.evaluateAll((rows) =>
            rows.map((row) => [
              row.querySelectorAll('i').length,
              row.querySelectorAll('i[data-sailed=true]').length,
            ]),
          ),
          [
            [14, 9],
            [14, 8],
            [14, 3],
          ],
        );
        await c.frame.getByRole('button', { name: '合上账册' }).click();
      }
      assert.equal(host().gameView.self, null);
      assert(
        host().gameView.seatOrder.every(
          (id) => host().gameView.players[id].revealedShares.length === 0,
        ),
      );
      const target = player.frame.locator('[data-choice=ginseng]');
      const confirm = player.frame.locator('[data-act=confirm]');
      const cancel = player.frame.locator('[data-act=cancel]');
      const effect = '.mh-throw,.mh-landings';
      const rev = host().revision;
      await target.click();
      await confirm.waitFor();
      await chart(player, 'draft');
      assert.equal(host().revision, rev);
      assert.equal(await player.frame.locator(effect).count(), 0);
      await cancel.click();
      assert.equal(host().revision, rev);
      await target.click();
      await withBlockedSave(env, scene, async () => {
        await confirm.click();
        await player.frame.getByText('未保存，可重试').waitFor();
        assert.deepEqual(committed(), before);
        for (const c of clients)
          assert.equal(await c.frame.locator(effect).count(), 0);
        await chart(player, 'rejected');
      });
      await confirm.waitFor();
      const traces = await Promise.all(clients.map(startTrace));
      const start = performance.now();
      await confirm.click();
      await admin.frame
        .locator('.room-root[data-room-revision="' + (rev + 1) + '"]')
        .waitFor();
      report.commandToHostMs = performance.now() - start;
      await Promise.all(clients.map((c) => c.sync()));
      const after = committed();
      await Promise.all(
        clients.map(async (c) => {
          await c.frame.locator('.mh-table[data-phase=board]').waitFor();
          await c.frame.locator(effect).first().waitFor({ state: 'detached' });
          await c.measureScreen(() => true);
        }),
      );
      report.trace = await Promise.all(
        clients.map((c, i) => checkTravel(c, traces[i], before, after)),
      );
      report.after = position(after);
      report.dice = after.dice;
      assert.equal(host().revision, rev + 1);
      assert.deepEqual(
        after.boats.map((b) => b.position),
        [14, 13, 7],
      );
      assert.deepEqual(
        after.boats.map((b) => b.destination),
        ['port', 'sea', 'sea'],
      );
      assert.equal(after.boats[0].destinationIndex, 0);
      assert.equal(after.phase, 'board');
      for (const token of tokens)
        assert.deepEqual(position(view(token).gameView), report.after);
      for (const c of clients) await chart(c, 'arrived');
      const boarded = player.frame.locator('[data-choice=jade]');
      await boarded.waitFor();
      await boarded.click();
      await confirm.waitFor();
      assert.equal(host().revision, rev + 1);
      await cancel.click();
      await player.page.reload();
      await player.sync();
      await player.frame.locator('.mh-table').waitFor();
      assert.equal(await player.frame.locator(effect).count(), 0);
      const checkpointId = host().history.at(-1).id;
      await send(hostToken, { type: 'rollback', checkpointId });
      await admin.sync();
      assert.deepEqual(committed(), before);
      assert.equal(await admin.frame.locator(effect).count(), 0);
      report.restored = true;
    },
  );
});
