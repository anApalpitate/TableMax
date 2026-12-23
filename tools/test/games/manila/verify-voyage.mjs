import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { rules, bot } from '../../../../games/manila/index.ts';
import { RandomSource } from '../../../../packages/platform-core/src/random.ts';
import { verifyTable, withTable, digest } from '../../support/source-table.mjs';

// A reproducible legal dice stream in the isolated service, including retries.
// Only the rule engine rolls and docks. No client is sent the random source.
const diceSeed = 176592,
  seed = 23882;
const game = {
  bot,
  rules: {
    ...rules,
    apply(state, raw, seat, context) {
      const random = new RandomSource(diceSeed);
      for (let i = 0; i < 3 * state.movement; i++) random.next();
      return rules.apply(state, raw, seat, { ...context, random });
    },
  },
};
const scene = 'voyage';
const names = ['远帆', '江阳', '哨兵', '阿兰', '小船长'];
const sequence = [
  'cargo-silk-0',
  'cargo-jade-0',
  'cargo-ginseng-0',
  'port-0',
  'pirate-0',
  'cargo-silk-1',
  'cargo-jade-1',
  'shipyard-0',
  'port-1',
];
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
function inspect(root) {
  const doc = root.ownerDocument;
  const bounds = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  };
  const axis = root.querySelector('.mn-harbor').dataset.mnAxis;
  const lanes = [...root.querySelectorAll('.mn-lane')].map((lane) => {
    const boat = lane.querySelector('.mn-boat');
    const ink = lane.querySelector('.mn-boat picture img');
    const box = bounds(ink);
    const tags = [...lane.querySelectorAll('[data-mn-cell]')];
    const visible = tags.filter((el) => {
      const s = getComputedStyle(el);
      return (
        el.offsetWidth &&
        el.offsetHeight &&
        s.visibility !== 'hidden' &&
        Number(s.opacity) > 0
      );
    });
    const collisions = visible
      .filter((el) => {
        const range = doc.createRange();
        range.selectNodeContents(el);
        const b = range.getBoundingClientRect();
        return (
          b.width &&
          box.x < b.right &&
          box.x + box.w > b.left &&
          box.y < b.bottom &&
          box.y + box.h > b.top
        );
      })
      .map((el) => el.dataset.mnCell);
    return {
      cargo: lane.dataset.mnCargo,
      boat: bounds(boat),
      art: box,
      loaded: ink.naturalWidth > 0,
      position: boat.style.getPropertyValue('--boat-position'),
      state: lane.dataset.mnLaneState,
      dice: bounds(lane.querySelector('.mn-die')),
      track: bounds(lane.querySelector('.mn-track')),
      marks: tags.length,
      numbers: visible.map((el) => el.dataset.mnCell),
      collisions,
    };
  });
  return {
    width: doc.defaultView.innerWidth,
    height: doc.defaultView.innerHeight,
    overflow: doc.documentElement.scrollWidth - doc.defaultView.innerWidth,
    axis,
    lanes,
  };
}

async function record(page, work, directoryName) {
  const client = await page.context().newCDPSession(page);
  const frames = [];
  client.on('Page.screencastFrame', ({ data, sessionId, metadata }) => {
    void client.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    frames.push({
      time: metadata.timestamp,
      bytes: Buffer.from(data, 'base64'),
    });
  });
  await client.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 93,
    everyNthFrame: 1,
  });
  return async () => {
    await client.send('Page.stopScreencast');
    await client.detach();
    const directory = join(work, directoryName);
    await mkdir(directory);
    const shots = [];
    for (const [i, f] of frames.entries()) {
      const name = 'frame-' + i + '.jpg';
      await writeFile(join(directory, name), f.bytes);
      shots.push({
        name,
        ms: Math.round((f.time - frames[0].time) * 1000),
        sha256: digest(f.bytes),
      });
    }
    await writeFile(join(directory, 'frames.json'), JSON.stringify(shots));
    return {
      count: shots.length,
      duration: shots.at(-1)?.ms,
      index: digest(JSON.stringify(shots)),
    };
  };
}

async function trace(client) {
  await client.frame.locator('.mn-screen').evaluate((el) => {
    const frames = [];
    const collisions = new Set();
    el.voyageCollisions = collisions;
    const start = performance.now();
    const sample = (time) => {
      const boats = [...el.querySelectorAll('.mn-boat')].map((n) => {
        const r = n.getBoundingClientRect();
        const hull = n.querySelector('.mn-model');
        const graphic = (hull ?? n).getBoundingClientRect();
        if (hull?.dataset.voyaging === 'true') {
          const ink = hull.querySelector('picture img').getBoundingClientRect();
          for (const cell of n
            .closest('.mn-lane')
            .querySelectorAll('[data-mn-cell]')) {
            const style = getComputedStyle(cell);
            if (
              !cell.offsetWidth ||
              style.visibility === 'hidden' ||
              Number(style.opacity) === 0
            )
              continue;
            const range = el.ownerDocument.createRange();
            range.selectNodeContents(cell);
            const b = range.getBoundingClientRect();
            if (
              b.width &&
              b.left < ink.right &&
              b.right > ink.left &&
              b.top < ink.bottom &&
              b.bottom > ink.top
            )
              collisions.add(n.dataset.mnCargo + ':' + cell.dataset.mnCell);
          }
        }
        return [
          +(r.x + r.width / 2).toFixed(1),
          +(r.y + r.height / 2).toFixed(1),
          n.dataset.mnLocalEffect ?? '',
          +(graphic.x + graphic.width / 2).toFixed(1),
          +(graphic.y + graphic.height / 2).toFixed(1),
          hull?.dataset.voyaging === 'true',
        ];
      });
      frames.push({
        ms: +(time - start).toFixed(2),
        motion: el.dataset.motion,
        boats,
      });
      if (performance.now() - start < 3600) requestAnimationFrame(sample);
    };
    el.trackFrames = frames;
    requestAnimationFrame(sample);
  });
}
async function readTrace(client) {
  const { frames, collisions, reduced } = await client.frame
    .locator('.mn-screen')
    .evaluate((el) => ({
      frames: el.trackFrames,
      collisions: [...el.voyageCollisions],
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    }));
  const gaps = frames
    .slice(1)
    .map((f, i) => f.ms - frames[i].ms)
    .sort((a, b) => a - b);
  return {
    device: client.device,
    collisions,
    reduced,
    frames,
    active: frames.filter((f) => f.motion === 'sail').length,
    p95: gaps[Math.ceil(gaps.length * 0.95) - 1],
    over33: gaps.filter((g) => g > 1000 / 30).length,
    modelPoses: frames[0].boats.map(
      (_, index) =>
        new Set(frames.map((f) => f.boats[index].slice(3, 5).join(' '))).size,
    ),
    poses: frames[0].boats.map(
      (_, index) =>
        new Set(frames.map((f) => f.boats[index].slice(0, 2).join(' '))).size,
    ),
  };
}

function checkTravel(trace) {
  const { device, frames, modelPoses, reduced } = trace;
  assert.deepEqual(trace.collisions, [], device + ' sailing through digits');
  assert.equal(reduced, device === 'phone-reduced');
  const axis = device.startsWith('phone') ? 1 : 0;
  for (const [i, count] of modelPoses.entries()) {
    const moving = frames.filter((f) => f.boats[i][5]);
    if (reduced) {
      assert.equal(moving.length, 0);
      assert.equal(count, 2);
      continue;
    }
    assert(
      moving.length > 2 && count > 2,
      device + ' must show intermediate poses',
    );
    const start = frames[0].boats[i][axis + 3];
    const end = frames.at(-1).boats[i][axis + 3];
    const path = moving.map((f) => f.boats[i][axis + 3]);
    assert(
      Math.abs(path[0] - start) < 2,
      device +
        ' boat ' +
        i +
        ' jumped at departure: ' +
        start +
        ' to ' +
        path[0],
    );
    assert(
      path.some(
        (p) =>
          (p - start) / (end - start) > 0.2 &&
          (p - start) / (end - start) < 0.8,
      ),
      device + ' skipped midcourse',
    );
    assert.equal(frames.at(-1).boats[i][5], false);
    assert(axis === 1 ? end < start : end > start, device + ' wrong direction');
  }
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
      const admin = await open('host'),
        player = await open('desktop', mover),
        phone = await open('phone', tokens[1]),
        still = await open('phone', tokens[2]),
        tablet = await open('phone', tokens[3]);
      still.device = 'phone-reduced';
      tablet.device = 'tablet';
      await tablet.page.setViewportSize({ width: 621, height: 900 });
      await still.page.setViewportSize({ width: 320, height: 640 });
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      await player.page.emulateMedia({ reducedMotion: 'no-preference' });
      await phone.page.emulateMedia({ reducedMotion: 'no-preference' });
      await tablet.page.emulateMedia({ reducedMotion: 'no-preference' });
      const clients = [admin, player, phone, still, tablet];
      report.reduced = still.device;
      const capture = async (c, name) => {
        const result = await c.capture(
          c === still
            ? 'reduced-' + name
            : c === tablet
              ? 'tablet-' + name
              : name,
          inspect,
        );
        assert(result.overflow <= 1);
        assert.equal(
          result.axis,
          c === phone || c === still ? 'vertical' : 'horizontal',
        );
        assert.equal(result.lanes.length, 3);
        for (const lane of result.lanes) {
          assert.equal(lane.marks, 14);
          assert(lane.loaded);
          assert.deepEqual(
            lane.collisions,
            [],
            c.device + ' ' + name + ' ' + lane.cargo,
          );
        }
        return result;
      };
      for (const c of clients) {
        await c.frame.locator('.mn-harbor').waitFor();
        await capture(c, 'before');
      }
      assert.equal(host().gameView.self, null);
      assert(
        host().gameView.seatOrder.every(
          (id) => host().gameView.players[id].revealedShares.length === 0,
        ),
      );
      const space = 'cargo-ginseng-1';
      const target = player.frame.locator(
        '[data-mn-space="' + space + '"] button.mn-space--legal',
      );
      const confirm = player.frame.getByRole('button', {
        name: '确认派遣',
        exact: true,
      });
      const rev = host().revision;
      await target.click();
      await confirm.waitFor();
      await capture(player, 'draft');
      assert.equal(host().revision, rev);
      assert.equal(
        await player.frame.locator('[data-motion="sail"]').count(),
        0,
      );
      await player.frame
        .locator('.mn-confirm')
        .getByText('取消', { exact: true })
        .click();
      assert.equal(host().revision, rev);
      await target.click();
      const disk = new DatabaseSync(join(env.work, scene, 'room.sqlite'));
      try {
        disk.exec(
          "CREATE TRIGGER stop_roll BEFORE UPDATE OF data ON saves BEGIN SELECT RAISE(ABORT,'fixture write rejection'); END",
        );
        await confirm.click();
        await player.frame.getByText(/操作未确认保存/).waitFor();
        assert.deepEqual(committed(), before);
        for (const c of clients)
          assert.equal(
            await c.frame.locator('[data-motion="sail"]').count(),
            0,
          );
        await capture(player, 'rejected');
        disk.exec('DROP TRIGGER stop_roll');
      } finally {
        disk.close();
      }
      if (!(await confirm.isVisible())) await target.click();
      await confirm.waitFor();
      const finish = await record(admin.page, env.work, 'public-film');
      const finishPhone = await record(phone.page, env.work, 'phone-film');
      await Promise.all(clients.map(trace));
      await admin.page.waitForTimeout(250);
      const start = performance.now();
      await confirm.click();
      await admin.frame
        .locator('.room-root[data-room-revision="' + (rev + 1) + '"]')
        .waitFor();
      report.commandToHostMs = performance.now() - start;
      await Promise.all(clients.map((c) => c.sync()));
      await admin.page.waitForTimeout(2010);
      report.film = await finish();
      report.phoneFilm = await finishPhone();
      report.trace = await Promise.all(clients.map(readTrace));
      for (const sample of report.trace) checkTravel(sample);
      const after = committed();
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
      for (const c of clients) await capture(c, 'arrived');
      const boarded = player.frame.locator('[data-manila-drop="board:jade"]');
      await boarded.waitFor();
      await boarded.click();
      await player.frame.locator('.mn-confirm').waitFor();
      assert.equal(host().revision, rev + 1);
      await player.frame
        .locator('.mn-confirm')
        .getByText('取消', { exact: true })
        .click();
      await player.page.reload();
      await player.sync();
      await player.frame.locator('.mn-harbor').waitFor();
      assert.equal(
        await player.frame
          .locator('[data-motion="sail"],[data-mn-local-effect~="wake"]')
          .count(),
        0,
      );
      const checkpointId = host().history.at(-1).id;
      await send(hostToken, { type: 'rollback', checkpointId });
      await admin.sync();
      assert.deepEqual(committed(), before);
      assert.equal(
        await admin.frame
          .locator('[data-motion="sail"],[data-mn-local-effect~="wake"]')
          .count(),
        0,
      );
      report.restored = true;
    },
  );
});
