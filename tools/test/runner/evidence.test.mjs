import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { resolve, sep, join } from 'node:path';
import {
  fingerprint,
  EvidenceIndex,
  fileRecord,
  localFile,
  atomicJson,
  createFingerprintStage,
  validNativeReport,
  keyOf,
} from './evidence.mjs';

test('native proof binds an actual execution, host, engine, payload and each restored variant', (t) => {
  const { root, index } = fixture(t);
  const assembly = '1'.repeat(64),
    snapshot = '2'.repeat(64),
    hostSha256 = '3'.repeat(64);
  const value = {
    command: { script: 'tools/test/desktop/verify-dual-windows.mjs' },
    combination: { snapshot, assembly, variants: ['uno:'] },
    evidenceRequirements: { resultFile: 'native-runtime.json' },
    environment: {
      platform: 'win32',
      architecture: 'x64',
      nativeHost: 'winforms',
      providers: { webview2: ['123.0.0.0'] },
      runtimeFiles: [
        { path: 'build/dual/desktop/TableMax.exe', sha256: hostSha256 },
      ],
    },
    gaps: [],
  };
  const binding = { value, key: keyOf(value), reusable: true };
  const result = {
    version: 1,
    kind: 'native-host',
    nativeHost: 'winforms',
    target: 'win32-x64',
    result: 'passed',
    hostSha256,
    snapshot,
    assembly,
    engineVersion: '123.0.0.0',
    checks: [
      {
        game: 'uno',
        variant: null,
        release: '4'.repeat(64),
        decisions: 1,
        drains: 2,
        engineVersion: '123.0.0.0',
      },
    ],
  };
  assert(validNativeReport(binding, result));
  for (const change of [
    { kind: 'browser' },
    { hostSha256: assembly },
    { target: 'darwin-arm64' },
    { engineVersion: '124' },
    { assembly: snapshot },
    { checks: [] },
    { checks: [{ ...result.checks[0], drains: 1 }] },
    { checks: [{ ...result.checks[0], decisions: 0 }] },
    { checks: [{ ...result.checks[0], variant: 'other' }] },
  ])
    assert(!validNativeReport(binding, { ...result, ...change }));
  assert(
    !validNativeReport(
      {
        value: {
          ...value,
          command: { script: 'tools/test/desktop/adapter-contract.test.mjs' },
        },
      },
      result,
    ),
  );
  assert(!validNativeReport(binding, { status: 'passed' }));
  const report = 'run/native-runtime.json',
    exec = 'run/execution.json';
  atomicJson(root, report, result);
  assert.throws(() => index.save(binding, [report]), /execution record/);
  const receipt = {
    status: 'passed',
    code: 0,
    signal: null,
    complete: true,
    binding: value,
    artifacts: [fileRecord(root, report)],
  };
  atomicJson(root, exec, { ...receipt, code: 1 });
  assert.throws(() => index.save(binding, [report, exec]), /Incomplete native/);
  atomicJson(root, exec, receipt);
  index.save(binding, [report, exec]);
  assert(index.find(binding).proof);
  atomicJson(root, report, { result: 'passed' });
  assert(!index.find(binding).proof);
});

function fixture(t) {
  const parent = resolve(process.env.TABLEMAX_TASK_TMP ?? 'tmp');
  assert(parent === resolve('tmp') || parent.startsWith(resolve('tmp') + sep));
  mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'verification-evidence-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'check.mjs'), "import './subject.mjs';\n");
  writeFileSync(join(root, 'subject.mjs'), 'export const value = 1;\n');
  writeFileSync(join(root, 'resource.dat'), 'original resource');
  writeFileSync(join(root, 'result.json'), '{"result":"passed"}');
  const item = {
    runtime: 'node',
    script: 'check.mjs',
    args: [],
    inputs: { complete: true, files: ['resource.dat'] },
    combination: {
      game: 'uno',
      kind: 'fast-natural',
      seats: 2,
      seeds: [17, 319],
    },
  };
  return { root, item, index: new EvidenceIndex(root, 'evidence') };
}

test('one phase shares byte reads and environment queries; fresh phases rehash same-length changed inputs', (t) => {
  const { root, item } = fixture(t),
    stage = createFingerprintStage();
  const configured =
    process.platform === 'win32'
      ? { ...item, environmentProviders: ['powershell'] }
      : item;
  const first = fingerprint(root, configured, { stage });
  const second = fingerprint(root, configured, { stage });
  assert.equal(second.key, first.key);
  assert.equal(second.metrics.reads, 0);
  assert.equal(second.metrics.environmentQueries, 0);
  assert.ok(first.metrics.reads > 0);
  if (process.platform === 'win32')
    assert.equal(first.metrics.environmentQueries, 1);
  writeFileSync(join(root, 'subject.mjs'), 'export const value = 2;\n');
  const next = fingerprint(root, configured);
  assert.notEqual(next.key, first.key);
  assert.ok(next.metrics.reads > 0);
});
test('reuse binds transitive source, resources, parameters, combinations, environment and actual runtime bytes', (t) => {
  const { root, item, index } = fixture(t);
  const first = fingerprint(root, item);
  index.save(first, ['result.json']);
  assert.ok(index.find(first).proof);
  for (const changed of [
    { ...item, args: ['--entry-only'] },
    { ...item, combination: { ...item.combination, kind: 'fixed' } },
    { ...item, combination: { ...item.combination, seeds: [17, 320] } },
    { ...item, environment: { webview: 'different' } },
    { ...item, resultFile: 'required.json' },
    { ...item, evidence: ['extra-proof.json'] },
  ])
    assert.equal(index.find(fingerprint(root, changed)).proof, undefined);
  writeFileSync(join(root, 'subject.mjs'), 'export const value = 2;\n');
  assert.equal(index.find(fingerprint(root, item)).proof, undefined);
  writeFileSync(join(root, 'subject.mjs'), 'export const value = 1;\n');
  writeFileSync(join(root, 'resource.dat'), 'changed resource');
  assert.equal(index.find(fingerprint(root, item)).proof, undefined);
  writeFileSync(join(root, 'sealed.exe'), 'first executable');
  const native = { ...item, runtimeFiles: [join(root, 'sealed.exe')] };
  const nativeBinding = fingerprint(root, native);
  index.save(nativeBinding, ['result.json']);
  writeFileSync(join(root, 'sealed.exe'), 'other executable');
  assert.equal(index.find(fingerprint(root, native)).proof, undefined);
});
test('missing, failed, incomplete, corrupt and modified evidence are rejected without fallback scans', (t) => {
  const { root, item, index } = fixture(t),
    binding = fingerprint(root, item);
  assert.equal(index.find(binding).proof, undefined);
  const proof = index.save(binding, ['result.json']);
  const path = join(root, 'evidence', binding.key + '.json');
  for (const changed of [
    { ...proof, status: 'failed' },
    { ...proof, complete: false },
    { ...proof, artifacts: [] },
    { ...proof, binding: {} },
  ]) {
    writeFileSync(path, JSON.stringify(changed));
    assert.equal(index.find(binding).proof, undefined);
  }
  writeFileSync(path, 'broken');
  assert.equal(index.find(binding).proof, undefined);
  index.save(binding, ['result.json']);
  writeFileSync(join(root, 'result.json'), '{"result":"failed"}');
  assert.equal(index.find(binding).proof, undefined);
  rmSync(join(root, 'result.json'));
  assert.equal(index.find(binding).proof, undefined);
  assert.equal(
    index.find(
      fingerprint(root, {
        ...item,
        inputs: { ...item.inputs, complete: false },
      }),
    ).proof,
    undefined,
  );
});
test('legacy audit requires hash-bound original method/environment instead of invented current fields', (t) => {
  const { root, item, index } = fixture(t),
    binding = fingerprint(root, item);
  const audit = {
    format: 1,
    status: 'passed',
    complete: true,
    binding: binding.value,
    original: 'result.json',
    artifacts: [fileRecord(root, 'result.json')],
  };
  atomicJson(root, 'audit.json', audit);
  assert.throws(
    () => index.importAudited(binding, 'audit.json'),
    /Original evidence/,
  );
  atomicJson(root, 'original.json', {
    result: 'passed',
    complete: false,
    binding: binding.value,
  });
  atomicJson(root, 'audit.json', {
    ...audit,
    original: 'original.json',
    artifacts: [fileRecord(root, 'original.json')],
  });
  assert.throws(
    () => index.importAudited(binding, 'audit.json'),
    /Original evidence/,
  );
  atomicJson(root, 'original.json', {
    result: 'passed',
    complete: true,
    binding: binding.value,
  });
  atomicJson(root, 'audit.json', {
    ...audit,
    original: 'original.json',
    artifacts: [fileRecord(root, 'original.json')],
  });
  index.importAudited(binding, 'audit.json');
  assert.ok(index.find(binding).proof);
  writeFileSync(join(root, 'original.json'), 'changed');
  assert.equal(index.find(binding).proof, undefined);
  if (process.platform === 'win32') {
    const mixed = join(root.toLowerCase(), 'check.mjs');
    assert.equal(
      readFileSync(localFile(root, mixed), 'utf8'),
      readFileSync(join(root, 'check.mjs'), 'utf8'),
    );
  }
  assert.throws(() => localFile(root, '../outside'), /escapes/);
  assert.throws(() => atomicJson(root, '../outside.json', {}), /escapes/);
  assert.ok(readFileSync(join(root, 'audit.json')).length);
});

test('a shared planning pass preserves transitive order, cycles, gaps and compiler aliases across different checks', (t) => {
  const { root, item } = fixture(t);
  writeFileSync(
    join(root, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        baseUrl: '.',
        paths: { '@tablemax/local': ['./branch.ts'] },
      },
    }),
  );
  writeFileSync(
    join(root, 'branch.ts'),
    "import './leaf.mjs';import './missing.mjs';",
  );
  writeFileSync(join(root, 'leaf.mjs'), "import './branch.ts';");
  writeFileSync(
    join(root, 'other.mjs'),
    "import './subject.mjs';import '@tablemax/unknown';",
  );
  writeFileSync(join(root, 'subject.mjs'), "import '@tablemax/local';");
  const next = { ...item, script: 'other.mjs' };
  const stage = createFingerprintStage();
  const first = fingerprint(root, item, { stage }),
    second = fingerprint(root, next, { stage });
  assert.deepEqual(second.value, fingerprint(root, next).value);
  assert.deepEqual(first.value, fingerprint(root, item).value);
  assert.equal(second.metrics.reads, 1);
  assert.equal(second.reusable, false);
  assert.equal(
    second.value.files.filter((f) => f.path === 'leaf.mjs').length,
    1,
  );
  assert.deepEqual(second.value.gaps, [
    'Unresolved import: branch.ts -> ./missing.mjs',
    'Unresolved workspace dependency: @tablemax/unknown',
  ]);
  writeFileSync(join(root, 'missing.mjs'), 'export {};');
  const fixed = fingerprint(root, next);
  assert.equal(fixed.value.gaps.length, 1);
  assert.notEqual(fixed.key, second.key);
  writeFileSync(join(root, 'subject.mjs'), "import '../not-in-fixture.mjs';");
  assert.throws(
    () => fingerprint(root, { ...next, inputs: { files: ['../outside.mjs'] } }),
    /escapes/,
  );
  writeFileSync(
    join(root, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: {} }),
  );
  writeFileSync(join(root, 'subject.mjs'), "import '@tablemax/local';");
  const changed = fingerprint(root, item);
  assert.deepEqual(changed.value.gaps, [
    'Unresolved workspace dependency: @tablemax/local',
  ]);
});
