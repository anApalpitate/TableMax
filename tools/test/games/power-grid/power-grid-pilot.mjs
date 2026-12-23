import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { captureBrowserScreenshot } from '../../support/screenshots.mjs';
import { checkScene, describe } from './power-grid-scene.mjs';

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

export function readPilot(task, source) {
  assert.match(source, /^[a-z0-9-]+$/);
  const origin = join(
    'artifacts/maintenance',
    task.slice(4),
    source,
    'report.json',
  );
  const previous = JSON.parse(readFileSync(origin, 'utf8'));
  assert.equal(previous.result, 'passed');
  assert.equal(previous.summary.passed, 3);
  const fixedInputs = previous.inputs.filter(
    ({ path }) =>
      /^games\/power-grid\/(bot|data|rules)\//.test(path) ||
      /^packages\/(platform-core|game-sdk|protocol)\/src\//.test(path) ||
      path === 'tools/test/games/power-grid/power-grid-scene.mjs' ||
      path === 'tools/test/fixtures/prepare-public-screen-retirement.ts',
  );
  assert(
    fixedInputs.some(
      (item) => item.path === 'games/power-grid/bot/test-fixtures.ts',
    ),
  );
  for (const input of fixedInputs) {
    assert.match(input.path, /^[a-zA-Z0-9_./-]+$/);
    assert(!input.path.includes('..'));
    assert.equal(
      sha(readFileSync(input.path)),
      input.sha256,
      'Rebuild scene after input change: ' + input.path,
    );
  }
  const baseline = previous.scene.baseline;
  const path = join(task, source, 'legal-pg-pilot.json');
  const raw = readFileSync(path);
  assert.equal(sha(raw), previous.fixture.sha256, 'Different fixture');
  const fixture = JSON.parse(raw);
  const dense = checkScene(fixture, baseline);
  return { origin, raw, fixture, dense, baseline, fixedInputs };
}

export function loadPilot(task, source, rules, report) {
  const { origin, raw, fixture, dense, baseline, fixedInputs } = readPilot(
    task,
    source,
  );
  const path = join(task, source, 'legal-pg-pilot.json');
  for (const input of fixedInputs) report.inputs[input.path] = input.sha256;
  const isolated = JSON.parse(
    readFileSync(join(task, source, 'isolated-scene.json'), 'utf8'),
  );
  assert.deepEqual(describe(rules, baseline.seats, isolated), baseline);
  // Reject incomparable views, even when the seed and seat count match.
  for (const change of [
    (copy) => {
      copy.playing.player.self.seatId = baseline.seats[1];
    },
    (copy) => {
      copy.playing.player.gameView.buildOptions.find(
        (o) => o.cityId === baseline.target.cityId,
      ).cityId = 'different';
    },
    (copy) => {
      copy.stateSha256 = 'different';
    },
    (copy) => {
      copy.playing.host.gameView.self = copy.playing.player.gameView.self;
    },
  ]) {
    const copy = structuredClone(fixture);
    change(copy.games['power-grid-dense']);
    assert.throws(() => checkScene(copy, baseline), assert.AssertionError);
  }
  const { seats, target, actor } = baseline;
  let { state, seed } = isolated;
  const random = {
    next() {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) / 4294967296;
    },
  };
  const advance = (action) => {
    state = rules.apply(state, action, rules.decisions(state)[0].seatId, {
      seats,
      random,
    }).state;
    rules.validateState(state, seats);
  };
  const host = () => ({ publicGame: rules.project(state, { role: 'public' }) });
  advance({ type: 'build', cityId: target.cityId });
  assert.equal(state.players[actor].cash, dense.game.self.cash - target.cost);
  for (let i = 0; i < 6 && state.phase === 'building'; i++)
    advance({ type: 'finish' });
  const ready = host();
  assert.equal(state.phase, 'powering');
  const operator = state.actor;
  const action = rules
    .legalActions(state, operator)
    .find((a) => a.type === 'run');
  assert(action);
  advance(action);
  const run = host();
  advance({ type: 'finish', cities: 1 });
  const supply = host();
  assert.equal(supply.publicGame.players[operator].powered, 1);
  report.scene = {
    origin,
    sha256: sha(raw),
    baseline,
    negativeControls: 4,
    operator,
    action,
  };
  report.fixtureSource = path;
  return {
    regions: { ...dense, playing: fixture.games['power-grid-dense'].playing },
    ready,
    run,
    supply,
  };
}

// Measure the product's DOM response at a frame boundary. The change event,
// saved view and feedback originate in this fixture, excluding transport time.
export async function profilePilot(page, fixtures, report) {
  const { target } = report.scene.baseline;
  report.rendering = [];
  for (const [layout, width, height] of [
    ['P', 390, 844],
    ['L', 1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      ({ layout, view }) => {
        document.documentElement.dataset.playerDisplay =
          layout === 'L' ? 'wide' : 'portrait';
        window.mountPilot('player', view);
      },
      { layout, view: fixtures.regions.playing.player },
    );
    await page.waitForSelector('.pg-build-controls select');
    await page.waitForTimeout(450);
    const timing = await page.evaluate(async (city) => {
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const selection = document.querySelector('.pg-build-controls select');
      const durations = [],
        intervals = [];
      const measure = async (act, condition) => {
        await frame();
        const start = performance.now();
        act();
        for (let i = 0; i < 90; i++) {
          await frame();
          if (condition()) return performance.now() - start;
        }
        throw Error('No visual response');
      };
      const select = () => {
        selection.value = city;
        selection.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const preview = () =>
        document.querySelector('.pg-build-preview .pg-primary');
      const reset = () =>
        document.querySelector('.pg-build-preview [type="button"]').click();
      for (let i = 0; i < 9; i++) {
        const elapsed = await measure(select, preview);
        if (i > 0) durations.push(elapsed);
        await frame();
        reset();
        await frame();
      }
      const map = document.querySelector(
        '.pg-phone-page:not([hidden]) svg.pg-map',
      );
      const box = map.parentElement.getBoundingClientRect();
      let last = await frame();
      for (let i = 0; i < 75; i++) {
        if (i % 15 === 0)
          map.dispatchEvent(
            new WheelEvent('wheel', {
              bubbles: true,
              cancelable: true,
              clientX: box.x + box.width / 2,
              clientY: box.y + box.height / 2,
              deltaY: i % 30 === 0 ? -200 : 200,
            }),
          );
        const next = await frame();
        intervals.push(next - last);
        last = next;
      }
      return { durations, intervals };
    }, target.cityId);
    assert.deepEqual(await page.evaluate(() => window.__commands), []);
    report.rendering.push({ layout, width, height, ...timing });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => window.setFixture('ready', 'host'));
  await page.waitForTimeout(375);
  report.savedToEffect = await page.evaluate(async () => {
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    const latencies = [];
    for (let i = 0; i < 9; i++) {
      window.changeFixture('ready');
      await frame();
      await frame();
      const start = performance.now();
      window.changeSavedFixture('run', i + 5);
      const selector = '[data-power-grid-theme="run"]';
      for (let n = 0; n < 90; n++) {
        await frame();
        if (document.querySelector(selector)) break;
      }
      if (!document.querySelector(selector))
        throw Error('Missing saved effect');
      if (i > 0) latencies.push(performance.now() - start);
      window.setFixture('ready', 'host');
      await frame();
      await frame();
    }
    return latencies;
  });
}

async function verifyDirect(page, room, layout, shot, report) {
  const map = page.locator('.pg-map-panel:visible').first();
  const target = report.scene.baseline.target;
  const list = page.locator('.pg-build-controls select');
  const node = (id) => map.locator('[data-city="' + id + '"]');
  const selected = node(target.cityId);
  const available = room.actions
    .filter((a) => a.type === 'build')
    .map((a) => a.cityId);
  const marked = await map
    .locator('[data-buildable]')
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.city));
  assert.deepEqual(marked, available);
  assert.equal(await map.locator('[data-map-edge]').count(), 83);
  assert.equal(await map.locator('[data-city]').count(), 42);
  const verifyPrice = async () => {
    const path = target.path;
    const charge = map.locator('[data-charge]');
    assert.equal(await charge.count(), 1);
    const direction = await charge.getAttribute('data-map-edge');
    assert([path.join(':'), [...path].reverse().join(':')].includes(direction));
    assert.equal(
      Number(await charge.getAttribute('data-rate')),
      target.connectionCost,
    );
    assert.equal(await list.inputValue(), target.cityId);
    assert.equal(
      await page.locator('.pg-build-link strong').textContent(),
      '杜塞尔多夫 → 科隆',
    );
    await map
      .locator('[data-tariff="' + direction + '"] text')
      .waitFor({ timeout: 2500 });
    const visual = await map.evaluate((el) => {
      const box = el.querySelector('.pg-map-frame').getBoundingClientRect();
      const tags = [
        ...el.querySelectorAll(
          '.pg-map-city-label rect,.pg-map-route-label rect',
        ),
      ];
      const hits = [];
      let minFont = Number.POSITIVE_INFINITY;
      for (const [i, tag] of tags.entries()) {
        const a = tag.getBoundingClientRect();
        const text = tag.nextElementSibling;
        const matrix = text.getScreenCTM();
        minFont = Math.min(
          minFont,
          parseFloat(getComputedStyle(text).fontSize) *
            Math.hypot(matrix.a, matrix.b),
        );
        if (
          a.x < box.left - 1 ||
          a.y < box.top - 1 ||
          a.right > box.right + 1 ||
          a.bottom > box.bottom + 1
        )
          hits.push('cut ' + text.textContent);
        for (const other of tags.slice(i + 1)) {
          const b = other.getBoundingClientRect();
          if (
            a.x < b.right &&
            a.y < b.bottom &&
            a.right > b.x &&
            a.bottom > b.y
          )
            hits.push(
              text.textContent + ' / ' + other.nextElementSibling.textContent,
            );
        }
      }
      return {
        width: box.width,
        height: box.height,
        labels: tags.length,
        minFont,
        hits,
      };
    });
    assert.deepEqual(visual.hits, []);
    assert(visual.minFont > 15.9);
    return visual;
  };
  const tap = async (locator) => {
    await locator.waitFor({ timeout: 2500 });
    const center = await locator.evaluate((el) => {
      const r = el.getBoundingClientRect(),
        x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      return {
        x,
        y,
        id: el.ownerDocument.elementFromPoint(x, y)?.closest('[data-city]')
          ?.dataset.city,
      };
    });
    assert.equal(center.id, target.cityId);
    await page.mouse.click(center.x, center.y);
  };
  await tap(selected.locator('.pg-map-city-frame'));
  await page.waitForTimeout(350);
  const initial = await verifyPrice();
  await map.getByRole('button', { name: '科隆城市详情' }).click();
  const neighbours = page.locator('dialog [data-connection]');
  assert.equal(await neighbours.count(), 5);
  assert.equal(
    await page
      .locator('dialog [data-connection="dusseldorf"] dd')
      .textContent(),
    '4 E',
  );
  await shot(layout + '-connections');
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').waitFor({ state: 'detached' });
  assert.equal(await list.inputValue(), 'koln');
  await map.getByRole('button', { name: '放大地图' }).click();
  const zoom = Number(await map.getAttribute('data-map-zoom'));
  await page.waitForTimeout(125);
  await verifyPrice();
  await tap(selected.locator('.pg-map-house-marker').first());
  assert.equal(await list.inputValue(), '');
  await page.waitForTimeout(300);
  await tap(selected.locator('.pg-map-city-label text'));
  await page.waitForTimeout(300);
  const zoomed = await verifyPrice();
  const frame = await map.locator('.pg-map-frame').boundingBox();
  const x = frame.x + frame.width / 2,
    y = frame.y + frame.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 45, y + 32, { steps: 6 });
  await page.mouse.up();
  assert.equal(await list.inputValue(), 'koln');
  await map.getByRole('button', { name: '复位' }).click();
  assert.equal(await list.inputValue(), 'koln');
  assert.equal(await map.getAttribute('data-map-zoom'), '1');
  await page.keyboard.press('Escape');
  assert.equal(await map.locator('[data-charge]').count(), 0);
  const over = room.gameView.buildOptions.find(
    (o) => o.cost > room.gameView.self.cash,
  );
  assert(over);
  await list.selectOption(over.cityId);
  assert(await page.locator('.pg-build-preview .pg-primary').isDisabled());
  assert.equal(
    await page.locator('.pg-build-preview .pg-warning').textContent(),
    '还差 ' + (over.cost - room.gameView.self.cash) + ' E',
  );
  await list.selectOption('');
  await node('frankfurt-main').press('Enter');
  assert.equal(
    await page.locator('.pg-build-costs dd').last().textContent(),
    '0 电币',
  );
  assert.equal(await map.locator('[data-charge]').count(), 1);
  assert.equal(
    await map.locator('[data-charge]').getAttribute('data-rate'),
    '0',
  );
  await page.keyboard.press('Escape');
  assert.deepEqual(await page.evaluate(() => window.__commands), []);
  (report.direct ??= []).push({
    layout,
    marked,
    initial,
    zoom,
    zoomed,
    overBudgetDisabled: over.cityId,
    neighbours: 5,
    commands: 0,
  });
}

export async function verifyPilot(page, fixtures, report, output) {
  if (process.argv.includes('--pilot-profile'))
    return profilePilot(page, fixtures, report);
  const { target } = report.scene.baseline;
  const { game } = fixtures.regions;
  const settle = () => page.waitForTimeout(170);
  const commands = () => page.evaluate(() => window.__commands);
  const shot = async (name) => {
    const path = join(output, name + '.png');
    await captureBrowserScreenshot(page, { path, fullPage: true });
    report.screenshots.push({ name, sha256: sha(readFileSync(path)) });
  };
  for (const [layout, role, width, height] of [
    ['H', 'host', 1280, 720],
    ['P', 'player', 390, 844],
    ['L', 'player', 1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      ({ role, layout, projection }) => {
        document.documentElement.dataset.playerDisplay =
          layout === 'L' ? 'wide' : 'portrait';
        window.mountPilot(role, projection);
      },
      {
        role,
        layout,
        projection: fixtures.regions.playing[role],
      },
    );
    await settle();
    assert(await page.locator('.pg-screen').first().isVisible());
    if (role === 'host') {
      assert.equal(
        await page
          .locator('[data-company-cash],.pg-cash,.pg-build-controls select')
          .count(),
        0,
      );
    }
    await page.waitForTimeout(320);
    if (role === 'host')
      assert.equal(
        await page.locator('[data-buildable],[data-charge]').count(),
        0,
      );
    await shot(layout + '-dense');
    report.layouts.push({ layout, width, height, role });
    if (role === 'host') continue;
    assert(
      await page
        .locator('.pg-cash[aria-label="现金 ' + game.self.cash + ' 电币"]')
        .isVisible(),
    );
    const select = page.locator('.pg-build-controls select');
    assert(await select.isVisible());
    await verifyDirect(
      page,
      fixtures.regions.playing[role],
      layout,
      shot,
      report,
    );
    await select.selectOption(target.cityId);
    await settle();
    assert.deepEqual(
      await page.locator('.pg-build-costs dd').allTextContents(),
      [target.buildingCost + ' 电币', target.connectionCost + ' 电币'],
    );
    assert.equal(
      await page.locator('.pg-build-price').textContent(),
      '总价 ' + target.cost + ' 电币',
    );
    assert.equal(
      await page
        .locator('.pg-build-total .pg-spend-preview strong')
        .textContent(),
      game.self.cash - target.cost + ' E',
    );
    const edge = target.path.join(':'),
      reverse = [...target.path].reverse().join(':');
    assert(
      await page
        .locator(
          '[data-map-edge="' + edge + '"],[data-map-edge="' + reverse + '"]',
        )
        .first()
        .isVisible(),
    );
    const submit = page.locator('.pg-build-preview .pg-primary');
    assert(await submit.isEnabled());
    await shot(layout + '-preview');
    await page.getByRole('button', { name: '取消选城', exact: true }).click();
    assert.equal(await page.locator('.pg-build-preview').count(), 0);
    assert.deepEqual(await commands(), []);
    await select.selectOption(target.cityId);
    await submit.click();
    await settle();
    const sent = await commands();
    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].action, { type: 'build', cityId: target.cityId });
    assert.equal(await page.locator('[data-power-grid-effect]').count(), 0);
    report.actions.push({ layout, cancel: 0, confirm: sent[0].action });
  }
  report.boundaries = [];
  for (const [layout, width, height] of [
    ['P', 320, 568],
    ['P', 390, 660],
    ['L', 960, 540],
    ['L', 1920, 1080],
    ['H', 3840, 2160],
  ]) {
    const role = layout === 'H' ? 'host' : 'player';
    await page.setViewportSize({ width, height });
    await page.evaluate(
      ({ layout, role, room }) => {
        document.documentElement.dataset.playerDisplay =
          layout === 'L' ? 'wide' : 'portrait';
        window.mountPilot(role, room);
      },
      { layout, role, room: fixtures.regions.playing[role] },
    );
    await settle();
    if (role === 'player') {
      await page
        .locator('.pg-build-controls select')
        .selectOption(target.cityId);
      await page.waitForTimeout(310);
      const map = page.locator('.pg-map-panel:visible').first();
      assert.equal(await map.locator('[data-charge]').count(), 1);
      const result = await map.evaluate((el) => {
        const frame = el.querySelector('.pg-map-frame').getBoundingClientRect();
        const viewport = el.closest('.pg-page-scroll').getBoundingClientRect();
        const btn = document
          .querySelector('.pg-build-preview .pg-primary')
          .getBoundingClientRect();
        const highlight = el
          .querySelector('[data-city="koln"] .pg-map-city-frame')
          .getBoundingClientRect();
        const ink = el
          .querySelector('.pg-map-route-label--selected text')
          ?.getBoundingClientRect();
        const centers = [highlight, ink].map((b) =>
          Boolean(
            b &&
            b.top >= Math.max(frame.top, viewport.top) - 1 &&
            b.bottom <= Math.min(frame.bottom, viewport.bottom) + 1,
          ),
        );
        return {
          map: frame.height,
          top: viewport.top,
          visible:
            Math.min(viewport.bottom, frame.bottom) -
            Math.max(viewport.top, frame.top),
          controlBottom: btn.bottom,
          centers,
          controlWidth: btn.width,
          origin: !!el.querySelector('[data-city="dusseldorf"] text'),
          overflow: document.documentElement.scrollWidth - innerWidth,
          zoomWidth:
            el.querySelector('.pg-map-zoom').scrollWidth -
            el.querySelector('.pg-map-zoom').clientWidth,
        };
      });
      report.boundaries.push({ layout, width, height, ...result });
      await shot(layout + width + '-preview');
      assert(
        result.overflow <= 1 && result.zoomWidth <= 1,
        JSON.stringify(result),
      );
      assert(result.origin, 'Preview must show the source city name');
      assert(
        await page.locator('.pg-toolbar').evaluate((el) => {
          const name = el
            .querySelector('.pg-brand-round')
            .getBoundingClientRect();
          const tools = el
            .querySelector('.pg-toolbar-tools')
            .getBoundingClientRect();
          return name.right <= tools.x || name.bottom <= tools.y;
        }),
        'Round fits alongside the menu',
      );
      if (width === 320) {
        const map = page.locator('.pg-map-panel:visible').first();
        await map.getByRole('button', { name: '放大地图' }).click();
        await shot('P320-zoom');
        assert(
          await map
            .locator('.pg-map-zoom')
            .evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
        );
        await map.getByRole('button', { name: '科隆城市详情' }).click();
        await page.getByRole('button', { name: '关闭面板' }).click();
        assert.equal(
          await page.locator('.pg-build-controls select').inputValue(),
          'koln',
        );
      }
      assert(
        result.centers.every(Boolean) && result.visible >= 120,
        JSON.stringify(result),
      );
      assert(
        result.controlWidth >= 44 && result.controlBottom <= height,
        JSON.stringify(result),
      );
      assert.deepEqual(await commands(), []);
    } else {
      await shot('H-4k');
      assert.equal(
        await page
          .locator('[data-company-cash],[data-charge],[data-buildable]')
          .count(),
        0,
      );
      report.boundaries.push({ layout, width, height, privacy: true });
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  // A saved event and a plain projection update have separate contracts.
  await page.evaluate(() => window.setFixture('ready', 'host'));
  await settle();
  const count = () => page.evaluate(() => window.__plays.length);
  const initial = await count();
  await page.evaluate(() => window.changeFixture('run'));
  await settle();
  assert.equal(await count(), initial);
  assert.equal(await page.locator('[data-power-grid-effect]').count(), 0);
  await page.evaluate(() => window.changeSavedFixture('run', 2));
  await page
    .locator('[data-power-grid-theme="run"]')
    .waitFor({ state: 'attached', timeout: 2000 });
  await settle();
  assert.equal(await count(), initial + 1);
  assert.equal(
    await page
      .locator('[data-power-grid-theme="run"]')
      .getAttribute('data-effect-plant'),
    String(report.scene.action.plantId),
  );
  assert.equal(await page.locator('[data-charge]').count(), 0);
  await shot('H-run');
  await page.evaluate(() => window.changeSavedFixture('supply', 3));
  await page
    .locator('[data-power-grid-theme="supply"]')
    .waitFor({ state: 'attached', timeout: 2000 });
  await settle();
  assert.equal(
    await page.locator('.pg-supply-receipt').textContent(),
    '供电 1 城',
  );
  assert.equal(await page.locator('[data-charge]').count(), 0);
  assert.equal(
    await page
      .locator('[data-power-grid-theme="supply"]')
      .getAttribute('data-effect-company'),
    report.scene.operator,
  );
  await shot('H-supply');
  const table = await page.locator('#pg-board-income').evaluate((el) => {
    const top = el.getBoundingClientRect().top,
      bottom = el.getBoundingClientRect().bottom;
    return [...el.querySelectorAll('[data-income-cities]')].filter((n) => {
      const box = n.getBoundingClientRect();
      return box.top >= top && box.bottom <= bottom;
    }).length;
  });
  assert.equal(table, 21, 'All income tiers are visible at 720p');
  report.visibleIncome = table;
  const played = await page.evaluate(() => window.__plays.slice(-2));
  assert.equal(await count(), initial + 2);
  assert.notEqual(played[0], played[1]);
  assert.match(played[0], /run-v2/);
  assert.match(played[1], /supply-v3/);
  await page.evaluate(() => window.changeSavedFixture('supply', 3));
  await settle();
  await page.evaluate(() => window.restoreFixture());
  await settle();
  assert.equal(await count(), initial + 2);
  assert.equal(await page.locator('[data-power-grid-effect]').count(), 0);
  report.audio.push({
    played,
    duplicate: 0,
    restore: 0,
    transport: 'intercepted',
  });
}
