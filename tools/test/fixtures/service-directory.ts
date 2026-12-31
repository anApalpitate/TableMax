import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { onTestFinished } from 'vitest';

// A fixture is owned by one test. It never claims an existing profile or a
// sibling created by a different worker. Release only after the test closes
// the service/SQLite handles, and reject a replaced root before recursing.
export function serviceDirectory(
  prefix:
    | 'service-'
    | 'shutdown-service-'
    | 'foundation-lease-'
    | 'uno-service-'
    | 'uno-learning-quota-',
) {
  const id = process.env.TABLEMAX_TASK_ID;
  if (id && !/^[a-z][a-z0-9-]{0,69}$/.test(id))
    throw new Error('Invalid service test task');
  const base = resolve(
    process.env.TABLEMAX_TEST_TMP_ROOT ??
      process.env.TABLEMAX_TASK_TMP ??
      (id ? join('tmp', id) : 'tmp'),
  );
  mkdirSync(base, { recursive: true });
  if (!lstatSync(base).isDirectory())
    throw new Error('Linked service test root');
  const path = mkdtempSync(join(base, prefix));
  const physical = realpathSync.native(path);
  const before = lstatSync(path, { bigint: true });
  onTestFinished(() => {
    const after = lstatSync(path, { bigint: true });
    if (
      !after.isDirectory() ||
      after.dev !== before.dev ||
      after.ino !== before.ino ||
      realpathSync.native(path) !== physical
    )
      throw new Error('The service fixture was replaced');
    rmSync(path, { recursive: true });
  });
  return path;
}
