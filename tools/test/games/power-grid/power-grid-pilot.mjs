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

export async function verifyPilot(page, fixtures, report, output) {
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
  await page.evaluate(() => window.changeSavedFixture('supply', 3));
  await page
    .locator('[data-power-grid-theme="supply"]')
    .waitFor({ state: 'attached', timeout: 2000 });
  await settle();
  const played = await page.evaluate(() => window.__plays.slice(-2));
  assert.equal(await count(), initial + 2);
  assert.equal(played[0], played[1]);
  assert.match(played[0], /run-v2/);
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
