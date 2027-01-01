import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { combineRegistry, owners } from '../registry/index.mjs';
import {
  platformPlan,
  exactNodePlan,
  registrationProblems,
  requiredTargets,
  routePath,
} from './platform-plan.mjs';
import {
  selectUnitTests,
  registeredScopes,
  registeredScenes,
  presetCandidates,
  gameIds,
} from './scopes.mjs';
import { fingerprint } from './evidence.mjs';

test('registration refuses aliases, duplicates, unsafe paths and unknown scopes', () => {
  const row = ['tools/test/a.test.mjs', ['tooling']];
  for (const bad of [
    [row, row],
    [row, ['tools/test/A.test.mjs', ['tooling']]],
    [['tools/../test.mjs', ['tooling']]],
    [['tools/test/a.mjs', ['invalid']]],
    [['tools/test/a.mjs', { scopes: ['shared'], preset: { complete: false } }]],
    [['tools/test/a.mjs', { scopes: ['shared'], runtime: 'shell' }]],
    [['tools/test/a.mjs', { scopes: ['shared'], reads: ['../outside'] }]],
    [
      [
        'tools/test/a.mjs',
        { scopes: ['shared'], reads: ['tools/in', 'tools/in'] },
      ],
    ],
    [['tools/test/a.mjs', { scopes: ['shared'], reads: 'tools/in' }]],
    [['tools/test/a.mjs', { scopes: ['shared'], runOn: 'linux' }]],
    [['apps/entry.test.ts', { scopes: ['shared'], reads: ['../wrong.ts'] }]],
    [
      [
        'apps/entry.test.ts',
        { scopes: ['shared'], reads: ['apps/entry.ts'], runOn: 'macos' },
      ],
    ],
    [['apps/entry.test.ts', { scopes: ['shared'], reads: [] }]],
    [
      [
        'tools/test/a.mjs',
        { scopes: ['shared'], scene: 'sample', jointArgs: ['--write=/tmp'] },
      ],
    ],
    [
      [
        'tools/test/a.test.mjs',
        { scopes: ['shared'], localOnly: true, preset: { complete: false } },
      ],
    ],
  ])
    assert.throws(() => combineRegistry({ shared: bad }));
  assert.throws(
    () => combineRegistry({ shared: [row], macos: [row] }),
    /Duplicate/,
  );
});

test('all discovered project tests have registered scopes, including dynamic game scopes', () => {
  const files = execFileSync(
    'git',
    [
      'ls-files',
      '-co',
      '--exclude-standard',
      '-z',
      '--',
      'tools',
      'apps',
      'packages',
      'games',
    ],
    { encoding: 'utf8' },
  )
    .split('\0')
    .filter((path) => /\.test\.(mjs|ts)$/.test(path));
  assert.deepEqual(registrationProblems(process.cwd(), files), {
    missing: [],
    unknown: [],
  });
  assert.deepEqual(
    registrationProblems(process.cwd(), ['tools/unowned.test.mjs']).unknown,
    ['tools/unowned.test.mjs'],
  );
  assert.equal(selectUnitTests(process.cwd(), 'full').unclassified.length, 0);
  assert.equal(
    new Set(registeredScenes().map((s) => s.id)).size,
    registeredScenes().length,
  );
  const preset = presetCandidates(process.cwd());
  assert.equal(new Set(preset.map((c) => c.script)).size, preset.length);
  assert.deepEqual(registeredScopes('tools/dev/mac.test.mjs'), [
    'shared',
    'tooling',
  ]);
  assert.deepEqual(registeredScopes('tools/dev/local.test.mjs'), [
    'tooling',
    'shared',
  ]);
  for (const game of gameIds)
    assert(selectUnitTests(process.cwd(), 'game:' + game).selected.length);
  assert.equal(owners.get('tools/dev/local.test.mjs'), 'windows');
  assert.equal(owners.get('tools/dev/mac.test.mjs'), 'macos');
});

test('a service child built by esbuild owns its transitive inputs on both platforms', () => {
  const root = process.cwd();
  const script = 'apps/server/src/entry.test.ts';
  const change = 'apps/server/src/macos-loopback.ts';
  const options = { scope: 'full', paths: [change] };
  const mac = platformPlan(root, { ...options, target: 'darwin-arm64' });
  const win = platformPlan(root, { ...options, target: 'win32-x64' });
  assert.deepEqual(mac.obligations, win.obligations);
  assert.deepEqual(mac.blocked, []);
  for (const plan of [mac, win]) {
    const tests = plan.tests.filter((t) => t.script === script);
    assert.equal(tests.length, 1);
    assert.equal(tests[0].runtime, 'vitest');
    assert(!tests[0].inputs.complete);
    assert(
      fingerprint(root, tests[0]).value.files.some((f) => f.path === change),
    );
    assert(plan.pending.some((t) => t.id === plan.target + '/host-lifecycle'));
  }
  const limited = platformPlan(root, {
    ...options,
    scope: 'shared,tooling',
    target: 'darwin-arm64',
  });
  assert(limited.blocked.includes(script));
  assert(!limited.tests.some((t) => t.script === script));
});

test('select before routing, never count platform work as covered by mocks', () => {
  const root = process.cwd(),
    paths = [
      'apps/desktop/tauri-prototype/src/macos.rs',
      'apps/desktop/native/Bridge.js',
    ];
  const win = platformPlan(root, {
    target: 'win32-x64',
    scope: 'shared,tooling',
    paths,
  });
  const mac = platformPlan(root, {
    target: 'darwin-arm64',
    scope: 'shared,tooling',
    paths,
  });
  assert.deepEqual(win.obligations, mac.obligations);
  assert(win.pending.some((x) => x.id === 'darwin-arm64/host-lifecycle'));
  assert(mac.pending.some((x) => x.id === 'win32-x64/host-lifecycle'));
  assert(win.tests.some((x) => x.script === 'tools/dev/mac.test.mjs'));
  assert(!win.tests.some((t) => t.script.endsWith('macos-entry.test.mjs')));
  assert(mac.tests.some((t) => t.script.endsWith('macos-entry.test.mjs')));
  const both = platformPlan(root, {
    target: 'win32-x64',
    scope: 'shared,tooling',
    paths: [
      'apps/desktop/native/DesktopContext.cs',
      'apps/desktop/tauri-prototype/src/service.rs',
    ],
  });
  assert(both.tests.some((t) => t.script.endsWith('windows-entry.test.mjs')));
  assert(both.pending.some((t) => t.id.endsWith('macos-entry.test.mjs')));
  assert(
    !presetCandidates(root).some((t) =>
      /(?:macos|windows)-entry\.test\.mjs$/.test(t.script),
    ),
  );
  assert(!win.tests.some((x) => x.script.endsWith('.rs')));
  assert.deepEqual(requiredTargets('tools/build/setup-desktop.test.mjs'), [
    'win32-x64',
  ]);
  assert.deepEqual(requiredTargets('tools/test/games/uno/verify-uno.mjs'), [
    'win32-x64',
  ]);
  assert.deepEqual(requiredTargets('tools/test/desktop/macos-entry.test.mjs'), [
    'darwin-arm64',
  ]);
  assert.deepEqual(requiredTargets('tools/dev/mac.test.mjs'), [
    'win32-x64',
    'darwin-arm64',
  ]);
  const outside = platformPlan(root, {
    target: 'win32-x64',
    scope: 'box',
    paths,
  });
  assert(outside.blocked.includes('tools/dev/mac.test.mjs'));
  assert(!outside.tests.length);
  for (const file of [
    'tools/dev/mac-app.mjs',
    'tools/dev/mac-installer.mjs',
    'apps/desktop/macos/Installer.swift',
    'apps/desktop/macos/InstallKit.swift',
    'tools/test/desktop/check-macos-install.swift',
    'apps/desktop/tauri-prototype/src/macos_install.rs',
    'apps/desktop/tauri-prototype/src/macos_quit.rs',
  ])
    assert.deepEqual(routePath(file).targets, ['darwin-arm64']);
  assert.deepEqual(
    routePath('apps/desktop/tauri-prototype/src/main.rs').targets,
    ['win32-x64', 'darwin-arm64'],
  );
  const ui = platformPlan(root, {
    target: 'win32-x64',
    scope: 'game:uno',
    paths: ['games/uno/table/index.tsx'],
  });
  assert(ui.pending.some((t) => t.id === 'darwin-arm64/game/uno'));
  assert(ui.pending.some((t) => t.id === 'win32-x64/game/uno'));
});

test('wrong OS, missing binary or a simulated result cannot stand in for native evidence', () => {
  const root = process.cwd(),
    item = {
      runtime: 'node',
      script: 'tools/test/desktop/adapter-contract.test.mjs',
      args: [],
      inputs: { complete: true },
    };
  const mock = fingerprint(root, item);
  const incomplete = fingerprint(root, { ...item, nativeHost: 'winforms' });
  assert.equal(incomplete.reusable, false);
  assert.notEqual(mock.key, incomplete.key);
  assert.throws(
    () => fingerprint(root, { ...item, nativeHost: 'other' }),
    /Unknown native/,
  );
  assert.throws(
    () =>
      fingerprint(root, {
        ...item,
        environmentProviders: [
          process.platform === 'win32' ? 'wkwebview' : 'webview2',
        ],
      }),
    /environment required/,
  );
});

test('explicit tool and type inputs retain all readers without dispatching a native harness as a portable script', () => {
  const paths = [
    'apps/desktop/native/ServiceProcess.cs',
    'tools/test/support/service-stop-child.mjs',
    'tools/test/support/service-stop-harness.cs',
    'apps/desktop/src/update-types.ts',
    'apps/server/src/product-input.d.mts',
    'eslint.config.mjs',
  ];
  const plan = platformPlan(process.cwd(), {
    scope: 'full',
    target: 'darwin-arm64',
    paths,
  });
  for (const p of paths) assert(!plan.blocked.includes(p), p);
  for (const check of [
    'tools/test/desktop/adapter-contract.test.mjs',
    'tools/build/dual-inputs.test.mjs',
  ])
    assert(plan.tests.some((t) => t.script === check));
  assert(
    plan.pending.some(
      (item) =>
        item.id === 'win32-x64/tools/test/desktop/verify-service-stop.mjs' &&
        item.mode === 'manual',
    ),
  );
  assert(
    !plan.obligations.some(
      (item) =>
        item.id === 'darwin-arm64/tools/test/desktop/verify-service-stop.mjs',
    ),
  );
  assert(
    plan.pending.some(
      (item) =>
        item.id === 'darwin-arm64/tools/build/dependency-boundaries.test.mjs',
    ),
  );
});

test('exact Node selectors require reviewed presets, their complete scope and a compatible local target', () => {
  const root = process.cwd(),
    path = 'tools/maintenance/read-doc.test.mjs';
  const select = (files, scope = 'tooling', target = 'darwin-arm64') =>
    exactNodePlan(root, scope, files, target);
  const plan = select([path.replaceAll('/', '\\')]);
  assert.equal(plan.version, 2);
  assert.equal(plan.tests.length, 1);
  assert.deepEqual(plan.tests[0].nodeArgs, ['--test']);
  assert.equal(plan.tests[0].script, path);
  assert.throws(() => select([path, path]), /Duplicate/);
  assert.throws(
    () =>
      select(
        ['tools/test/desktop/macos-entry.test.mjs'],
        'shared,tooling',
        'win32-x64',
      ),
    /requires darwin/,
  );
  assert.throws(() => select(['tools/dev/mac.test.mjs']), /outside/);
  for (const file of [
    'tools/maintenance/read-doc.mjs',
    '../test.mjs',
    'tools/pilot/test/room.test.mjs',
    'missing.test.mjs',
  ])
    assert.throws(() => select([file], 'full'), /registered Node preset/);
});
