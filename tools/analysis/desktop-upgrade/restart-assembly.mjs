import assert from 'node:assert/strict';
import { constants } from 'node:fs';
import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  rmdir,
} from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { restartAssemblyKey } from '../../maintenance/task-outputs.mjs';
import { digest, localFile } from '../../test/runner/evidence.mjs';

// Only the benchmark's immutable program files can be shared. A crash or an
// unsuccessful integrity check leaves a lock, never a reusable partial tree.
export async function leaseRestartAssembly({
  directory,
  host,
  source,
  members,
}) {
  const base = localFile(join(process.cwd(), 'tmp'), directory);
  assert.ok(['tauri', 'winforms'].includes(host));
  const files = new Map();
  const paths = new Set();
  const dirs = new Set();
  for (const { path, sha256 } of members) {
    assert.ok(
      path
        .split('/')
        .every((s) => s && s !== '.' && s !== '..' && !/[\\:]/.test(s)),
      'Invalid assembly member',
    );
    assert.ok(!paths.has(path.toLowerCase()), 'Duplicate assembly member');
    paths.add(path.toLowerCase());
    assert.match(sha256, /^[a-f0-9]{64}$/);
    files.set(path, sha256);
    let parent = path;
    while (parent.includes('/')) {
      parent = parent.slice(0, parent.lastIndexOf('/'));
      dirs.add(parent);
    }
  }
  assert.ok(files.size);
  const key = restartAssemblyKey(members);
  await mkdir(base, { recursive: true });
  const runtime = localFile(base, host + '-' + key);
  const lock = runtime + '.lock';
  await mkdir(lock);
  let reused = false;
  try {
    await mkdir(runtime);
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    reused = true;
  }
  const verify = async () => {
    localFile(base, host + '-' + key);
    const pending = new Set(files.keys());
    async function walk(folder, prefix) {
      for (const item of await readdir(folder, { withFileTypes: true })) {
        const name = prefix + item.name;
        const full = localFile(runtime, name);
        if (item.isDirectory() && dirs.has(name)) await walk(full, name + '/');
        else {
          assert.ok(
            item.isFile() && pending.delete(name),
            'Unexpected assembly member ' + name,
          );
          assert.equal((await lstat(full)).nlink, 1, 'Linked assembly member');
          assert.equal(digest(await readFile(full)), files.get(name), name);
        }
      }
    }
    await walk(runtime, '');
    assert.equal(pending.size, 0, 'Incomplete assembly');
  };
  let bytes = 0;
  for (const [path, sha] of files) {
    const original = localFile(source, path);
    const meta = await lstat(original);
    assert.ok(meta.isFile());
    assert.equal(digest(await readFile(original)), sha, path);
    if (!reused) {
      const out = localFile(runtime, path);
      await mkdir(dirname(out), { recursive: true });
      await copyFile(original, out, constants.COPYFILE_EXCL);
      bytes += meta.size;
    }
  }
  await verify();
  let done = false;
  return {
    runtime,
    stats: { key, reused, members: files.size, copiedBytes: bytes },
    async finish() {
      assert.ok(!done, 'Assembly already released');
      done = true;
      await verify();
      await rmdir(lock);
    },
  };
}
