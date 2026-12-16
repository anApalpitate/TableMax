// Replay existing evidence. No browser, product build or installer is invoked.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { localFile } from '../runner/evidence.mjs';
import {
  selectViewportMatrix,
  summarizeViewports,
  compareCoverage,
  checkKey,
  assertViewport,
  assertDraft,
  assertRotation,
  assertStable,
} from '../support/viewport-matrix.mjs';

const root = assertWorkspaceRoot();
const {
  values: { task, series, modern, ra, component },
} = parseArgs({
  options: {
    task: { type: 'string' },
    series: { type: 'string' },
    modern: { type: 'string' },
    ra: { type: 'string' },
    component: { type: 'string' },
  },
});
for (const value of [task, series, modern, ra, component])
  assert.match(value, /^[a-z0-9][a-z0-9-]{0,68}$/);
const base = 'artifacts/maintenance/' + task + '/';
const inputs = new Map();
function bytesOf(file) {
  const bytes = readFileSync(localFile(root, base + file));
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (inputs.has(file))
    assert.equal(
      inputs.get(file),
      sha,
      'Evidence changed while reading: ' + file,
    );
  inputs.set(file, sha);
  return bytes;
}
function read(file) {
  return JSON.parse(bytesOf(file));
}
const captures = { verified: 0, recorded: 0 };
function verifyCaptures(directory, report) {
  const shots = report.captures ?? report.screenshots;
  assert.ok(shots?.length, 'Missing screenshots: ' + directory);
  const names = new Set();
  for (const shot of shots) {
    const name = shot.name ?? basename(shot.path);
    assert.match(name, /^[a-zA-Z0-9_-]+\.png$/);
    assert.ok(!names.has(name), 'Duplicate screenshot: ' + name);
    names.add(name);
    const file = directory + '/' + name;
    if (shot.path) assert.equal(resolve(shot.path), resolve(base + file));
    const png = bytesOf(file);
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    if (report.captures || shot.sha256) {
      assert.equal(
        inputs.get(file),
        shot.sha256,
        'Screenshot changed: ' + file,
      );
      captures.verified++;
    } else captures.recorded++;
  }
}
const sources = new Map();
function ui(id) {
  if (!sources.has(id)) {
    const r = read('ui/' + id + '/report.json');
    verifyCaptures('ui/' + id, r);
    if (r.sourceBinding) {
      const parent = id.replace(/-(?:risk-)?(?:wide|host)$/, '');
      const source = 'ui/' + parent + '/report.json';
      assert.equal(resolve(r.sourceBinding.path), resolve(base + source));
      assert.equal(read(source).result, 'built');
      assert.equal(
        inputs.get(source),
        r.sourceBinding.sha256,
        'Wrong component input: ' + id,
      );
    }
    if (r.inputSha256) {
      const file = 'ui/' + id + '/inputs.json';
      read(file);
      assert.equal(inputs.get(file), r.inputSha256);
    }
    sources.set(id, r);
  }
  return sources.get(id);
}
const cases = [];
function challenge(
  id,
  kind,
  source,
  selection,
  why,
  runBad,
  runGood,
  observed,
) {
  runGood();
  let diagnostic;
  try {
    runBad();
  } catch (e) {
    if (e.code !== 'ERR_ASSERTION' || !why.test(e.message)) throw e;
    diagnostic = e.message.split('\n')[0];
  }
  cases.push({
    id,
    kind,
    source,
    selection,
    observed,
    diagnostic,
    detected: !!diagnostic,
  });
}
const runs = {};
const compared = [];
for (const [game, id] of [
  ['modern-art', modern],
  ['ra', ra],
]) {
  runs[game] = {};
  const directory = 'matrix/' + id;
  const parent = read(directory + '/report.json');
  assert.equal(
    parent.result,
    'passed',
    'Reject failed or incomplete comparisons',
  );
  assert.equal(parent.game, game);
  assert.equal(parent.task, task);
  assert.equal(parent.id, id);
  const inventory = directory + '/inputs.json';
  read(inventory);
  assert.equal(inputs.get(inventory), parent.inputSha256);
  assert.deepEqual(Object.keys(parent.menus).sort(), [
    'core',
    'legacy',
    'risk',
  ]);
  assert.deepEqual(parent.menuOrder, Object.keys(parent.menus));
  for (const mode of ['legacy', 'core', 'risk']) {
    assert.equal(parent.menus[mode].report, mode + '/report.json');
    const r = read(directory + '/' + mode + '/report.json');
    assert.equal(r.result, 'passed');
    for (const k of [
      'game',
      'task',
      'id',
      'head',
      'node',
      'browser',
      'inputSha256',
    ]) {
      assert.ok(parent[k]);
      assert.equal(r[k], parent[k], k + ' differs within ' + id);
    }
    assert.deepEqual(r.errors, []);
    assert.equal(r.matrix.mode, mode);
    const plan = selectViewportMatrix({ game, mode });
    assert.deepEqual(r.matrix.checks, plan.checks);
    const rows = r.matrix.rows;
    const main = game === 'ra' ? 'temple' : 'open';
    assert.deepEqual(
      rows
        .filter((row) => row.scene === main)
        .map(checkKey)
        .sort(),
      plan.checks.map(checkKey).sort(),
    );
    for (const row of rows) {
      assert.ok(
        Number.isFinite(row.elapsedMs) && row.elapsedMs > 0 && row.branch,
      );
      const item = plan.checks.find((test) => checkKey(test) === checkKey(row));
      assert.equal(row.kind, item.kind);
      if (row.kind === 'rotation') assertRotation(row.rotation);
      if (row.kind === 'narrow')
        assert.ok(row.panelCheck?.closed && row.panelCheck.actionReachable);
    }
    const summary = summarizeViewports(rows);
    assert.deepEqual(summary, r.matrix.summary);
    assert.deepEqual(summary, parent.menus[mode].summary);
    assert.equal(r.matrix.elapsedMs, parent.menus[mode].elapsedMs);
    assert.deepEqual([...summary.fullSizes].sort(), ['1280x720', '390x844']);
    if (mode === 'core') assert.equal(summary.sizes.length, 5);
    verifyCaptures(directory + '/' + mode, r);
    runs[game][mode] = r;
  }
  const { legacy, core, risk } = runs[game];
  const coverage = compareCoverage({
    legacy: legacy.matrix,
    core: core.matrix,
    risk: risk.matrix,
  });
  assert.deepEqual(coverage, parent.comparison);
  assert.ok(coverage.combinationsSaved > 0);
  assert.deepEqual(coverage.missingBranches, []);
  assert.deepEqual(coverage.missingChecks, []);
  compared.push({
    game,
    id,
    head: parent.head,
    browser: parent.browser,
    node: parent.node,
    inputSha256: parent.inputSha256,
    coverage,
  });
}
for (const field of ['head', 'node', 'browser'])
  assert.equal(compared[0][field], compared[1][field]);
function selected(game, scene, device, width, height, mode = 'core') {
  const key = checkKey({ device, width, height });
  const row = runs[game][mode].matrix.rows.find(
    (x) => x.scene === scene && checkKey(x) === key,
  );
  assert.ok(row, game + ' missing ' + scene + ' ' + key + ' ' + mode);
  return { game, scene, key, mode, kind: row.kind, net: row.net };
}

// The old fixture stores clipped edges alongside the original box dimensions.
// Use right/bottom minus x/y, not the pre-clip width/height.
function clipped(run, caseId) {
  const r = ui(run);
  const c = r.checks.find((x) => x.id === caseId);
  assert.ok(c?.paintings.length, run + ' missing ' + caseId);
  return c.paintings.map(({ box, painted }) => ({
    lot: box,
    clip: {
      x: painted.x,
      y: painted.y,
      width: Math.max(0, painted.right - painted.x),
      height: Math.max(0, painted.bottom - painted.y),
    },
  }));
}
function checkPaintings(items) {
  for (const item of items) {
    try {
      assertViewport(item);
      return;
    } catch (e) {
      if (!e.message.includes('No complete visible lot')) throw e;
    }
  }
  assert.fail('No complete visible lot');
}
const riskWide = component + '-risk-wide';
const wide = ui(riskWide);
assert.equal(wide.result, 'passed');
const regular = ui(component + '-wide');
assert.equal(regular.result, 'passed');
for (const role of ['player', 'host', 'public']) {
  const check = regular.checks.find((c) => c.id === 'after-saved-' + role);
  assert.deepEqual(
    check.saved.map((item) => item.text),
    ['✓ 已保存'],
  );
  assert.deepEqual(check.savedOverlaps, []);
}
for (const run of ['matrix-01-wide', 'matrix-02-wide']) {
  for (const old of ui(run).failures.filter((x) =>
    x.error.includes('one complete auction painting'),
  )) {
    const id = old.id;
    const shot = wide.screenshots.find((s) => 'after-' + s.id === id);
    assert.ok(shot?.wide, 'Missing current desktop component scene ' + id);
    const dimensions = selected(
      'modern-art',
      'open',
      'desktop',
      shot.width,
      shot.height,
      'risk',
    );
    assert.equal(
      regular.checks.some((x) => x.id === id),
      false,
    );
    const boxes = clipped(run, id);
    challenge(
      run + '/' + id,
      'history',
      [run, 'matrix-03-wide', riskWide],
      { ...dimensions, componentScene: shot.scene },
      /No complete visible lot/,
      () => checkPaintings(boxes),
      () => {
        checkPaintings(clipped('matrix-03-wide', id));
        checkPaintings(clipped(riskWide, id));
      },
      boxes.map(({ lot, clip }) => ({
        lostWidth: lot.width - clip.width,
        lostHeight: lot.height - clip.height,
      })),
    );
  }
}
assert.equal(cases.length, 4);
function gallery(run, size) {
  const layouts = ui(run).layouts;
  return ['offer', 'auction-sealed'].map((scene) => ({
    y: layouts.find((x) => x.id === 'after-host-' + scene + '-' + size).museums
      .y,
  }));
}
for (const [w, h] of [
  [1280, 720],
  [1920, 1080],
]) {
  const size = w + 'x' + h;
  const old = gallery('matrix-01-host', size);
  const good = [
    'matrix-02-host',
    'matrix-03-host',
    component + '-host',
    component + '-risk-host',
  ];
  challenge(
    'gallery/' + size,
    'history',
    ['matrix-01-host', ...good],
    selected('modern-art', 'sealed', 'host', w, h),
    /Lot moved: y/,
    () => assertStable(...old),
    () => {
      for (const run of good) {
        assert.equal(ui(run).result, 'passed');
        assertStable(...gallery(run, size));
      }
    },
    old,
  );
}

const capture = (run, name) =>
  ui(run).captures.find((c) => c.name === name + '.png').metrics;
for (const [run, frame] of [
  ['baseline-03', 'open-phone-start'],
  ['auction-03', 'sealed-phone-submitted'],
]) {
  const old = capture(run, frame);
  assert.ok(old.overlap.includes('.ma-wallet strong'));
  const check = (m) => assertViewport({ orb: m.orb, targets: [m.wallet] });
  challenge(
    frame,
    'history',
    [run, 'auction-07'],
    selected('modern-art', frame.split('-')[0], 'phone', 390, 844),
    /Floating control overlaps/,
    () => check(old),
    () => check(capture('auction-07', frame)),
    { orb: old.orb, wallet: old.wallet, covered: old.overlap },
  );
}
for (const [device, end, width, height] of [
  ['phone', 'rejected', 390, 844],
  ['desktop', 'submitted', 1280, 720],
]) {
  const pair = (run) =>
    ['start', end].map((s) => capture(run, 'open-' + device + '-' + s).lot);
  const old = pair('auction-02');
  challenge(
    'lot/' + device,
    'history',
    ['auction-02', 'auction-07'],
    selected('modern-art', 'open', device, width, height),
    /Lot moved: y/,
    () => assertStable(...old),
    () => assertStable(...pair('auction-07')),
    old,
  );
}
const narrow = (run) =>
  ui(run).viewports.find((v) => v.width === 320 && v.height === 568).metrics;
const { lot, panel } = narrow('ra-pilot-01');
challenge(
  'ra-panel',
  'history',
  ['ra-pilot-01', 'ra-pilot-05'],
  selected('ra', 'temple', 'phone', 320, 568),
  /Bid panel covers the lot/,
  () => assertViewport({ lot, panel }),
  () => assertViewport({ ...narrow('ra-pilot-05'), allowVerticalScroll: true }),
  { lot, panel, overlap: lot.y + lot.height - panel.y },
);

// These are catalog controls, not extra full bidding runs in either pilot.
for (const old of ui('catalog-02').tables) {
  const current = ui('catalog-04').tables.find((t) => t.scene === old.scene);
  for (const phase of ['initial', 'reloaded']) {
    const bad = old[phase],
      fixed = current[phase];
    assertViewport(fixed);
    if (!bad.coveredControls.length) continue;
    assert.equal(bad.width, fixed.width);
    assert.equal(bad.height, fixed.height);
    challenge(
      old.scene + '/' + phase,
      'catalog',
      ['catalog-02', 'catalog-04'],
      { mode: 'catalog', key: checkKey({ ...fixed, device: 'phone' }) },
      /Covered controls/,
      () => assertViewport(bad),
      () => assertViewport(fixed),
      bad.coveredControls,
    );
  }
}
// Never manufacture a historical draft failure. Mutate one measured value at a
// time and require that the unmodified observation passes the same assertion.
const open = runs['modern-art'].core.scenes.find((s) => s.scene === 'open');
const { draft, rotation } = open;
assert.ok(draft.before && rotation.before);
for (const [field, value, reason] of [
  ['after', '', /draft was replaced/],
  ['min', draft.expectedMin - 1, /Minimum bid/],
  ['disabled', false, /draft can submit/],
]) {
  challenge(
    'draft/' + field,
    'injection',
    [modern + '/core'],
    selected('modern-art', 'open', 'desktop', 1280, 720),
    reason,
    () => assertDraft({ ...draft, [field]: value }),
    () => assertDraft(draft),
    { draft, change: { [field]: value } },
  );
}
for (const [field, value, reason] of [
  ['after', '', /lost a draft/],
  ['submissionsAfter', rotation.submissionsBefore + 1, /Unexpected submission/],
  ...['guardOpen', 'inert', 'blocked', 'restored'].map((k) => [
    k,
    false,
    /guard or recovery/,
  ]),
]) {
  challenge(
    'rotation/' + field,
    'injection',
    [modern + '/core'],
    selected('modern-art', 'open', 'phone', 844, 390),
    reason,
    () => assertRotation({ ...rotation, [field]: value }),
    () => assertRotation(rotation),
    { rotation, change: { [field]: value } },
  );
}
const missed = cases.filter((c) => !c.detected).map((c) => c.id);
const counts = Object.fromEntries(
  Object.entries(Object.groupBy(cases, (c) => c.kind)).map(([k, rows]) => [
    k,
    rows.length,
  ]),
);
assert.deepEqual(
  counts,
  { history: 11, catalog: 8, injection: 9 },
  'Missing expected counterexamples',
);
assert.equal(
  new Set(cases.map((item) => item.id)).size,
  cases.length,
  'Duplicate counterexample',
);
const result = {
  result: missed.length ? 'failed' : 'passed',
  counts,
  missed,
  compared,
  captures,
  inputs: Object.fromEntries(inputs),
  cases,
};
const out = localFile(root, base + 'regressions');
mkdirSync(out, { recursive: true });
const content = JSON.stringify(result, null, 2) + '\n';
writeFileSync(join(out, series + '.json'), content, { flag: 'wx' });
if (process.env.TABLEMAX_TEST_OUTPUT_DIR)
  writeFileSync(
    join(process.env.TABLEMAX_TEST_OUTPUT_DIR, 'results.json'),
    content,
    { flag: 'wx' },
  );
console.log({ counts, missed });
assert.deepEqual(missed, []);
