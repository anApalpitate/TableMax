import { gameScopes } from './domains.mjs';
export default [
  [
    'tools/test/desktop/verify-dual-windows.mjs',
    {
      scopes: ['shared', 'tooling', 'box', ...gameScopes],
      nativeHost: 'winforms',
    },
  ],
  ['tools/build/restore-tauri-toolchain.test.ps1', ['tooling']],
  ['tools/maintenance/temporary-retirement.test.ps1', ['tooling']],
  [
    'tools/test/desktop/windows-entry.test.mjs',
    {
      localOnly: true,
      scopes: ['shared', 'tooling'],
      preset: {
        complete: false,
        files: [
          'global.json',
          'tools/dev/windows-local.mjs',
          'tools/shared/windows-executable-security.ps1',
          'apps/desktop/native/DesktopContext.cs',
          'apps/desktop/native/NativeWindow.cs',
        ],
      },
    },
  ],
  ['tools/build/setup-desktop.test.mjs', ['tooling']],
  ['tools/shared/windows-executable-security.test.mjs', ['tooling']],
  ['tools/release/installation-evidence.test.mjs', ['tooling']],
  [
    'tools/test/installation/verify-update-activation.mjs',
    ['shared', 'tooling'],
  ],
  [
    'tools/test/installation/verify-update-activation.cs',
    ['shared', 'tooling'],
  ],
  [
    'tools/test/installation/verify-resource-cleanup.mjs',
    ['shared', 'tooling'],
  ],
  [
    'tools/test/installation/resource-cleanup-harness.cs',
    ['shared', 'tooling'],
  ],
  ['tools/test/installation/finalize-evidence.test.mjs', ['tooling']],
  ['tools/test/installation/verify-production-user.test.mjs', ['tooling']],
  ['tools/test/installation/finalize-evidence.mjs', ['tooling']],
  ['tools/test/installation/prepare/handoff-fixture.test.mjs', ['tooling']],
  ['tools/test/installation/prepare/transaction-fixture.test.mjs', ['tooling']],
  [
    'tools/test/installation/scenarios/framework-recovery.test.mjs',
    ['tooling'],
  ],
  [
    'tools/test/installation/scenarios/update-transaction.test.mjs',
    ['tooling'],
  ],
  ['tools/shared/windows-acceptance-profile.test.mjs', ['tooling']],
  ['tools/release/installation-package.test.mjs', ['tooling']],
  ['tools/release/installation-fixture.test.mjs', ['tooling']],
  ['tools/release/installation-promote.test.mjs', ['tooling']],
  ['tools/release/installation-publication.test.mjs', ['tooling']],
  ['tools/release/installation-verifier.test.mjs', ['tooling']],
  ['tools/release/installation-catalog-retention.test.mjs', ['tooling']],
  [
    'tools/test/platform/prepare-baseline-runtime.mjs',
    ['shared', 'box', 'tooling', ...gameScopes],
  ],
  ['tools/release/installation-verifier.mjs', ['box', 'shared', 'tooling']],
  ['tools/test/installation/native-confirm-harness.cs', ['shared', 'tooling']],
  ['tools/test/installation/native-confirm-harness.mjs', ['shared', 'tooling']],
  ['tools/test/installation/native-launch-harness.cs', ['shared', 'tooling']],
  ['tools/test/installation/native-launch-harness.mjs', ['shared', 'tooling']],
  ['tools/test/installation/verify-installer-wizard.cs', ['shared', 'tooling']],
  [
    'tools/test/installation/verify-installer-wizard.mjs',
    ['shared', 'tooling'],
  ],
  ['tools/test/installation/native-update-harness.mjs', ['shared', 'tooling']],
  [
    'tools/test/installation/fixture-application-update.test.mjs',
    ['shared', 'tooling'],
  ],
  [
    'tools/test/installation/native-long-path-harness.mjs',
    ['shared', 'tooling'],
  ],
  [
    'tools/test/installation/native-migration-lease-harness.mjs',
    ['shared', 'tooling'],
  ],
  [
    'tools/test/installation/native-recovery-harness.mjs',
    ['shared', 'tooling'],
  ],
  [
    'tools/test/installation/verify-application-handoff.mjs',
    ['box', 'shared', 'tooling'],
  ],
  [
    'tools/test/installation/verify-update-ui.mjs',
    ['box', 'shared', 'tooling'],
  ],
  [
    'tools/test/installation/verify-save-barrier.mjs',
    ['box', 'shared', 'tooling'],
  ],
  [
    'tools/test/installation/verify-update-transaction.mjs',
    ['shared', 'tooling'],
  ],
  [
    'tools/test/installation/verify-production-user.ps1',
    ['box', 'shared', 'tooling'],
  ],
  [
    'tools/test/installation/verify-portable-migration.mjs',
    ['box', 'shared', 'tooling'],
  ],
  ['tools/maintenance/current-delivery.test.ps1', ['tooling']],
  [
    'tools/test/desktop/verify-delivery-session.mjs',
    ['tooling', 'box', 'shared'],
  ],
  ['tools/release/verify-windows-editions.mjs', ['box', 'shared', 'tooling']],
  [
    'tools/test/platform/verify-installed-games.mjs',
    ['box', 'shared', 'tooling', ...gameScopes],
  ],
  ['tools/maintenance/cleanup-history.test.ps1', ['tooling']],
  ['tools/maintenance/cleanup-local.test.ps1', ['tooling']],
  ['tools/maintenance/compress-workspace.test.ps1', ['tooling']],
  ['tools/maintenance/duplicate-screenshots-cleanup.test.ps1', ['tooling']],
  ['tools/maintenance/historical-screenshots.test.ps1', ['tooling']],
  ['tools/maintenance/image-copies.test.ps1', ['tooling']],
  ['tools/maintenance/project-maintenance.test.ps1', ['tooling']],
  ['tools/maintenance/retired-generated.test.ps1', ['tooling']],
  ['tools/maintenance/reviewed-files.test.ps1', ['tooling']],
  ['tools/maintenance/verify-cleanup-fast.ps1', ['tooling']],
  ['tools/maintenance/verify-cleanup-idle.ps1', ['tooling']],
  ['tools/test/box/verify-box-repository.mjs', ['box']],
  ['tools/build/build-idle.test.mjs', ['tooling']],
  ['tools/test/support/installation-fixture.test.mjs', ['tooling']],
  [
    'tools/test/desktop/verify-service-stop.mjs',
    {
      scopes: ['shared', 'tooling'],
      reads: [
        'apps/desktop/native/ServiceProcess.cs',
        'tools/test/support/service-stop-child.mjs',
        'tools/test/support/service-stop-harness.cs',
        'tools/test/support/service-v1.json',
      ],
    },
  ],
  [
    'tools/test/desktop/verify-native-safety.mjs',
    ['box', 'shared', 'tooling', ...gameScopes],
  ],
  [
    'tools/test/desktop/verify-portable-storage.mjs',
    ['box', 'shared', 'tooling'],
  ],
  [
    'tools/test/desktop/verify-window-startup.mjs',
    ['box', 'shared', 'tooling'],
  ],
  [
    'tools/test/desktop/verify-table-host.mjs',
    ['box', 'shared', 'tooling', ...gameScopes],
  ],
  [
    'tools/test/desktop/verify-host-only-native.mjs',
    ['box', 'shared', 'game:uno'],
  ],
  ['tools/test/desktop/verify-shutdown.mjs', ['box', 'shared', 'tooling']],
  [
    'tools/analysis/desktop-upgrade/measure-operability.mjs',
    ['box', 'shared', 'tooling'],
  ],
  [
    'tools/analysis/desktop-upgrade/measure-tauri-restart.mjs',
    ['shared', 'tooling'],
  ],
  [
    'tools/analysis/desktop-upgrade/prepare-windows-manifest.mjs',
    ['shared', 'tooling'],
  ],
  [
    'tools/analysis/desktop-upgrade/prepare-windows-manifest.test.mjs',
    ['tooling'],
  ],
  [
    'tools/analysis/desktop-upgrade/verify-lifecycle.mjs',
    ['shared', 'tooling', 'game:uno', 'game:modern-art'],
  ],
  [
    'tools/analysis/desktop-upgrade/compare-webview-profiles.mjs',
    ['shared', 'tooling'],
  ],
  [
    'tools/analysis/desktop-upgrade/measure-game-response.mjs',
    ['shared', 'tooling', 'game:modern-art', 'game:ra'],
  ],
  [
    'tools/analysis/desktop-upgrade/verify-uno-sync.mjs',
    ['shared', 'box', 'tooling', 'game:uno'],
  ],
  [
    'tools/test/desktop/verify-fullscreen.mjs',
    ['box', 'shared', 'game:modern-art'],
  ],
  ['tools/test/desktop/verify-f11.mjs', ['box', 'shared', 'tooling']],
  [
    'tools/test/platform/verify-connection-entry.mjs',
    ['box', 'game:pokemon-encounters'],
  ],
  ['tools/release/original-executable-acceptance.test.mjs', ['tooling']],
  [
    'tools/dev/local.test.mjs',
    {
      runOn: 'both',
      scopes: ['tooling', 'shared'],
      preset: {
        complete: false,
        files: [
          'tools/dev/doctor.mjs',
          'tools/dev/windows-local.mjs',
          'tools/dev/windows-session.mjs',
          'tools/dev/local.mjs',
          'tools/shared/windows-executable-security.ps1',
          'apps/desktop/native/DesktopContext.cs',
        ],
      },
    },
  ],
];
