import { lstat, mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

// Keep optional per-task fixtures inside the same boundary as buildUnit's
// isolated cache. Validate ancestors before writing the first sample.
export async function createEfficiencyFixture(
  parent = process.env.TABLEMAX_TASK_TMP ?? 'tmp',
) {
  const tmp = resolve('tmp'),
    base = resolve(parent),
    id = relative(tmp, base);
  if (id && !/^[a-z0-9][a-z0-9-]{0,95}$/.test(id))
    throw Error('Expected tmp or an exact task directory');
  await mkdir(tmp, { recursive: true });
  for (const path of new Set([tmp, base])) {
    const item = await lstat(path);
    if (!item.isDirectory() || item.isSymbolicLink())
      throw Error('Expected an ordinary fixture directory');
  }
  return mkdtemp(join(base, 'efficiency-build-'));
}

// Scoped to node:test. Measurement callers still own their output explicitly.
export async function efficiencyTestDirectory(t, parent) {
  const path = await createEfficiencyFixture(parent);
  const before = await lstat(path, { bigint: true });
  const original = await realpath(path);
  t.after(async () => {
    const after = await lstat(path, { bigint: true });
    if (
      !after.isDirectory() ||
      before.dev !== after.dev ||
      before.ino !== after.ino ||
      (await realpath(path)) !== original
    )
      throw Error('The build fixture was replaced');
    await rm(path, { recursive: true });
  });
  return path;
}
