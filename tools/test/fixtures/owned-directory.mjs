import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

// Only release the fresh directory created by this call. Never follow a
// replacement or claim a shared task root when a test has failed partway.
export function createTestDirectory(prefix, parent) {
  if (!/^[a-z0-9][a-z0-9-]*-$/i.test(prefix))
    throw Error('Invalid test directory prefix');
  const id = process.env.TABLEMAX_TASK_ID;
  if (id && !/^[a-z][a-z0-9-]{0,69}$/.test(id))
    throw Error('Invalid service test task');
  const base = resolve(
    parent ??
      process.env.TABLEMAX_TEST_TMP_ROOT ??
      process.env.TABLEMAX_TASK_TMP ??
      (id ? join('tmp', id) : 'tmp'),
  );
  mkdirSync(base, { recursive: true });
  if (!lstatSync(base).isDirectory()) throw Error('Linked service test root');
  const path = mkdtempSync(join(base, prefix));
  const physical = realpathSync.native(path);
  const before = lstatSync(path, { bigint: true });
  function release() {
    const after = lstatSync(path, { bigint: true });
    if (
      !after.isDirectory() ||
      after.dev !== before.dev ||
      after.ino !== before.ino ||
      after.birthtimeNs !== before.birthtimeNs ||
      realpathSync.native(path) !== physical
    )
      throw Error('The service fixture was replaced');
    rmSync(path, { recursive: true });
  }
  return { path, release };
}

// Node test contexts register their own after hooks. Shared, suite-lived
// workers instead register release on the suite after its last consumer.
export function testDirectory(context, prefix, parent) {
  const owned = createTestDirectory(prefix, parent);
  context.after(owned.release);
  return owned.path;
}
