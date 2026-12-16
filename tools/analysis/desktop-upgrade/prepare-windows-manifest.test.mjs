import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  measurementMembers,
  winFormsMembers,
} from './prepare-windows-manifest.mjs';

const files = [
  'node.exe',
  'server.cjs',
  'server.cjs.br',
  'bot-worker.cjs',
  'web/index.html',
  'preinstalled-games/bootstrap.json',
  'preinstalled-games/catalog.json',
];
const records = [...files, ...winFormsMembers, 'package.json'].map((path) => ({
  path,
}));

test('the Windows measurement manifest accounts for every member once', () => {
  const m = measurementMembers(records);
  assert.deepEqual(
    m.files.map((x) => x.path),
    files,
  );
  assert.deepEqual(
    m.windowsOnly.map((x) => x.path),
    winFormsMembers,
  );
  assert.equal(m.metadata.path, 'package.json');
  assert.equal(
    new Set([...m.windowsOnly, m.metadata, ...m.files]).size,
    records.length,
  );
});
test('no missing file, case alias or additional native binary is silently accepted', () => {
  for (const removed of records)
    assert.throws(() =>
      measurementMembers(records.filter((m) => m !== removed)),
    );
  for (const path of [
    'NODE.EXE',
    'x64/node.exe',
    'other.dll',
    'tablemax.exe.config',
  ])
    assert.throws(() => measurementMembers([...records, { path }]));
});
