import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dirname } from 'node:path';
import {
  registeredScenes,
  validateBatchScope,
} from '../test/runner/scopes.mjs';
import {
  sceneIdentity,
  scenePathSpec,
  sceneSize,
  sceneSpec,
  sceneTargets,
  validateAppearance,
} from './scene-spec.mjs';

const example = {
  scene: 'a',
  label: 'before',
  seed: 4,
  seats: 4,
  revision: 10,
  input: 'a'.repeat(64),
  signature: 'b'.repeat(64),
};
const stamp = sceneIdentity(example, 'host', 0);

test('reviewed patches bind the measured version, source, build, seat and declared properties', () => {
  const spec = sceneSpec(
    process.cwd(),
    'tools/test/games/modern-art/scene.json',
  );
  const values = spec.fields.map((f) => f.start);
  const patch = { version: 2, stamp, values };
  assert.deepEqual(validateAppearance(spec, stamp, patch), {});
  values[0] = 2;
  values[spec.curve.indices[0]] = 0.12;
  assert.deepEqual(validateAppearance(spec, stamp, patch), {
    '--ma-light-offset': '2px',
    '--ma-ease': 'cubic-bezier(0.12, 0.65, 0.22, 1)',
  });
  for (const other of [
    { revision: 11 },
    { generation: 2 },
    { branch: 1 },
    { name: 'lobby-host-ready-2.png' },
    { signature: 'c'.repeat(64) },
    { input: 'd'.repeat(64) },
    { label: 'after' },
    { scene: 'b' },
    { seed: 5 },
    { seats: 5 },
  ])
    assert.throws(() =>
      validateAppearance(
        spec,
        sceneIdentity({ ...example, ...other }, 'host', 0),
        patch,
      ),
    );
  for (const device of ['desktop', 'phone']) {
    const own = sceneIdentity(example, device, 1);
    assert.notEqual(own, sceneIdentity(example, device, 2));
    assert.throws(() => validateAppearance(spec, own, patch));
  }
  assert.throws(() => sceneIdentity(example, 'host', 1));
  for (const bad of ['2px', {}, 0.3, Infinity, NaN, 9999])
    assert.throws(() =>
      validateAppearance(spec, stamp, {
        ...patch,
        values: [bad, ...values.slice(1)],
      }),
    );
  assert.throws(() =>
    validateAppearance(spec, stamp, { ...patch, style: 'x' }),
  );
  assert.throws(() =>
    validateAppearance(spec, stamp, { ...patch, values: [2] }),
  );
  assert.throws(() =>
    validateAppearance(spec, stamp, { ...patch, version: 1 }),
  );
});
test('path parameters are resolved by name even when reordered, and private endpoints are rejected', () => {
  const spec = sceneSpec(
    process.cwd(),
    'tools/test/games/modern-art/scene.json',
  );
  const path = {
    anchors: ['lot', 'buyer'],
    bend: '--ma-flight-bend',
    rise: '--ma-flight-rise',
    limit: '--ma-flight-cap',
    duration: '--ma-flight-time',
  };
  const fields = spec.fields.slice().reverse();
  const tested = scenePathSpec(path, spec.anchors, fields);
  for (const k of ['rise', 'bend', 'duration', 'limit']) {
    assert.equal(fields[tested[k]].name, path[k]);
    assert.equal(spec.fields[spec.path[k]].name, path[k]);
  }
  for (const change of [
    { anchors: ['bid', 'buyer'] },
    { anchors: ['lot', 'lot'] },
    { anchors: ['unknown', 'buyer'] },
    { rise: path.duration },
    { duration: path.limit },
    { bend: path.rise },
    { limit: 'missing' },
  ]) {
    assert.throws(() =>
      scenePathSpec({ ...path, ...change }, spec.anchors, spec.fields),
    );
  }
});
test('only declared public probes cross device boundaries; reject unrelated roles and invalid sizes', () => {
  const paths = new Set(
    registeredScenes()
      .filter((s) => !s.script.includes('/platform/'))
      .map((s) => dirname(s.script).replaceAll('\\', '/') + '/scene.json'),
  );
  for (const path of paths) {
    const spec = sceneSpec(process.cwd(), path);
    const host = sceneTargets(spec, 'host');
    assert(host.every((a) => a.role === 'public' || a.role === 'host'));
    assert(sceneTargets(spec, 'phone').every((a) => a.role !== 'host'));
    assert.deepEqual(
      validateAppearance(spec, stamp, {
        values: spec.fields.map((f) => f.start),
        stamp,
        version: 2,
      }),
      {},
    );
    assert.throws(() => sceneTargets(spec, 'unknown'));
  }
  assert.throws(() => sceneSize('phone', 620, 568));
  assert.throws(() => sceneSize('phone', Infinity, 600));
  assert.throws(() => sceneSize('desktop', 99999, 700));
  assert.deepEqual(sceneSize('phone', 320, 568), { width: 320, height: 568 });
});
test('the live lab inherits the actual fixture scope and cannot open a window during verification', () => {
  const plan = (...args) => ({
    version: 1,
    tests: [{ script: 'tools/dev/scene-lab.mjs', args }],
  });
  const scope = 'tooling,shared,game:uno';
  validateBatchScope(plan('--case=circle'), scope);
  validateBatchScope(plan('--case=start', '--game=uno'), scope);
  assert.throws(() =>
    validateBatchScope(plan('--case=start', '--game=ra'), scope),
  );
  assert.throws(() =>
    validateBatchScope(plan('--case=start', '--game=uno', '--game=ra'), scope),
  );
  for (const args of [
    ['--case=council'],
    ['--case=circle', '--interactive'],
    ['--case=circle', '--case=circle'],
    ['--case=missing'],
  ])
    assert.throws(() => validateBatchScope(plan(...args), scope));
});
