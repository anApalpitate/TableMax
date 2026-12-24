import assert from 'node:assert/strict';
import { renderPreview } from '../../support/scene-preview.mjs';
import {
  verifyTable,
  withTable,
  checkPhoneRotation,
} from '../../support/source-table.mjs';
import { probeScene, outerPoint } from '../../support/scene-probe.mjs';
import { names, sequence, seed, voyageGame } from './voyage-fixture.mjs';

const scene = 'projection';
const diceSeed = 176592;
const target = 'cargo-ginseng-1';
const button = '[data-mn-space="' + target + '"] button.mn-space--legal';
const hits = [
  {
    id: 'hold',
    selector: button,
    stage: '.mn-lane[data-mn-cargo="ginseng"]',
    hit: true,
    minTarget: 44,
  },
];
const laneSpecs = ['silk', 'jade', 'ginseng'].map((cargo) => ({
  id: cargo,
  selector: '[data-mn-cargo="' + cargo + '"] .mn-boat',
  stage: '[data-mn-cargo="' + cargo + '"] .mn-track',
}));

function measure(root) {
  const horizontal =
    root.querySelector('.mn-harbor').dataset.mnAxis === 'horizontal';
  const lanes = [...root.querySelectorAll('.mn-lane')].map((lane) => {
    const current = lane.querySelector('.mn-cell-current');
    const rail = lane.querySelector('.mn-track').getBoundingClientRect();
    const boat = lane.querySelector('.mn-boat').getBoundingClientRect();
    const center = horizontal
      ? boat.left + boat.width / 2
      : boat.top + boat.height / 2;
    const fromStart = horizontal ? center - rail.left : rail.bottom - center;
    return {
      cargo: lane.dataset.mnCargo,
      cell: Number(current.dataset.mnCell),
      position: (fromStart / (horizontal ? rail.width : rail.height)) * 13,
    };
  });
  return { horizontal, lanes };
}

async function travelToPoint(client) {
  const element = client.frame.locator(button);
  await element.evaluate((el) =>
    el.scrollIntoView({
      block: 'center',
      inline: 'center',
      behavior: 'instant',
    }),
  );
  const hit = await probeScene(client, hits);
  assert.deepEqual(hit.issues, [], JSON.stringify(hit));
  const point = outerPoint(hit, 'hold');
  if (client.device === 'phone')
    await client.page.touchscreen.tap(point.x, point.y);
  else await client.page.mouse.click(point.x, point.y);
  await client.frame.locator('.mn-confirm').waitFor();
  return hit;
}

async function inject(client, output) {
  const reference = await probeScene(client, hits);
  assert.deepEqual(reference.issues, []);
  const element = client.frame.locator(button);
  const observe = async (name, expectation, recipe = hits) => {
    const sample = await probeScene(client, recipe);
    output.push({ name, issues: sample.issues });
    assert.deepEqual(
      sample.issues,
      [{ id: 'hold', reason: expectation }],
      name,
    );
  };
  // The printed cargo and target are captured independently. Move only the
  // sampled point to an adjacent slot, leaving the actual action untouched.
  await observe('stale-offset', 'wrong-coordinate', [
    { ...hits[0], offset: { x: -reference.anchors[0].rect.width, y: 0 } },
  ]);
  try {
    await element.evaluate((el) => {
      const doc = el.ownerDocument;
      const b = el.getBoundingClientRect();
      const obstacle = doc.createElement('button');
      obstacle.id = 'fixture-obstacle';
      Object.assign(obstacle.style, {
        position: 'fixed',
        left: b.left + 'px',
        top: b.top + 'px',
        width: b.width + 'px',
        height: b.height + 'px',
        zIndex: '2147483646',
        opacity: '0.01',
      });
      doc.querySelector('.room-root').append(obstacle);
    });
    await observe('covered', 'occluded');
    await observe('other-target', 'wrong-target', [
      ...hits,
      { id: 'neighbor', selector: '#fixture-obstacle' },
    ]);
  } finally {
    await client.frame
      .locator('#fixture-obstacle')
      .evaluateAll((nodes) => nodes.forEach((n) => n.remove()));
  }
  assert.deepEqual((await probeScene(client, hits)).issues, []);
}

await verifyTable('manila', async (env) => {
  const out = env.report;
  out.recipe = { scene, seed, diceSeed, sequence, seat: 5, target };
  out.samples = [];
  out.injected = [];
  const matrix = {
    checks: [{ kind: 'rotation', device: 'phone', width: 844, height: 390 }],
    rows: [],
  };
  await withTable(
    { ...env, matrix },
    { game: voyageGame(diceSeed), scene, seed, names },
    async ({
      open,
      act,
      host,
      send,
      hostToken,
      tokens,
      view,
      submissions,
      committed,
      retryLast,
    }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const actor = () => tokens.find((t) => view(t).actions.length);
      const play = async (test) => {
        const player = actor();
        const action = view(player).actions.find(test);
        assert(action, 'No legal action for ' + host().gameView.phase);
        await act(player, action);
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
      for (const id of sequence)
        await play((a) => a.type === 'place' && a.space === id);
      const mover = actor();
      assert.equal(mover, tokens[4]);
      const expected = view(mover).actions.find(
        (a) => a.type === 'place' && a.space === target,
      );
      assert(expected);
      const before = committed();
      const start = host().revision;
      assert.equal(host().gameView.self, null);
      const admin = await open('host'),
        desk = await open('desktop', mover),
        phone = await open('phone', mover);
      const capture = async (client, label) => {
        await client.frame.locator('.mn-harbor').waitFor();
        const visual = await client.capture(label, measure);
        const sample = await probeScene(client, laneSpecs);
        out.samples.push({
          name: out.captures.at(-1).name,
          device: client.device,
          label,
          revision: host().revision,
          ...sample,
        });
        assert.deepEqual(sample.issues, []);
        assert.equal(visual.lanes.length, 3);
        for (const lane of visual.lanes) {
          const rule = before.boats.find((boat) => boat.cargo === lane.cargo);
          assert.equal(lane.cell, rule.position);
          assert(
            Math.abs(lane.position - rule.position) < 0.1,
            JSON.stringify(lane),
          );
        }
      };
      for (const c of [admin, desk, phone]) await capture(c, 'decision');
      const shifted = admin.frame.locator('.mn-boat[data-mn-cargo="silk"]');
      const drift = async () =>
        Math.abs(
          (await admin.measureScreen(measure)).lanes[0].position -
            before.boats[0].position,
        );
      try {
        await shifted.evaluate((el) =>
          el.style.setProperty('left', '50%', 'important'),
        );
        const error = await drift();
        assert.ok(
          error > 1,
          'Deliberate one-step displacement escaped the position oracle',
        );
        out.injected.push({ name: 'wrong-landing', errorInCells: error });
      } finally {
        await shifted.evaluate((el) => el.style.removeProperty('left'));
      }
      assert.ok((await drift()) < 0.1);
      await inject(desk, out.injected);
      const count = submissions();
      const chosen = async (c) =>
        c.frame.locator('.mn-confirm-description').innerText();
      out.desktopHit = await travelToPoint(desk);
      assert.match(await chosen(desk), /人参船2号位/);
      await capture(desk, 'selected');
      await desk.frame
        .locator('.mn-confirm')
        .getByText('取消', { exact: true })
        .click();
      assert.equal(submissions(), count);
      out.phoneHit = await travelToPoint(phone);
      assert.match(await chosen(phone), /人参船2号位/);
      await capture(phone, 'selected');
      out.rotation = await checkPhoneRotation(
        { ...env, matrix },
        scene,
        phone,
        submissions,
        () => chosen(phone),
      );
      await phone.frame
        .locator('.mn-confirm')
        .getByText('取消', { exact: true })
        .tap();
      assert.equal(submissions(), count);
      out.restoredHit = await travelToPoint(phone);
      assert.match(await chosen(phone), /人参船2号位/);
      await phone.frame
        .getByRole('button', { name: '确认派遣', exact: true })
        .tap();
      await admin.frame
        .locator('.room-root[data-room-revision="' + (start + 1) + '"]')
        .waitFor();
      assert.equal(submissions(), count + 1);
      await retryLast(mover, expected);
      assert.equal(host().revision, start + 1);
      assert.equal(committed().movement, 2);
      out.saved = { revision: host().revision, target, duplicates: 0 };
    },
  );
  out.preview = await renderPreview(
    env,
    {
      name: '马尼拉 · 航道与派遣',
      decision: '选择岗位',
      selected: '确认派遣前',
    },
    { silk: '丝绸', jade: '翡翠', ginseng: '人参' },
  );
});
