import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, onTestFinished } from 'vitest';

type ServicePrefix =
  | 'avalon-service-'
  | 'dense-'
  | 'development-games-'
  | 'foundation-lease-'
  | 'manila-mischief-'
  | 'manila-previous-release-'
  | 'manila-service-'
  | 'modern-art-data-'
  | 'modern-art-web-'
  | 'modern-art-worker-'
  | 'power-grid-data-'
  | 'power-grid-web-'
  | 'power-grid-worker-'
  | 'previous-release-'
  | 'rummikub-service-'
  | 'service-'
  | 'shutdown-service-'
  | 'tablemax-pg-race-'
  | 'terminal-worker-'
  | 'uno-learning-quota-'
  | 'uno-service-'
  | 'web-';
type WorkerPrefix =
  'avalon-worker-' | 'manila-worker-' | 'rummikub-worker-' | 'uno-worker-';

// Never claim an existing profile or a sibling created by another worker.
// Check identity again after the owner has closed every service and database.
function createDirectory(prefix: ServicePrefix | WorkerPrefix) {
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
  function release() {
    const after = lstatSync(path, { bigint: true });
    if (
      !after.isDirectory() ||
      after.dev !== before.dev ||
      after.ino !== before.ino ||
      realpathSync.native(path) !== physical
    )
      throw new Error('The service fixture was replaced');
    rmSync(path, { recursive: true });
  }
  return { path, release };
}

export function serviceDirectory(prefix: ServicePrefix) {
  const owned = createDirectory(prefix);
  onTestFinished(owned.release);
  return owned.path;
}

// A compiled Worker and its strategy are shared by the whole test file.
// Register both hooks up front so a failed build also gets its cleanup.
export function beforeWorkerSuite(
  prefix: WorkerPrefix,
  build: (directory: string) => Promise<void>,
) {
  let owned: ReturnType<typeof createDirectory> | undefined;
  beforeAll(async () => {
    owned = createDirectory(prefix);
    await build(owned.path);
  });
  afterAll(() => owned?.release());
}
