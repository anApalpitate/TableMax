import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  mkdir,
  writeFile,
  unlink,
  readFile,
  rm,
  mkdtemp,
} from 'node:fs/promises';
import { join } from 'node:path';
import { digest } from '../../test/runner/evidence.mjs';
import { leaseRestartAssembly } from './restart-assembly.mjs';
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

test('restart assembly is exclusive, exact and independent of mutable profiles', async () => {
  const owner = process.env.TABLEMAX_TASK_ID;
  if (owner) assert.match(owner, /^[a-z0-9-]+$/);
  const base = join('tmp', owner ?? '');
  await mkdir(base, { recursive: true });
  const root = await mkdtemp(join(base, 'restart-check-'));
  const source = join(root, 'source');
  const directory = join(process.cwd(), root, 'assemblies');
  try {
    await mkdir(join(source, 'web'), { recursive: true });
    const members = [{ path: 'web/index.html', sha256: digest(root) }];
    await writeFile(join(source, 'web/index.html'), root);
    const acquire = (host = 'tauri') =>
      leaseRestartAssembly({ directory, host, source, members });
    const first = await acquire();
    assert.equal(first.stats.copiedBytes, Buffer.byteLength(root));
    await assert.rejects(acquire(), { code: 'EEXIST' });
    await first.finish();
    const again = await acquire();
    assert.equal(again.stats.copiedBytes, 0);
    assert.equal(again.runtime, first.runtime);
    await assert.rejects(first.finish(), /already released/);
    const other = await acquire('winforms');
    assert.notEqual(other.runtime, again.runtime);
    assert.equal(
      await readFile(join(other.runtime, 'web/index.html'), 'utf8'),
      root,
    );
    await other.finish();
    const changed = [{ ...members[0], sha256: digest('changed') }];
    await writeFile(join(source, 'web/index.html'), 'changed');
    const another = await leaseRestartAssembly({
      directory,
      host: 'tauri',
      source,
      members: changed,
    });
    assert.notEqual(another.runtime, again.runtime);
    await another.finish();
    await writeFile(join(another.runtime, 'web/index.html'), 'tampered');
    await assert.rejects(
      leaseRestartAssembly({
        directory,
        host: 'tauri',
        source,
        members: changed,
      }),
      /web\/index/,
    );
    await writeFile(join(source, 'web/index.html'), root);
    await unlink(join(other.runtime, 'web/index.html'));
    await assert.rejects(acquire('winforms'), /Incomplete/);
    await writeFile(join(again.runtime, 'profile'), 'unexpected');
    await assert.rejects(again.finish(), /Unexpected/);
    await assert.rejects(acquire(), { code: 'EEXIST' });
    await assert.rejects(
      leaseRestartAssembly({
        directory,
        host: 'tauri',
        source,
        members: [...members, ...members],
      }),
      /Duplicate/,
    );
    await assert.rejects(
      leaseRestartAssembly({
        directory,
        host: 'tauri',
        source,
        members: [{ ...members[0], path: '../escape' }],
      }),
      /Invalid/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
