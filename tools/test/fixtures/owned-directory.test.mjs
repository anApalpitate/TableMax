import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createTestDirectory, testDirectory } from './owned-directory.mjs';

test('cleanup removes only the child after its last consumer, including a failed setup', async (t) => {
  const base = testDirectory(t, 'fixture-parent-');
  const other = join(base, 'original');
  writeFileSync(other, 'keep');
  let child;
  await t.test('register before preparing any files', (ctx) => {
    assert.throws(() => {
      child = testDirectory(ctx, 'temporary-', base);
      writeFileSync(join(child, 'partial'), 'incomplete');
      throw Error('stop setup');
    }, /stop setup/);
    assert(existsSync(child));
  });
  assert.equal(existsSync(child), false);
  assert.equal(readFileSync(other, 'utf8'), 'keep');
  assert.throws(() => createTestDirectory('../sibling-', base), /prefix/);
});

test('replacement directories and symlinks cannot inherit a release operation', (t) => {
  const base = testDirectory(t, 'fixture-parent-');
  for (const replace of ['folder', 'link']) {
    const owned = createTestDirectory('owned-', base);
    const before = owned.path + '-preserved';
    renameSync(owned.path, before);
    if (replace === 'folder') mkdirSync(owned.path);
    else
      symlinkSync(
        before,
        owned.path,
        process.platform === 'win32' ? 'junction' : 'dir',
      );
    writeFileSync(join(owned.path, 'keep'), 'untouched');
    assert.throws(owned.release, /replaced/);
    assert.equal(readFileSync(join(owned.path, 'keep'), 'utf8'), 'untouched');
  }
});
