import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
if (isDirectExecution(import.meta.url)) assertWorkspaceRoot();

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { additionalRisks, buildScenePlan } from './scene-plan.mjs';
import { preparePlan } from './plan.mjs';
import {
  allowsScope,
  gameIds,
  parseScope,
  registeredScenes,
  registeredScopes,
  scopedVitestIncludes,
  selectUnitTests,
  unitTestScopes,
  validateBatchScope,
} from './scopes.mjs';

const root = process.cwd();
test('the interruption check covers every dynamically loaded game before dispatch', () => {
  const script = 'tools/test/platform/verify-table-interruptions.mjs';
  const required = [
    'shared',
    'box',
    'game:uno',
    'game:avalon',
    'game:manila',
    'game:power-grid',
  ];
  const batch = plan(item(script));
  assert.deepEqual(registeredScopes(script), required);
  assert.doesNotThrow(() => validateBatchScope(batch, required.join(',')));
  for (const omit of required)
    assert.throws(
      () =>
        validateBatchScope(batch, required.filter((x) => x !== omit).join(',')),
      /outside/,
    );
});

test('use measured branches only for additional risk checks, never as evidence', () => {
  const result = {
    missingBranches: [],
    missingChecks: [],
    needsRisk: [{ check: 'host:960x540' }],
    riskOnlyBranches: [
      { checks: ['desktop:844x390', 'desktop:712x336', 'host:960x540'] },
    ],
  };
  assert.deepEqual(
    additionalRisks('ra', result).sort(),
    [
      'phone:660x390',
      'host:960x540',
      'desktop:712x336',
      'desktop:844x390',
    ].sort(),
  );
  assert.throws(() =>
    additionalRisks('ra', { ...result, missingChecks: ['host:960x540'] }),
  );
  assert.throws(() =>
    additionalRisks('ra', {
      ...result,
      needsRisk: [{ check: 'phone:844x390' }],
    }),
  );
  for (const bad of [
    { coverage: '../x' },
    { coverage: 'x', sampling: ['--risk=all'] },
    { coverage: 'x', only: 'receipts' },
  ]) {
    assert.throws(() =>
      buildScenePlan(root, {
        scope: 'shared,game:modern-art',
        task: 'test',
        run: 'cover',
        only: 'auction',
        ...bad,
      }),
    );
  }
});
const item = (script, args = []) => ({
  id: 'fixture',
  runtime: 'node',
  script,
  args,
});
const plan = (...tests) => ({ version: 1, tests });

test('scene anchors reuse registered scopes, without granting another game or dropping a stale input', () => {
  const options = {
    scope: 'shared,game:modern-art',
    task: 'lesson',
    run: 'sample',
    anchor: 'price',
  };
  const linked = buildScenePlan(root, options);
  assert.deepEqual(linked.tests.map((t) => t.id).sort(), [
    'auction',
    'receipts',
  ]);
  assert(linked.selection.outside.some((x) => x.id === 'bids'));
  assert(linked.tests.every((t) => !t.inputs.complete && t.args.length === 2));
  for (const patch of [
    { anchor: 'unknown' },
    { run: '../x' },
    { anchor: undefined, only: 'bids' },
    { anchor: undefined, only: 'auction,auction' },
    { anchor: undefined, replay: '../../bad' },
  ])
    assert.throws(() => buildScenePlan(root, { ...options, ...patch }));
  linked.sceneInputs.files[0].sha256 = '0'.repeat(64);
  assert.throws(
    () => preparePlan(root, linked, undefined, options.scope, { index: {} }),
    /stale/,
  );
});

test('joint review binds every current registration, viewport risk flags and independent evidence', () => {
  const opts = { scope: 'full', task: 'gallery', run: 'review', joint: true };
  const built = buildScenePlan(root, opts);
  assert.deepEqual(
    built.tests.map((t) => t.id),
    registeredScenes().map((e) => e.id),
  );
  for (const t of built.tests) {
    assert.equal(t.args[2], '--joint');
    assert(!t.inputs.complete);
    assert(t.envKeys.includes('TABLEMAX_SCENE_SET'));
    const matrix = t.script.endsWith('/verify-bidding.mjs');
    const prefix =
      'artifacts/maintenance/gallery/' +
      (matrix ? 'matrix' : 'ui') +
      '/review-' +
      t.id +
      '/';
    assert.deepEqual(
      t.evidence,
      ['report.json', 'inputs.json', 'screenshot-index.json'].map(
        (name) => prefix + name,
      ),
    );
    if (matrix) assert(t.args.includes('--matrix=risk'));
  }
  for (const wrong of [
    { only: 'bids' },
    { anchor: 'price' },
    { scope: 'shared,game:ra' },
    { paths: ['apps/web/src/styles.css'] },
  ]) {
    assert.throws(() => buildScenePlan(root, { ...opts, ...wrong }));
  }
});
test('source auction, restart and package baselines only run in their declared scopes', () => {
  for (const [script, required] of [
    [
      'tools/test/games/modern-art/verify-bidding.mjs',
      ['game:modern-art', 'shared'],
    ],
    ['tools/test/games/ra/verify-bidding.mjs', ['game:ra', 'shared']],
    ['tools/test/games/manila/verify-voyage.mjs', ['game:manila', 'shared']],
    [
      'tools/test/games/manila/verify-projection.mjs',
      ['game:manila', 'shared', 'tooling'],
    ],
    [
      'tools/test/games/power-grid/verify-match.mjs',
      ['game:power-grid', 'shared'],
    ],
    ['tools/test/games/avalon/verify-council.mjs', ['game:avalon', 'shared']],
    ['tools/test/games/ra/verify-epochs.mjs', ['game:ra', 'shared']],
    [
      'tools/test/games/modern-art/verify-receipts.mjs',
      ['game:modern-art', 'shared'],
    ],
    ['tools/test/games/manila/verify-accounts.mjs', ['game:manila', 'shared']],
    ['tools/test/games/uno/verify-circle.mjs', ['game:uno', 'shared']],
    [
      'tools/test/games/pokemon-encounters/verify-garden.mjs',
      ['game:pokemon-encounters', 'shared'],
    ],
    [
      'tools/test/games/rummikub/verify-workshop.mjs',
      ['game:rummikub', 'shared'],
    ],
    [
      'tools/test/games/power-grid/verify-construction.mjs',
      ['game:power-grid', 'shared'],
    ],
    [
      'tools/test/games/modern-art/verify-auction-sequence.mjs',
      ['game:modern-art', 'shared'],
    ],
    [
      'tools/test/platform/verify-orb-layout.mjs',
      ['shared', ...gameIds.map((id) => 'game:' + id)],
    ],
    [
      'tools/analysis/desktop-upgrade/measure-operability.mjs',
      ['box', 'shared', 'tooling'],
    ],
    [
      'tools/test/desktop/verify-portable-storage.mjs',
      ['box', 'shared', 'tooling'],
    ],
    [
      'tools/test/desktop/verify-native-safety.mjs',
      ['box', 'shared', 'tooling', ...gameIds.map((id) => 'game:' + id)],
    ],
    [
      'tools/test/games/modern-art/verify-room-resume.mjs',
      ['box', 'shared', 'game:modern-art'],
    ],
    [
      'tools/analysis/desktop-upgrade/measure-tauri-restart.mjs',
      ['shared', 'tooling'],
    ],
    [
      'tools/analysis/desktop-upgrade/verify-lifecycle.mjs',
      ['shared', 'tooling', 'game:uno', 'game:modern-art'],
    ],
    [
      'tools/analysis/desktop-upgrade/compare-webview-profiles.mjs',
      ['shared', 'tooling'],
    ],
    [
      'tools/analysis/desktop-upgrade/measure-game-response.mjs',
      ['shared', 'tooling', 'game:modern-art', 'game:ra'],
    ],
    [
      'tools/analysis/desktop-upgrade/verify-uno-sync.mjs',
      ['shared', 'box', 'tooling', 'game:uno'],
    ],
    ['tools/analysis/package-upgrade/capacity-report.mjs', ['tooling']],
    ['tools/analysis/package-upgrade/source-capacity.mjs', ['tooling']],
    ['tools/analysis/package-upgrade/capacity-report.test.mjs', ['tooling']],
    ['tools/release/blob-reuse.test.mjs', ['tooling']],
  ]) {
    const selected = plan(item(script));
    assert.doesNotThrow(() => validateBatchScope(selected, required.join(',')));
    for (const missing of required)
      assert.throws(
        () =>
          validateBatchScope(
            selected,
            required.filter((scope) => scope !== missing).join(',') || 'box',
          ),
        /outside/,
      );
  }
});

test('dense Power Grid pilot requires both shared and game scope, without narrowing the mixed suite', () => {
  const script = 'tools/test/platform/verify-public-screen-retirement-ui.mjs';
  const args = ['--phase=layout-baseline', '--risk-density'];
  const selected = plan(item(script, [...args, '--power-grid-pilot']));
  assert.doesNotThrow(() =>
    validateBatchScope(selected, 'shared,game:power-grid'),
  );
  for (const scope of ['game:power-grid', 'shared', 'shared,game:uno'])
    assert.throws(() => validateBatchScope(selected, scope), /outside/);
  assert.throws(
    () =>
      validateBatchScope(plan(item(script, args)), 'shared,game:power-grid'),
    /outside/,
  );
});

test('Pokemon layout mode is isolated without registering the legacy full polish matrix', () => {
  const script =
    'tools/test/games/pokemon-encounters/verify-pokemon-polish.mjs';
  const selected = plan(item(script, ['--layout-debug']));
  assert.doesNotThrow(() =>
    validateBatchScope(selected, 'game:pokemon-encounters'),
  );
  assert.throws(() => validateBatchScope(selected, 'game:uno'), /outside/);
  assert.throws(
    () => validateBatchScope(plan(item(script)), 'game:pokemon-encounters'),
    /outside/,
  );
});

test('Manila rules are isolated and the accounts scene also needs the shared host', () => {
  for (const file of [
    'games/manila/rules/rules.test.ts',
    'apps/server/src/manila.test.ts',
  ])
    assert.deepEqual(unitTestScopes(file), ['game:manila']);
  const selected = plan(item('tools/test/games/manila/verify-accounts.mjs'));
  assert.doesNotThrow(() => validateBatchScope(selected, 'shared,game:manila'));
  assert.throws(() => validateBatchScope(selected, 'game:manila'), /outside/);
  assert.throws(() => validateBatchScope(selected, 'game:uno'), /outside/);
});

test('installed Avalon verification requires exactly its shared dependencies', () => {
  const selected = plan(
    item('tools/test/platform/verify-installed-games.mjs', ['--only=avalon']),
  );
  assert.doesNotThrow(() =>
    validateBatchScope(selected, 'box,shared,tooling,game:avalon'),
  );
  assert.throws(
    () => validateBatchScope(selected, 'box,shared,tooling'),
    /outside/,
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/platform/verify-installed-games.mjs', [
            '--only=unknown',
          ]),
        ),
        'full',
      ),
    /Invalid/,
  );
  assert.deepEqual(unitTestScopes('games/avalon/bot/timing.test.ts'), [
    'game:avalon',
    'shared',
  ]);
});

test('scope is explicit, validated, and matches every exercised domain', () => {
  assert.throws(() => parseScope(undefined), /explicit test scope/);
  assert.throws(() => parseScope('game:unknown'), /Invalid/);
  assert.throws(() => parseScope('box,box'), /Invalid/);
  assert.throws(() => parseScope('full,box'), /Invalid/);
  assert.equal(
    allowsScope(parseScope('box'), ['box', 'game:modern-art']),
    false,
  );
  assert.equal(
    allowsScope(parseScope('box,game:modern-art'), ['box', 'game:modern-art']),
    true,
  );
  assert.equal(allowsScope(parseScope('box'), undefined), false);
});

test('rummikub has its own scope without opening another game matrix', () => {
  assert.deepEqual(parseScope('game:rummikub'), ['game:rummikub']);
  assert.deepEqual(unitTestScopes('games/rummikub/rules/rules.test.ts'), [
    'game:rummikub',
  ]);
  assert.equal(allowsScope(parseScope('game:rummikub'), ['shared']), false);
  assert.throws(
    () =>
      selectUnitTests(root, 'game:rummikub', [
        'games/modern-art/rules/rules.test.ts',
      ]),
    /outside/,
  );
  const script = 'tools/test/games/rummikub/verify-rummikub-ui.mjs';
  assert.doesNotThrow(() =>
    validateBatchScope(
      plan(item(script, ['--source-layout'])),
      'game:rummikub',
    ),
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(item(script, ['--entry-only'])),
        'box,game:rummikub',
      ),
    /outside/,
  );
});

test('uno checks are isolated from other games and mixed verification matrices', () => {
  assert.deepEqual(parseScope('game:uno'), ['game:uno']);
  for (const file of [
    'games/uno/rules/rules.test.ts',
    'apps/server/src/uno.test.ts',
    'apps/server/src/uno-worker.test.ts',
  ])
    assert.deepEqual(unitTestScopes(file), ['game:uno']);
  assert.doesNotThrow(() =>
    validateBatchScope(
      plan(item('tools/test/games/uno/verify-uno.mjs', ['--mode=ui'])),
      'game:uno',
    ),
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/games/rummikub/verify-rummikub-ui.mjs', [
            '--source-layout',
          ]),
        ),
        'game:uno',
      ),
    /outside/,
  );
});

test('the cross-game bot picker requires the full source catalog scope', () => {
  const script = 'tools/test/box/verify-uno-bot-style.mjs';
  const catalog = plan(item(script, ['--catalog']));
  assert.doesNotThrow(() =>
    validateBatchScope(plan(item(script)), 'box,game:uno'),
  );
  assert.throws(() => validateBatchScope(catalog, 'box,game:uno'), /outside/);
  assert.doesNotThrow(() =>
    validateBatchScope(
      catalog,
      ['box', ...gameIds.map((id) => `game:${id}`)].join(','),
    ),
  );
});

test('box selection excludes game and shared checks, while exact avatar filters remain available', () => {
  const selected = selectUnitTests(root, 'box');
  assert.ok(
    selected.selected.includes('apps/web/src/content/bot-names.test.ts'),
  );
  assert.ok(
    selected.selected.includes('apps/server/src/avatar-upload.test.ts'),
  );
  assert.equal(
    selected.unclassified.length,
    0,
    selected.unclassified.join('\n'),
  );
  for (const file of selected.selected)
    assert.deepEqual(unitTestScopes(file), ['box']);
  assert.ok(!selected.selected.includes('apps/server/src/platform.test.ts'));
  assert.throws(
    () =>
      selectUnitTests(root, 'box', ['games/modern-art/rules/rules.test.ts']),
    /outside/,
  );
  assert.deepEqual(
    selectUnitTests(root, 'box', ['apps/server/src/avatar.test.ts']).selected,
    ['apps/server/src/avatar.test.ts'],
  );
});

test('Avalon rules, service and portable checks remain within their own game scope', () => {
  assert.deepEqual(parseScope('game:avalon'), ['game:avalon']);
  for (const file of [
    'games/avalon/rules/rules.test.ts',
    'apps/server/src/avalon.test.ts',
    'apps/server/src/avalon-worker.test.ts',
  ])
    assert.deepEqual(unitTestScopes(file), ['game:avalon']);
  assert.doesNotThrow(() =>
    validateBatchScope(
      plan(item('tools/test/games/avalon/verify-avalon.mjs')),
      'game:avalon',
    ),
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(item('tools/test/games/uno/verify-uno.mjs')),
        'game:avalon',
      ),
    /outside/,
  );
});

test('each single game includes its service tests and excludes mixed matrices and other games', () => {
  for (const [id, serverFile] of [
    ['pokemon-encounters', 'pokemon-crash'],
    ['modern-art', 'modern-art'],
    ['power-grid', 'power-grid'],
  ]) {
    const selected = selectUnitTests(root, `game:${id}`).selected;
    assert.ok(selected.includes(`apps/server/src/${serverFile}.test.ts`));
    assert.ok(selected.includes(`games/${id}/rules/rules.test.ts`));
    for (const file of selected)
      assert.deepEqual(unitTestScopes(file), [`game:${id}`]);
    assert.ok(!selected.includes('apps/server/src/save-storage-games.test.ts'));
  }
});

test('shared changes select explicit dependencies and broad Vitest cannot silently run every game', () => {
  assert.throws(
    () => scopedVitestIncludes(root, undefined, ['run']),
    /explicit/,
  );
  const shared = selectUnitTests(root, 'shared').selected;
  assert.ok(shared.includes('apps/server/src/interactions.test.ts'));
  assert.ok(
    !shared.includes('packages/platform-core/src/modern-art-auction.test.ts'),
  );
  const affected = selectUnitTests(
    root,
    'shared,game:pokemon-encounters,game:modern-art',
  ).selected;
  assert.ok(
    affected.includes('packages/platform-core/src/modern-art-auction.test.ts'),
  );
  assert.ok(!affected.includes('apps/server/src/game-registry.test.ts'));
  assert.deepEqual(
    scopedVitestIncludes(root, undefined, [
      'run',
      'apps/server/src/avatar.test.ts',
    ]),
    ['apps/server/src/avatar.test.ts'],
  );
  assert.throws(
    () => selectUnitTests(root, 'box', ['apps/server/src']),
    /exact existing/,
  );
});

test('batch scope validates the entire matrix and real game selectors before anything starts', () => {
  assert.doesNotThrow(() =>
    validateBatchScope(
      plan(item('tools/test/box/verify-box-layout.mjs')),
      'box',
    ),
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/box/verify-box-layout.mjs'),
          item('tools/test/box/verify-box-debug.mjs'),
        ),
        'box',
      ),
    /outside/,
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(item('tools/test/platform/verify-modern-art.mjs')),
        'game:modern-art',
      ),
    /outside/,
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(item('tools/test/desktop/verify-player-display.mjs')),
        'game:modern-art',
      ),
    /outside/,
  );
  for (const script of [
    'tools/test/desktop/verify-player-display.mjs',
    'tools/test/platform/verify-rules-guides.mjs',
    'tools/test/platform/verify-interactions.mjs',
  ]) {
    assert.doesNotThrow(() =>
      validateBatchScope(
        plan(
          item(
            script,
            script.endsWith('verify-player-display.mjs')
              ? ['--game=modern-art', '--visual-audit']
              : ['--game=modern-art'],
          ),
        ),
        'game:modern-art',
      ),
    );
    assert.throws(
      () =>
        validateBatchScope(
          plan(item(script, ['--game=modern-art', '--game=power-grid'])),
          'full',
        ),
      /duplicate/,
    );
    assert.throws(
      () =>
        validateBatchScope(
          plan(item(script, ['--game=all', '--game=modern-art'])),
          'full',
        ),
      /duplicate/,
    );
  }
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/desktop/verify-player-display.mjs', ['--game=all']),
        ),
        'full',
      ),
    /does not support/,
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/desktop/verify-player-display.mjs', [
            '--game=modern-art',
            '--quick',
          ]),
        ),
        'game:modern-art',
      ),
    /outside/,
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(item('tools/test/box/verify-box-debug.mjs')),
        'box,game:power-grid',
      ),
    /outside/,
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/box/verify-box-debug.mjs', ['--game=modern-art']),
        ),
        'box',
      ),
    /no registered game filter/,
  );
  assert.throws(
    () => validateBatchScope(plan(item('unknown.mjs')), 'box'),
    /unregistered/,
  );
  assert.doesNotThrow(() =>
    validateBatchScope(plan(item('unknown.mjs')), 'full'),
  );
});

test('interaction verifier limits box and single-game checks without accepting mixed filters', () => {
  assert.doesNotThrow(() =>
    validateBatchScope(
      plan(
        item('tools/test/platform/verify-interactions.mjs', ['--shot-visuals']),
      ),
      'box,shared',
    ),
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/platform/verify-interactions.mjs', [
            '--shot-visuals',
          ]),
        ),
        'game:modern-art',
      ),
    /outside/,
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/platform/verify-interactions.mjs', [
            '--shot-visuals',
            '--box-only',
          ]),
        ),
        'full',
      ),
    /mutually exclusive/,
  );
  assert.doesNotThrow(() =>
    validateBatchScope(
      plan(item('tools/test/platform/verify-interactions.mjs', ['--box-only'])),
      'box,shared',
    ),
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(item('tools/test/platform/verify-interactions.mjs')),
        'box',
      ),
    /outside/,
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/platform/verify-interactions.mjs', [
            '--game=power-grid',
          ]),
        ),
        'game:modern-art',
      ),
    /outside/,
  );
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/platform/verify-interactions.mjs', [
            '--box-only',
            '--game=modern-art',
          ]),
        ),
        'full',
      ),
    /mutually exclusive/,
  );
});

test('bind generated bidding probes and reject mixing unsupported scopes and inputs', () => {
  const options = {
    scope: 'shared,game:modern-art',
    task: 'gallery',
    run: 'width',
    only: 'auction',
    sampling: ['--probe=width:960x650'],
  };
  const plan = buildScenePlan(root, options);
  assert.deepEqual(plan.tests[0].args, [
    'gallery',
    'width-auction',
    '--probe=width:960x650',
  ]);
  assert.match(plan.tests[0].evidence[0], /\/matrix\/width-auction\//);
  assert(
    plan.sceneInputs.files.some((f) => f.path.endsWith('viewport-matrix.mjs')),
  );
  for (const change of [
    { only: 'receipts' },
    { sampling: ['--probe=height:1x2'] },
    { sampling: ['--matrix=compare', ...options.sampling] },
    { only: undefined, joint: true },
  ])
    assert.throws(() => buildScenePlan(root, { ...options, ...change }));
});
test('real scoped entry lists selections without running product tests and rejects missing scope', () => {
  const isolatedEnv = { ...process.env };
  delete isolatedEnv.TABLEMAX_TEST_SCOPE;
  const listed = spawnSync(
    process.execPath,
    ['tools/test/runner/test-scoped.mjs', '--scope=box', '--list'],
    { cwd: root, encoding: 'utf8', windowsHide: true, env: isolatedEnv },
  );
  assert.equal(listed.status, 0, listed.stderr);
  const selection = JSON.parse(listed.stdout);
  assert.equal(selection.scope, 'box');
  assert.ok(selection.selected.length > 0);
  assert.ok(
    selection.selected.every((file) =>
      unitTestScopes(file).every((scope) => scope === 'box'),
    ),
  );
  const rejected = spawnSync(
    process.execPath,
    ['tools/test/runner/test-scoped.mjs'],
    {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
      env: isolatedEnv,
    },
  );
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /explicit test scope/);
});

test('menu-only validation requires shared and precisely the affected game scopes', () => {
  const menus = plan(
    item('tools/test/platform/verify-interactions.mjs', [
      '--menus-only',
      '--game=modern-art',
    ]),
  );
  assert.doesNotThrow(() =>
    validateBatchScope(menus, 'shared,game:modern-art'),
  );
  assert.throws(() => validateBatchScope(menus, 'game:modern-art'), /outside/);
  assert.throws(() => validateBatchScope(menus, 'box,shared'), /outside/);
  assert.throws(
    () =>
      validateBatchScope(
        plan(
          item('tools/test/platform/verify-interactions.mjs', [
            '--menus-only',
            '--box-only',
          ]),
        ),
        'full',
      ),
    /mutually exclusive/,
  );
});

test('opt-in layers partition the source and signed checks without changing the normal scope', () => {
  const all = selectUnitTests(root, 'full');
  const layer = (name, scope = 'full') =>
    selectUnitTests(root, scope, [], name);
  const quick = layer('quick'),
    source = layer('source'),
    signed = layer('signed');
  assert.deepEqual(
    [...source.selected, ...signed.selected].sort(),
    all.selected,
  );
  assert.deepEqual(source.omitted, signed.selected);
  assert.deepEqual(signed.omitted, source.selected);
  assert.deepEqual(signed.selected, [
    'apps/server/src/game-packages/preinstalled.test.ts',
    'apps/server/src/game-packages/service-integration.test.ts',
  ]);
  for (const file of quick.selected) assert(source.selected.includes(file));
  assert(
    quick.selected.includes('packages/platform-core/src/transfer.test.ts'),
  );
  assert(quick.selected.includes('packages/platform-core/src/room.test.ts'));
  assert(source.selected.includes('games/power-grid/rules/rules.test.ts'));
  for (const game of gameIds) {
    const scope = 'game:' + game;
    const sample = layer('quick', scope);
    assert(sample.selected.length > 0, game);
    assert(
      sample.selected.every((file) =>
        unitTestScopes(file).every((s) => s === scope),
      ),
    );
    assert.deepEqual(
      layer('source', scope).selected,
      selectUnitTests(root, scope).selected,
    );
  }
  assert.equal(layer('signed', 'box').selected.length, 0);
  assert.throws(() => layer('fast'), /layer/);
  assert.throws(
    () => selectUnitTests(root, 'full', [all.selected[0]], 'quick'),
    /exact files/,
  );
});

test('case filters must name one exact file and cannot silently alter a plan or run a broad scope', () => {
  for (const extra of [
    ['--match=no-file'],
    ['--layer='],
    ['--layer=quick', '--plan=missing.json'],
    ['--match=a', '--match=b'],
    ['--layer=quick', '--layer=source'],
  ]) {
    const result = spawnSync(
      process.execPath,
      ['tools/test/runner/test-scoped.mjs', '--list', '--scope=full', ...extra],
      { cwd: root, encoding: 'utf8', windowsHide: true },
    );
    assert.equal(result.status, 1, extra.join(' '));
    assert.match(
      result.stderr,
      /--match requires|Missing --layer|cannot modify|Duplicate/,
    );
    assert.equal(result.stdout, '');
  }
});
