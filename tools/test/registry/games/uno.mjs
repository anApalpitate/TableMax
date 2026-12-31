export default [
  [
    'apps/server/src/game-packages/legacy-save.test.ts',
    ['shared', 'tooling', 'game:uno'],
  ],
  ['apps/server/src/uno.test.ts', ['game:uno']],
  ['apps/server/src/uno-worker.test.ts', ['game:uno']],
  [
    'packages/platform-core/src/game-setup-recovery.test.ts',
    ['shared', 'game:uno'],
  ],
  [
    'tools/build/dual-snapshot.test.mjs',
    {
      scopes: ['shared', 'tooling', 'box', 'game:uno'],
      preset: {
        complete: false,
        files: [
          'tools/build/assemble.mjs',
          'tools/build/build.mjs',
          'tools/build/Move-BuildCache.ps1',
          'apps/desktop/adapters/client.ts',
          'games/uno/game-module.json',
        ],
      },
    },
  ],
  [
    'tools/test/platform/verify-uno-calibration-shards.mjs',
    ['shared', 'tooling', 'game:uno'],
  ],
  [
    'tools/test/platform/verify-uno-idle-training.mjs',
    ['tooling', 'shared', 'game:uno'],
  ],
  [
    'tools/test/platform/verify-legacy-game-migration.mjs',
    { scopes: ['box', 'shared', 'tooling', 'game:uno'], runOn: 'windows' },
  ],
  ['tools/test/box/verify-box-lobby.mjs', ['box', 'game:uno']],
  ['tools/test/box/verify-uno-bot-style.mjs', ['box', 'game:uno']],
  [
    'tools/test/platform/verify-uno-module-settings.mjs',
    ['box', 'shared', 'game:uno'],
  ],
  [
    'tools/test/games/uno/verify-uno.mjs',
    { scopes: ['game:uno'], runOn: 'windows' },
  ],
  ['tools/test/games/uno/verify-uno-source.mjs', ['box', 'shared', 'game:uno']],
];
