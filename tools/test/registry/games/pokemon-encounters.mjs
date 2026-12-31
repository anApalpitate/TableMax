export default [
  [
    'apps/server/src/entry.test.ts',
    {
      scopes: ['shared', 'game:pokemon-encounters'],
      reads: ['apps/server/src/entry.ts'],
    },
  ],
  ['apps/server/src/platform.test.ts', ['shared', 'game:pokemon-encounters']],
  ['apps/server/src/pokemon-crash.test.ts', ['game:pokemon-encounters']],
  [
    'packages/platform-core/src/room-evolution.test.ts',
    ['shared', 'game:pokemon-encounters'],
  ],
  [
    'tools/build/runtime-boundaries.test.mjs',
    ['tooling', 'shared', 'game:pokemon-encounters'],
  ],
  [
    'tools/test/box/verify-lobby-details.mjs',
    ['box', 'shared', 'game:pokemon-encounters'],
  ],
  [
    'tools/test/box/verify-landscape.mjs',
    ['box', 'shared', 'game:pokemon-encounters'],
  ],
  [
    'tools/test/games/pokemon-encounters/pokemon-layout-debug.mjs',
    ['game:pokemon-encounters', 'shared', 'box'],
  ],
];
