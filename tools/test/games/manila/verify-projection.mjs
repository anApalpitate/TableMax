import assert from 'node:assert/strict';
import { renderPreview } from '../../support/scene-preview.mjs';
import { sweepScene } from '../../support/scene-sweep.mjs';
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
  const label = root.querySelector('.mn-dock-group .mn-detail-button');
  const ticks = [
    ...root.querySelectorAll('.mn-track-cells [data-mn-cell]'),
  ].filter((el) => {
    const box = el.getBoundingClientRect();
    return (
      box.width && box.height && getComputedStyle(el).visibility === 'visible'
    );
  });
  const unreadable = ticks
    .filter((el) => {
      const range = root.ownerDocument.createRange();
      range.selectNodeContents(el);
      return (
        range.getBoundingClientRect().width >
        el.getBoundingClientRect().width + 0.5
      );
    })
    .map((el) => el.dataset.mnCell);
  const paint = getComputedStyle(label);
  const anchor = root.querySelector('.mn-space--legal[aria-pressed="true"]');
  const confirm = root.querySelector('.mn-confirm');
  return {
    horizontal,
    lanes,
    unreadable,
    shore: { color: paint.color, fill: paint.backgroundImage },
    selected: anchor?.getBoundingClientRect().toJSON(),
    confirm: confirm?.getBoundingClientRect().toJSON(),
    viewport: root.ownerDocument.defaultView.innerHeight,
  };
}

async function travelToPoint(client) {
  const element = client.frame.locator(button);
  await element.evaluate((el) => {
    const owner = el.closest('.mn-player-scroll');
    const box = owner.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    if (rect.bottom > box.bottom || rect.top < box.top)
      owner.scrollTop += rect.top - box.top - (box.height - rect.height) / 2;
  });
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
        assert.equal(
          await client.frame
            .locator('.mn-screen[data-mn-world] .mn-chart')
            .count(),
          out.web.candidate ? 1 : 0,
        );
        const visual = await client.capture(label, measure);
        if (label === 'selected' && out.web.candidate) {
          assert.ok(visual.selected && visual.confirm);
          assert.ok(
            visual.selected.bottom <= visual.confirm.top + 1,
            JSON.stringify(visual),
          );
          assert.ok(
            visual.confirm.bottom <= visual.viewport + 1,
            JSON.stringify(visual),
          );
        }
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
      if (out.web.candidate) {
        const model = admin.frame.locator('.mn-skiff-inspect').first();
        await model.click();
        const details = admin.frame.locator('.mn-detail-card');
        await details
          .getByText(/整船分红池/)
          .first()
          .waitFor();
        await admin.capture('inspect', measure);
        await admin.page.keyboard.press('Escape');
        await details.waitFor({ state: 'detached' });
        assert.equal(host().revision, start);
        if (process.env.TABLEMAX_SCENE_SWEEP === '1') {
          await sweepScene(env, [admin, desk, phone], {
            label: 'extent',
            measure,
            skipFull: true,
            risks: [
              '390x660',
              '2560x1440',
              '2560x1600',
              '3440x1440',
              '3840x2160',
            ],
            boundary: [
              'phone:620x900',
              'phone:621x900',
              'host:1179x720',
              'host:1180x720',
            ],
            check(data, row) {
              assert.deepEqual(data.unreadable, [], row.name);
              assert.deepEqual(row.info.small, [], row.name);
              assert.equal(data.lanes.length, 3);
              assert.equal(
                data.horizontal,
                row.device !== 'phone' || row.info.width > 620,
              );
              for (const lane of data.lanes) {
                const position = before.boats.find(
                  (b) => b.cargo === lane.cargo,
                ).position;
                assert.equal(lane.cell, position);
                assert.ok(
                  Math.abs(lane.position - position) < 0.1,
                  JSON.stringify(lane),
                );
              }
            },
          });
        }
      }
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
