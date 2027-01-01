import { createTestDirectory as createDirectory } from './owned-directory.mjs';
import { afterAll, beforeAll, onTestFinished } from 'vitest';

type ServicePrefix =
  | 'avalon-service-'
  | 'dense-'
  | 'development-games-'
  | 'foundation-lease-'
  | 'interaction-service-data-'
  | 'interaction-service-web-'
  | 'manila-mischief-'
  | 'manila-previous-release-'
  | 'manila-rl-worker-'
  | 'manila-service-'
  | 'modern-art-data-'
  | 'modern-art-web-'
  | 'modern-art-worker-'
  | 'network-settings-'
  | 'power-grid-data-'
  | 'power-grid-web-'
  | 'power-grid-worker-'
  | 'previous-release-'
  | 'ra-db-'
  | 'ra-worker-'
  | 'registry-versions-'
  | 'room-sync-data-'
  | 'room-sync-web-'
  | 'rummikub-replay-'
  | 'rummikub-service-'
  | 'service-'
  | 'shutdown-service-'
  | 'tablemax-avatar-data-'
  | 'tablemax-avatar-page-'
  | 'tablemax-avatar-upload-'
  | 'tablemax-avatar-web-'
  | 'tablemax-crash-'
  | 'tablemax-damage-'
  | 'tablemax-incompatible-'
  | 'tablemax-open-auction-'
  | 'tablemax-open-migration-'
  | 'tablemax-open-web-'
  | 'tablemax-origin-'
  | 'tablemax-persistence-'
  | 'tablemax-pg-race-'
  | 'tablemax-platform-'
  | 'tablemax-pokemon-kill-'
  | 'tablemax-rollback-'
  | 'tablemax-storage-'
  | 'tablemax-storage-game-'
  | 'tablemax-storage-gc-'
  | 'tablemax-storage-gc-runner-'
  | 'tablemax-storage-old-game-'
  | 'tablemax-web-'
  | 'tablemax-worker-'
  | 'tablemax-worker-deadline-'
  | 'tablemax-worker-diagnostic-'
  | 'tablemax-worker-diagnostic-failure-'
  | 'tablemax-worker-limit-'
  | 'terminal-worker-'
  | 'training-lease-'
  | 'training-quota-'
  | 'uno-learning-corpus-'
  | 'uno-learning-quota-'
  | 'uno-service-'
  | 'uno-training-checkpoint-'
  | 'web-';
type WorkerPrefix =
  'avalon-worker-' | 'manila-worker-' | 'rummikub-worker-' | 'uno-worker-';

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
