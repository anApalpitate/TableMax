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
  const market = root.querySelector('.mn-board-market [data-mn-market-board]');
  const marketRect = market?.getBoundingClientRect();
  const viewport = root.ownerDocument.defaultView.innerHeight;
  const boardTop = root
    .querySelector('.mn-player-scroll')
    ?.getBoundingClientRect().top;
  const trayTop = root
    .querySelector('.mn-board-actions')
    ?.getBoundingClientRect().top;
  return {
    horizontal,
    lanes,
    unreadable,
    sea: root.querySelector('.mn-lanes').getBoundingClientRect().toJSON(),
    shore: { color: paint.color, fill: paint.backgroundImage },
    selected: anchor?.getBoundingClientRect().toJSON(),
    confirm: confirm?.getBoundingClientRect().toJSON(),
    viewport,
    visibleBoardRatio:
      boardTop != null && trayTop != null && confirm
        ? (Math.min(trayTop, viewport) - boardTop) / viewport
        : null,
    jumpVisible: !!root.querySelector('.mn-action-link')?.getClientRects()
      .length,
    market: marketRect?.height
      ? {
          scale: [...market.querySelectorAll('.mn-market-scale > span')].map(
            (el) => el.textContent,
          ),
          prices: market.querySelectorAll(
            '.mn-market-track [aria-current=true]',
          ).length,
          stock: market.querySelectorAll('.mn-market-stock').length,
          overlaps: [
            ...root.querySelectorAll('.mn-dock-group, .mn-specialist-group'),
          ]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return (
                Math.min(r.bottom, marketRect.bottom) -
                  Math.max(r.top, marketRect.top) >
                  1 &&
                Math.min(r.right, marketRect.right) -
                  Math.max(r.left, marketRect.left) >
                  1
              );
            })
            .map((el) => el.className),
        }
      : null,
  };
}

async function inspectBoat(details) {
  const visible = await details.evaluate(async (el) => {
    for (let i = 0; i < 4; i++)
      await new Promise((done) => requestAnimationFrame(done));
    const panel = el.getBoundingClientRect();
    const entry = el.querySelector('.mn-survey-entry');
    const close = el.querySelector('.mn-close');
    const confirm = el.ownerDocument
      .querySelector('.mn-confirm')
      ?.getBoundingClientRect();
    const controls = [close, entry].map((n) => {
      const b = n.getBoundingClientRect();
      const center = el.ownerDocument.elementFromPoint(
        b.x + b.width / 2,
        b.y + b.height / 2,
      );
      return {
        width: b.width,
        height: b.height,
        inside:
          b.top >= panel.top &&
          b.bottom <= panel.bottom + 1 &&
          b.left >= panel.left &&
          b.right <= panel.right + 1,
        hit: n.contains(center),
      };
    });
    return {
      controls,
      top: panel.top,
      bottom: panel.bottom,
      limit: Math.min(innerHeight, confirm?.top ?? innerHeight),
      window: innerHeight,
    };
  });
  assert(
    visible.controls.every(
      (c) => c.hit && c.inside && c.width >= 44 && c.height >= 44,
    ) &&
      visible.top >= -1 &&
      visible.bottom <= visible.limit + 1,
    JSON.stringify(visible),
  );
  return visible;
}

async function survey(client, boats) {
  const { page, frame, device } = client;
  const tap = (b) => (device === 'phone' ? b.tap() : b.click());
  if (device === 'phone') {
    await tap(frame.getByRole('button', { name: '菜单', exact: true }));
    await tap(frame.getByRole('button', { name: '观察港湾', exact: true }));
  } else if (device === 'desktop') {
    await frame
      .locator(
        '.mn-lane[data-mn-cargo="ginseng"] .mn-lane-heading .mn-detail-button',
      )
      .click();
    await inspectBoat(frame.locator('.mn-detail-card'));
    await frame.getByRole('button', { name: '观察这条航道' }).click();
  } else await frame.locator('.mn-sail-log').click();
  const surface = frame.locator('.mn-survey-window'),
    home = frame.locator('.mn-survey-home');
  await surface.waitFor();
  if (device === 'desktop')
    assert.equal(
      await frame.locator('.mn-survey-index [aria-pressed=true]').count(),
      1,
    );
  const transform = () =>
    surface.locator('[data-view-transform]').getAttribute('transform');
  const geometry = () =>
    surface.evaluate((el) => {
      const clip = el.getBoundingClientRect();
      return {
        axis: el.dataset.axis,
        contained:
          clip.left >= 0 &&
          clip.right <= innerWidth + 1 &&
          clip.top >= 0 &&
          clip.bottom <= innerHeight + 1,
        boats: [...el.querySelectorAll('[data-observe-cargo]')].map((node) => {
          const r = node.getBoundingClientRect(),
            x = r.left + r.width / 2,
            y = r.top + r.height / 2;
          const label = node.querySelector('span').getBoundingClientRect();
          return {
            cargo: node.dataset.observeCargo,
            caption: node.textContent,
            size: Math.min(r.width, r.height),
            hit: node.contains(el.ownerDocument.elementFromPoint(x, y)),
            labelInside:
              label.left >= clip.left - 1 &&
              label.right <= clip.right + 1 &&
              label.bottom <= clip.bottom + 1 &&
              label.top >= clip.top - 1,
          };
        }),
      };
    });
  await tap(home);
  const original = await transform(),
    info = await geometry();
  assert.equal(info.axis, 'horizontal');
  assert(info.contained, JSON.stringify(info));
  assert.equal(info.boats.length, 3);
  for (const [i, b] of boats.entries()) {
    const marker = info.boats[i];
    assert.equal(marker.cargo, b.cargo);
    assert(
      marker.hit && marker.labelInside && marker.size >= 43.9,
      JSON.stringify(marker),
    );
    assert.equal(
      marker.caption,
      b.destination === 'sea'
        ? b.position === 13
          ? '海上 13 格'
          : b.position + ' 格'
        : (b.destination === 'port' ? '港' : '坞') + 'ABC'[b.destinationIndex],
    );
  }
  await client.capture('harbor', () => true);
  await tap(surface.locator('[data-observe-cargo="ginseng"]'));
  assert.notEqual(await transform(), original);
  await client.capture('closer', () => true);
  await tap(home);
  assert.equal(await transform(), original);
  const box = await surface.boundingBox();
  if (device === 'phone') {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, d) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: d
          ? [1, -1].map((v, i) => ({
              x: box.x + box.width * 0.49 + v * d,
              y: box.y + box.height * 0.58,
              id: i + 1,
            }))
          : [],
      });
    try {
      await touch('touchStart', 25);
      for (const d of [33, 45, 62]) await touch('touchMove', d);
      await touch('touchEnd');
      await frame
        .locator('.mn-survey-tools output')
        .filter({ hasText: /^2[34]\d%$/ })
        .waitFor({ timeout: 2000 });
      assert.notEqual(await transform(), original, 'Multi-touch magnification');
    } finally {
      await cdp.detach();
    }
    await tap(home);
    await page.setViewportSize({ width: 568, height: 320 });
    await client.measureScreen(() => true);
    const compact = await geometry();
    assert(
      compact.contained &&
        compact.boats.length === 3 &&
        compact.boats.every((b) => b.hit && b.labelInside && b.size >= 43.9),
      JSON.stringify(compact),
    );
    await client.capture('lookout-short', () => true);
    await page.setViewportSize({ width: 844, height: 390 });
  } else {
    const x = box.x + box.width * 0.53,
      y = box.y + box.height * 0.35;
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -120);
    await frame
      .locator('.mn-survey-tools output')
      .filter({ hasText: '125%' })
      .waitFor();
    const zoomed = await transform();
    await page.mouse.down();
    await page.mouse.move(x + 38, y + 18, { steps: 5 });
    await page.mouse.up();
    assert.notEqual(await transform(), zoomed);
    await surface.press('Home');
    assert.equal(await transform(), original);
  }
  await frame
    .locator('.mn-overlay--lookout .panel-heading button')
    .last()
    .click();
  await surface.waitFor({ state: 'detached' });
  return info;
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
  // The offline projection check reopens each exact captured frame.
  env.memoryOnly = false;
  const out = env.report;
  out.recipe = { scene, seed, diceSeed, sequence, seat: 5, target };
  out.samples = [];
  out.injected = [];
  const matrix = {
    checks: [{ kind: 'rotation', device: 'phone', width: 390, height: 844 }],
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
      const prepared = async (role, seat) => {
        const started = performance.now();
        const client = await open(role, seat);
        await client.frame.locator('.mn-harbor').waitFor();
        const controls = performance.now() - started;
        const surface = client.frame.locator(
          '[data-table-scene]:not([data-table-scene=pending])',
        );
        await surface.waitFor({ state: 'attached', timeout: 40000 });
        assert.equal(
          await surface.getAttribute('data-table-scene'),
          'ready',
          role,
        );
        (out.loading ??= []).push({
          role,
          controls,
          painted: performance.now() - started,
        });
        return client;
      };
      const admin = await prepared('host');
      const desk = await prepared('desktop', mover);
      const phone = await prepared('phone', mover);
      const capture = async (client, label) => {
        const board = client.frame.locator('.mn-harbor');
        try {
          await board.waitFor();
        } catch (error) {
          out.unmounted = {
            device: client.device,
            label,
            page: new URL(client.page.url()).pathname,
            revision: host().revision,
            roots: await client.frame.locator('body').evaluateAll((nodes) =>
              nodes.map((el) => ({
                children: [...el.querySelectorAll('main,.room-root,section')]
                  .slice(0, 9)
                  .map((node) => node.className),
                canvases: el.querySelectorAll('canvas').length,
                hidden: document.hidden,
                size: el
                  .querySelector('.mn-harbor')
                  ?.getBoundingClientRect()
                  .toJSON(),
                display: getComputedStyle(el.querySelector('.mn-harbor') ?? el)
                  .display,
                visibility: getComputedStyle(
                  el.querySelector('.mn-harbor') ?? el,
                ).visibility,
                stage: el
                  .querySelector('[data-table-scene]')
                  ?.getAttribute('data-table-scene'),
              })),
            ),
          };
          throw error;
        }
        assert.equal(
          await client.frame
            .locator('.mn-screen[data-mn-world] .mn-chart')
            .count(),
          1,
        );
        const visual = await client.capture(label, measure);
        if (client === admin || client === desk) {
          assert.deepEqual(visual.market, {
            scale: ['0', '5', '10', '15', '20', '30'],
            prices: 4,
            stock: 4,
            overlaps: [],
          });
        }
        if (label === 'selected') {
          if (client === phone) {
            assert.equal(
              visual.jumpVisible,
              false,
              'No duplicate jump beside an in-view confirmation',
            );
            out.phoneBoardRatio = visual.visibleBoardRatio;
          }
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
      {
        const ledger = phone.frame.getByRole('button', {
          name: '账本',
          exact: true,
        });
        await ledger.tap();
        const panel = phone.frame.locator('.mn-ledger [data-mn-market-board]');
        await panel.scrollIntoViewIfNeeded();
        out.phoneMarket = await panel.evaluate((board) => {
          const ticks = [...board.querySelectorAll('.mn-market-scale > span')];
          const center = (node) => {
            const r = node.getBoundingClientRect();
            return r.left + r.width / 2;
          };
          return {
            scale: ticks.map((tick) => tick.textContent),
            offsets: [...board.querySelectorAll('.mn-market-row')].map(
              (row) => {
                const marker = row.querySelector('[aria-current=true]');
                return (
                  center(marker) -
                  center(
                    ticks.find(
                      (tick) => tick.textContent === marker.textContent,
                    ),
                  )
                );
              },
            ),
            overflow: board.scrollWidth - board.clientWidth,
          };
        });
        await phone.capture('ledger', measure);
        assert.deepEqual(out.phoneMarket.scale, [
          '0',
          '5',
          '10',
          '15',
          '20',
          '30',
        ]);
        assert.equal(out.phoneMarket.offsets.length, 4);
        assert(
          out.phoneMarket.offsets.every((offset) => Math.abs(offset) < 2),
          JSON.stringify(out.phoneMarket),
        );
        assert(out.phoneMarket.overflow <= 1);
        await phone.page.keyboard.press('Escape');
        await panel.waitFor({ state: 'detached' });
        assert(
          await ledger.evaluate(
            (node) => node.ownerDocument.activeElement === node,
          ),
        );
      }
      {
        const model = admin.frame.locator('.mn-skiff-inspect').first();
        await model.click();
        const details = admin.frame.locator('.mn-detail-card');
        await details
          .getByText(/整船分红池/)
          .first()
          .waitFor();
        out.boatInspection = [await inspectBoat(details)];
        await admin.capture('inspect', measure);
        await admin.page.setViewportSize({ width: 1180, height: 640 });
        out.boatInspection.push(await inspectBoat(details));
        await admin.page.setViewportSize({ width: 1280, height: 720 });
        out.boatInspection.push(await inspectBoat(details));
        await admin.page.keyboard.press('Escape');
        await details.waitFor({ state: 'detached' });
        assert(
          await model.evaluate((el) => el.ownerDocument.activeElement === el),
        );
        await model.press('Enter');
        await details.waitFor();
        await details.locator('.mn-survey-entry').press('Enter');
        const chart = admin.frame.locator('.mn-survey-window');
        await chart.waitFor();
        assert.equal(
          await chart
            .locator('[data-observe-cargo][aria-pressed=true]')
            .getAttribute('data-observe-cargo'),
          'silk',
        );
        await admin.page.keyboard.press('Escape');
        await chart.waitFor({ state: 'detached' });
        assert.equal(host().revision, start);
        if (env.report.joint || process.env.TABLEMAX_SCENE_SWEEP === '1') {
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
              if (row.device === 'desktop' && row.width >= 1920) {
                assert(
                  data.sea.height >= row.info.height * 0.47 &&
                    data.sea.width >= row.info.width * 0.55,
                  JSON.stringify({
                    name: row.name,
                    sea: data.sea,
                    info: row.info,
                  }),
                );
              }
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
      out.observations = { host: await survey(admin, before.boats) };
      assert.equal(host().revision, start);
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
      out.observations.desktop = await survey(desk, before.boats);
      assert.match(await chosen(desk), /人参船2号位/);
      assert.equal(submissions(), count);
      await desk.frame
        .locator('.mn-confirm')
        .getByText('取消', { exact: true })
        .click();
      assert.equal(submissions(), count);
      out.phoneHit = await travelToPoint(phone);
      assert.match(await chosen(phone), /人参船2号位/);
      await capture(phone, 'selected');
      out.observations.phone = await survey(phone, before.boats);
      assert.match(await chosen(phone), /人参船2号位/);
      assert.equal(submissions(), count);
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
      await phone.commit(
        phone.frame.getByRole('button', { name: '确认派遣', exact: true }),
        { observer: admin, revision: start },
      );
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
