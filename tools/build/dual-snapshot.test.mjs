import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createReadPhase } from './read-phase.mjs';
import { discover, inputsFor, unitsFor, lock } from './module-build.mjs';
import {
  claimPath,
  eachFile,
  frozenId,
  unitDirectory,
  buildDirectory,
} from './dual-inputs.mjs';

test('dual graph keeps required recipes and isolates platform, image and compression inputs', async () => {
  const phase = createReadPhase('dual-graph');
  const units = await unitsFor(await discover('uno'), phase, {
    production: true,
  });
  const consumers = new Map();
  for (const unit of units) {
    const input = await inputsFor({ ...unit, dual: true }, phase);
    assert.equal(input.profile, 'dual-v2');
    for (const f of input.files) {
      if (f.sha256 === 'resource-independent') continue;
      const paths = consumers.get(f.path) ?? [];
      paths.push(unit.id);
      consumers.set(f.path, paths);
    }
  }
  const expect = (file, ...ids) =>
    assert.deepEqual((consumers.get(file) ?? []).sort(), ids.sort(), file);
  expect('global.json', 'platform-native');
  expect('tools/build/Move-BuildCache.ps1');
  expect('tools/build/setup-desktop.mjs', 'platform-native', 'platform-node');
  expect('tools/build/service-brotli.mjs', 'platform-server');
  expect('tools/build/godot-web.mjs', 'platform-runtime');
  expect('tools/build/retry-chunks.mjs', 'game-uno-web');
  expect('apps/web/vite.config.ts');
  expect('apps/desktop/tauri-prototype/src/desktop/wkwebview.rs');
  expect('apps/desktop/adapters/client.ts', 'platform-box');
  expect('assets/games/uno/introduction-1-v1.svg', 'game-uno-resources-common');
  expect('games/uno/table/index.tsx', 'game-uno-web');
  expect('games/uno/web/index.tsx', 'game-uno-web');
  expect('games/uno/rules/index.ts', 'game-uno-rules', 'game-uno-bot');
  expect(
    'pnpm-lock.yaml',
    ...units.filter((u) => u.kind !== 'runtime').map((u) => u.id),
  );
  expect('.node-version', ...units.map((u) => u.id));
  // The ordinary route remains conservative until joint cutover.
  const old = await inputsFor(
    units.find((u) => u.id === 'platform-box'),
    phase,
  );
  assert(old.files.some((f) => f.path === 'global.json'));
  assert(old.files.some((f) => f.path === 'tools/build/Move-BuildCache.ps1'));
});

test('portable assembly rejects equivalent and escaping names', () => {
  const seen = new Set();
  claimPath(seen, '游戏/Café.svg');
  for (const bad of [
    '游戏/CAFE\u0301.svg',
    '游戏/Café.svg',
    '/root',
    'd:/root',
    'x/../z',
    'x\\y',
    'x//y',
    'a./y',
    'a /y',
  ])
    assert.throws(() => claimPath(seen, bad));
  assert.throws(() => unitDirectory('../up', true));
  assert.notEqual(
    unitDirectory('platform-box', true),
    unitDirectory('platform-box'),
  );
  assert.equal(
    buildDirectory(true, true),
    resolve('build/dual/shared-runtime'),
  );
  assert.equal(buildDirectory(false, false), resolve('build/desktop'));
});

test('v2 identity binds actual outputs and metadata, never clock fields or paths', () => {
  const first = {
    id: 'game-uno-web',
    fingerprint: 'abcd',
    files: [{ path: 'index.js', sha256: 'ff', bytes: 1 }],
  };
  const data = {
    schemaVersion: 2,
    version: '1.0.1',
    buildVersion: '1.0.1.0',
    assemblerSha256: 'x',
    modules: [{ id: 'uno' }],
    units: [first],
  };
  const digest = frozenId(data);
  assert.equal(
    frozenId({
      ...data,
      units: [{ ...first, durationMs: 99, directory: 'other' }],
    }),
    digest,
  );
  for (const change of [
    { schemaVersion: 1 },
    { modules: [] },
    { sharedRuntime: true },
    { buildVersion: '1.0.1.1' },
    { units: [{ ...first, files: [] }] },
  ])
    assert.notEqual(frozenId({ ...data, ...change }), digest);
});

test('overlapping publishers cannot begin a second critical section', async () => {
  const key = 'dual-lock-test-' + process.pid;
  await lock(key, async () =>
    assert.rejects(
      lock(key, () => assert.fail('entered twice')),
      /busy/,
    ),
  );
  await lock(key, async () => true);
});

test('file batches are bounded and wait for their peers when a write fails', async () => {
  let active = 0,
    peak = 0;
  const done = [];
  await assert.rejects(
    eachFile(
      Array.from({ length: 16 }, (_, i) => i),
      true,
      async (i) => {
        active++;
        peak = Math.max(active, peak);
        try {
          if (i === 1) throw Error('injected write failure');
          await new Promise((resolve) => setImmediate(resolve));
          done.push(i);
        } finally {
          active--;
        }
      },
    ),
    /injected write failure/,
  );
  assert.equal(active, 0);
  assert.equal(peak, 7);
  assert.deepEqual(done, [0, 2, 3, 4, 5, 6, 7]);
});
