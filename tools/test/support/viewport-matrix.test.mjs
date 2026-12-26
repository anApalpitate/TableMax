import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  assertDraft,
  assertRotation,
  assertStable,
  assertViewport,
  checkKey,
  compareCoverage,
  layoutBranch,
  parseViewportOptions,
  selectLayoutCases,
  seekBoundary,
  selectViewportMatrix,
  summarizeViewports,
} from './viewport-matrix.mjs';

test('the playable phone and rotation probe swap only for migrated tables', () => {
  const { checks } = selectViewportMatrix({
    game: 'ra',
    mode: 'risk',
    landscapeTable: false,
  });
  const applied = selectViewportMatrix({
    game: 'ra',
    mode: 'risk',
    landscapeTable: true,
  }).checks;
  const phone = (list, kind) =>
    list.find((x) => x.device === 'phone' && x.kind === kind);
  assert.equal(checkKey(phone(checks, 'full')), 'phone:390x844');
  assert.equal(checkKey(phone(checks, 'rotation')), 'phone:844x390');
  assert.equal(checkKey(phone(applied, 'full')), 'phone:844x390');
  assert.equal(checkKey(phone(applied, 'rotation')), 'phone:390x844');
  assert.equal(checkKey(phone(applied, 'narrow')), 'phone:568x320');
  assert.deepEqual(
    applied.filter((c) => c.device !== 'phone'),
    checks.filter((c) => c.device !== 'phone'),
  );
  assert.equal(new Set(applied.map(checkKey)).size, checks.length);
});

const keys = (menu) => menu.checks.map(checkKey);
test('shared layout defaults to primary surfaces and adds only requested net fixtures', () => {
  const games = ['a', 'b-dense'];
  const defaults = selectLayoutCases(games);
  assert.deepEqual(
    defaults.map((item) => item.id),
    games.flatMap((key) => [
      key + '-host-1280',
      key + '-player-390',
      key + '-player-1280',
    ]),
  );
  const extra = [
    'a-player-320',
    'a-host-1920',
    'b-dense-host-3840',
    'a-desktop-844x390',
    'b-dense-player-390x660',
  ];
  const chosen = selectLayoutCases(games, extra).filter(
    (item) => item.selection !== 'full',
  );
  assert.deepEqual(chosen.map((x) => x.id).sort(), [...extra].sort());
  assert.equal(chosen.find((x) => x.width === 844).device, 'desktop');
  assert.equal(chosen.find((x) => x.width === 320).height, 568);
  assert.equal(chosen.find((x) => x.width === 390).height, 660);
  assert.equal(chosen.find((x) => x.width === 1920).selection, 'composition');
  for (const height of [1440, 1600]) {
    const id = 'a-host-2560x' + height;
    const rows = selectLayoutCases(games, [id]).filter(
      (item) => item.id === id,
    );
    assert.deepEqual(
      rows.map((row) => row.height),
      [height],
    );
  }
  assert.throws(() => selectLayoutCases(games, ['a-host-2560']));
  for (const request of [
    ['a-player-844'],
    ['a-phone-844x390'],
    ['a-host-390'],
    ['missing-host-1280'],
    ['a-player-320', 'a-player-320'],
  ])
    assert.throws(() => selectLayoutCases(games, request));
});
for (const game of ['modern-art', 'ra']) {
  test(
    game + ' uses only five default sizes, with separate player and host roles',
    () => {
      const [menu] = parseViewportOptions(game, []);
      assert.deepEqual(keys(menu), [
        'phone:568x320',
        'phone:844x390',
        'host:1920x1080',
        'host:1280x720',
        'desktop:1920x1080',
        'desktop:1280x720',
        'phone:390x844',
      ]);
      assert.deepEqual(
        menu.checks.filter((c) => c.kind === 'full').map(checkKey),
        ['phone:844x390', 'host:1280x720', 'desktop:1280x720'],
      );
      assert.equal(menu.checks.at(-1).kind, 'rotation');
    },
  );
  test(
    game +
      ' preserves the original role coverage, without inventing 712-wide old runs',
    () => {
      const [legacy, core, risk] = parseViewportOptions(game, [
        '--matrix=compare',
      ]);
      assert.deepEqual(
        [legacy.mode, core.mode, risk.mode],
        ['legacy', 'core', 'risk'],
      );
      assert.equal(legacy.checks.length, game === 'ra' ? 11 : 13);
      assert.equal(keys(legacy).includes('desktop:712x336'), false);
      assert.equal(keys(legacy).includes('desktop:1920x1080'), game !== 'ra');
      assert.equal(keys(legacy).includes('host:960x540'), game === 'ra');
      assert.equal(keys(legacy).includes('host:2560x1440'), game !== 'ra');
      assert.ok(keys(legacy).every((k) => keys(risk).includes(k)));
      assert.equal(new Set(keys(risk).map((k) => k.split(':')[1])).size, 12);
      assert.ok(
        keys(risk).includes('desktop:844x390') &&
          keys(risk).includes('phone:844x390'),
      );
    },
  );
}
test('targeted risk and breakpoint sides stay independent of the full replay', () => {
  const game = 'modern-art';
  const [choice] = parseViewportOptions(game, [
    '--risk=390x660,712x336',
    '--boundary=desktop:844x390,desktop:712x336,host:959x540,host:960x540,phone:740x360',
  ]);
  assert.deepEqual(
    choice.checks.filter((c) => c.kind === 'risk').map(checkKey),
    [
      'phone:660x390',
      'desktop:712x336',
      'desktop:844x390',
      'host:959x540',
      'host:960x540',
      'phone:740x360',
    ],
  );
  for (const bad of [
    ['--order=core-first'],
    ['--matrix=compare', '--order=unknown'],
    ['--risk=712x336,712x336'],
    ['--boundary=phone:390x700,phone:390x700'],
    ['--risk=typo'],
    ['--risk=all,390x660'],
    ['--matrix=unknown'],
    ['--boundary=phone:844x0'],
    ['--matrix=legacy', '--risk=all'],
    ['--matrix=compare', '--boundary=host:800x600'],
    ['--matrix=core', '--matrix=core'],
    ['--bad=x'],
  ]) {
    assert.throws(() => parseViewportOptions(game, bad));
  }
  assert.throws(() => selectViewportMatrix({ game: 'unknown' }));
  const menus = parseViewportOptions(game, [
    '--matrix=compare',
    '--order=core-first',
  ]);
  assert.deepEqual(
    menus.map((m) => m.mode),
    ['core', 'legacy', 'risk'],
  );
  for (const menu of menus)
    assert.deepEqual(menu, selectViewportMatrix({ game, mode: menu.mode }));
});
test('the actual structural branch, not pixel count, determines missing coverage', () => {
  const row = (width, columns) => ({
    scene: 'open',
    device: 'host',
    width,
    height: 720,
    kind: 'full',
    elapsedMs: 1,
    branch: layoutBranch({
      device: 'host',
      display: 'management',
      structure: [columns],
    }),
  });
  const legacy = {
    rows: [row(1280, 2), row(1920, 2), row(2560, 3)],
    elapsedMs: 30,
  };
  const core = { rows: [row(1280, 2)], elapsedMs: 15 };
  assert.equal(summarizeViewports(legacy.rows).branchCount, 2);
  assert.throws(() => summarizeViewports([...legacy.rows, legacy.rows[0]]));
  const incomplete = compareCoverage({ legacy, core, risk: core });
  assert.equal(incomplete.missingBranches.length, 1);
  assert.equal(incomplete.missingChecks.length, 2);
  const complete = compareCoverage({ legacy, core, risk: legacy });
  assert.equal(complete.completeMsSaved, 15);
  assert.deepEqual(complete.missingBranches, []);
  assert.equal(complete.needsRisk[0].check, 'host:2560x720');
  const added = compareCoverage({ legacy: core, core, risk: legacy });
  assert.deepEqual(added.needsRisk, []);
  assert.deepEqual(
    added.riskOnlyBranches.map((x) => x.checks),
    [['host:2560x720']],
  );
  const wrongBranch = compareCoverage({
    legacy,
    core,
    risk: { rows: [row(1280, 2), row(1920, 3), row(2560, 3)] },
  });
  assert.deepEqual(
    wrongBranch.missingChecks.map((x) => x.check),
    ['host:1920x720'],
  );
});
test('rejects clipping and overlaps but allows touching edges and natural vertical scroll', () => {
  const lot = { x: 40, y: 30, width: 50, height: 60 };
  const viewport = { lot, width: 100, height: 90, scrollWidth: 100 };
  assertViewport(viewport);
  assertViewport({ ...viewport, height: 50, allowVerticalScroll: true });
  assert.throws(() => assertViewport({ ...viewport, scrollWidth: 150 }));
  assert.throws(() =>
    assertViewport({
      ...viewport,
      clip: { x: 0, y: 0, width: 88, height: 90 },
    }),
  );
  assert.throws(() => assertViewport({ lot, panel: { ...lot, y: 89 } }));
  assert.throws(() =>
    assertViewport({ orb: lot, targets: [{ ...lot, x: 89 }] }),
  );
  assert.throws(() => assertViewport({ coveredControls: ['submit'] }));
  assertViewport({ orb: lot, targets: [{ ...lot, x: 90 }] });
  assertStable(lot, { ...lot, y: 31 });
  assert.throws(() => assertStable(lot, { ...lot, y: 32 }));
});
test('rotation and stale bid checks independently protect drafts and commands', () => {
  const state = {
    guardOpen: true,
    inert: true,
    blocked: true,
    restored: true,
    before: '37',
    after: '37',
    submissionsBefore: 4,
    submissionsAfter: 4,
  };
  assertRotation(state);
  for (const key of ['guardOpen', 'inert', 'blocked', 'restored'])
    assert.throws(() => assertRotation({ ...state, [key]: false }));
  assert.throws(() => assertRotation({ ...state, after: '0' }));
  assert.throws(() => assertRotation({ ...state, submissionsAfter: 5 }));
  const draft = {
    before: '19',
    after: '19',
    min: 38,
    expectedMin: 38,
    disabled: true,
  };
  assertDraft(draft);
  for (const change of [{ after: '38' }, { min: 13 }, { disabled: false }])
    assert.throws(() => assertDraft({ ...draft, ...change }));
});

test('same outer sample retains both checks, while document probes require actual crossing', async () => {
  const [menu] = parseViewportOptions('modern-art', [
    '--probe=width:960x650',
    '--boundary=desktop:1280x720',
  ]);
  assert.deepEqual(
    menu.checks.find((x) => checkKey(x) === 'desktop:1280x720').reasons,
    ['desktop-play', 'explicit-boundary'],
  );
  const trace = [];
  const rows = await seekBoundary(
    menu.probe,
    async ({ width, height }) => ({
      width: width - 72,
      height: height - 16,
      display: 'wide',
    }),
    trace,
  );
  assert.deepEqual(rows.map(checkKey), [
    'desktop:1031x666',
    'desktop:1032x666',
    'desktop:1033x666',
  ]);
  assert.deepEqual(
    rows.map((x) => x.desired.width),
    [959, 960, 961],
  );
  await assert.rejects(
    seekBoundary(
      menu.probe,
      async () => ({ width: 888, height: 650, display: 'wide' }),
      [],
    ),
    /Uncovered/,
  );
  await assert.rejects(
    seekBoundary(menu.probe, async (x) => ({ ...x, display: 'portrait' }), []),
    /Uncovered/,
  );
  const vertical = await seekBoundary(
    { axis: 'height', width: 1000, height: 580 },
    async (x) => ({ ...x, display: 'wide' }),
    [],
  );
  assert.deepEqual(
    vertical.map((x) => x.height),
    [579, 580, 581],
  );
});
