import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { zipFiles } from '../../release/game-package-format.mjs';
import { accountZip, ownersByBlob } from './capacity-report.mjs';
import { compareUnits } from './source-capacity.mjs';

const sample = [
  { path: 'web/价格.js', data: Buffer.from('const price = 7;\n'.repeat(12)) },
  { path: 'bots/test.cjs', data: Buffer.from('module.exports = 0;') },
];
const manifest = sample.map(({ path, data }) => ({ path, bytes: data.length }));

test('measure new, removed and same-length units without hiding output or recipe changes', () => {
  const original = {
    id: 'rules',
    fingerprint: 'old',
    bytes: 90,
    deflateBytes: 60,
    files: [{ path: 'rules.js', sha256: 'before' }],
  };
  const prior = [
    original,
    { ...original, id: 'removed' },
    { ...original, id: 'same' },
  ];
  const next = [
    {
      ...original,
      files: [{ path: 'rules.js', sha256: 'after' }],
      deflateBytes: 58,
    },
    { ...original, id: 'added' },
    { ...original, id: 'same', fingerprint: 'new' },
  ];
  const rows = compareUnits(next, prior);
  assert.deepEqual(
    rows.map(({ id, bytes, deflateBytes, inputsChanged, outputChanged }) => [
      id,
      bytes,
      deflateBytes,
      inputsChanged,
      outputChanged,
    ]),
    [
      ['added', 90, 60, true, true],
      ['removed', -90, -60, true, true],
      ['rules', 0, -2, false, true],
      ['same', 0, 0, true, false],
    ],
  );
  assert.throws(
    () => compareUnits(next, [...prior, original]),
    /Duplicate baseline unit/,
  );
});

test('partition compressed file bytes and ZIP overhead without relying on manifest order', () => {
  const zip = zipFiles(sample);
  const measured = accountZip(zip, manifest);
  assert.equal(measured.raw, sample[0].data.length + sample[1].data.length);
  assert.equal(measured.compressed + measured.overhead, zip.length);
  assert.equal(
    measured.overhead,
    22 +
      sample.reduce(
        (total, f) => total + 30 + 46 + 2 * Buffer.byteLength(f.path),
        0,
      ),
  );
  for (const { path, data } of sample)
    assert.equal(
      measured.files.find((f) => f.path === path).compressed,
      deflateRawSync(data, { level: 9 }).length,
    );
});

test('account stored members exactly and reject method and size mismatches', () => {
  const zip = zipFiles(sample, { store: true });
  const measured = accountZip(zip, manifest);
  assert.equal(measured.compressed, measured.raw);
  assert.deepEqual(
    measured.files.map((f) => f.method),
    [0, 0],
  );
  const central = zip.readUInt32LE(zip.length - 6);
  const bad = Buffer.from(zip);
  bad.writeUInt16LE(8, 8);
  assert.throws(() => accountZip(bad, manifest), /ZIP method mismatch/);
  const wrong = Buffer.from(zip);
  wrong.writeUInt32LE(1, central + 20);
  assert.throws(() => accountZip(wrong, manifest), /Stored ZIP member size/);
  const unknown = Buffer.from(zip);
  unknown.writeUInt16LE(99, central + 10);
  assert.throws(() => accountZip(unknown, manifest), /Unsupported ZIP method/);
});

test('account for Windows archive separators and reject incorrect member names, counts or sizes', () => {
  const zip = zipFiles(sample);
  for (const { path } of sample) {
    const start = zip.lastIndexOf(path);
    zip[start + path.indexOf('/')] = 92;
  }
  assert.equal(accountZip(zip, manifest).files.length, 2);
  assert.throws(() => accountZip(zip, manifest.slice(1)), /ZIP count differs/);
  assert.throws(
    () => accountZip(zip, [manifest[0], manifest[0]]),
    /Unexpected or duplicate/,
  );
  assert.throws(
    () => accountZip(zip, [manifest[0], { ...manifest[1], bytes: 1 }]),
    /bots\/test/,
  );
  assert.throws(
    () => accountZip(zip.subarray(0, -1), manifest),
    /Expected uncommented ZIP/,
  );
});

test('count a shared game archive once, retaining both variant consumers', () => {
  const consumers = ownersByBlob([
    { gameId: 'a', variantId: 'base', code: 'rules', resources: ['shared'] },
    {
      gameId: 'a',
      variantId: 'expansion',
      code: 'rules',
      resources: ['shared', 'extra'],
    },
    { gameId: 'b', code: 'other', resources: ['shared'] },
  ]);
  assert.equal(consumers.size, 4);
  assert.deepEqual(consumers.get('shared'), ['a:base', 'a:expansion', 'b']);
  assert.deepEqual(consumers.get('extra'), ['a:expansion']);
  assert.deepEqual(consumers.get('rules'), ['a:base', 'a:expansion']);
});
