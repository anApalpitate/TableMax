import { gameScopes } from './domains.mjs';
export default [
  [
    'tools/test/desktop/verify-dual-macos.mjs',
    {
      scopes: ['shared', 'tooling', 'box', ...gameScopes],
      nativeHost: 'tauri-macos',
      reads: [
        'apps/desktop/tauri-prototype/Cargo.toml',
        'apps/desktop/tauri-prototype/Cargo.lock',
        'apps/desktop/tauri-prototype/build.rs',
        'apps/desktop/tauri-prototype/tauri.conf.json',
        'apps/desktop/tauri-prototype/src/main.rs',
        'apps/desktop/tauri-prototype/src/macos.rs',
        'apps/desktop/tauri-prototype/src/window.rs',
        'apps/desktop/tauri-prototype/src/service.rs',
        'apps/desktop/tauri-prototype/src/desktop/wkwebview.rs',
        'apps/desktop/tauri-prototype/src/verify-bridge.js',
        'tools/test/desktop/verify-wk-table.js',
      ],
    },
  ],
  [
    'tools/test/desktop/macos-entry.test.mjs',
    {
      localOnly: true,
      scopes: ['shared', 'tooling'],
      preset: {
        complete: false,
        files: [
          'apps/desktop/tauri-prototype/src/desktop.rs',
          'apps/desktop/tauri-prototype/src/desktop/wkwebview.rs',
          'apps/desktop/tauri-prototype/src/macos.rs',
          'apps/desktop/tauri-prototype/src/main.rs',
          'apps/desktop/tauri-prototype/src/window.rs',
          'apps/desktop/tauri-prototype/src/verify-bridge.js',
          'apps/desktop/tauri-prototype/build.rs',
          'tools/test/support/service-v1.json',
          'apps/desktop/tauri-prototype/src/runtime.rs',
          'apps/desktop/tauri-prototype/src/service.rs',
          'apps/desktop/tauri-prototype/Cargo.toml',
          'apps/desktop/tauri-prototype/Cargo.lock',
        ],
      },
    },
  ],
  [
    'tools/dev/mac.test.mjs',
    {
      runOn: 'both',
      scopes: ['shared', 'tooling'],
      preset: {
        complete: false,
        files: [
          'tools/dev/dev.mjs',
          'tools/dev/launch.mjs',
          'tools/maintenance/task-close.ps1',
          'tools/dev/mac-smoke.mjs',
          'tools/dev/mac-app.mjs',
          'tools/dev/mac-env.sh',
          'apps/desktop/tauri-prototype/src/macos.rs',
          'tools/test/desktop/verify-wk-table.js',
          'apps/desktop/tauri-prototype/src/window.rs',
          'apps/desktop/tauri-prototype/src/runtime.rs',
          'apps/desktop/tauri-prototype/src/service.rs',
          'apps/desktop/tauri-prototype/Cargo.toml',
          'apps/desktop/tauri-prototype/Cargo.lock',
        ],
      },
    },
  ],
];
