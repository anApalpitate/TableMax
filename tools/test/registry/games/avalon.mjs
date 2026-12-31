export default [
  ['apps/server/src/avalon.test.ts', ['game:avalon']],
  ['apps/server/src/avalon-worker.test.ts', ['game:avalon']],
  [
    'tools/test/games/avalon/verify-avalon.mjs',
    { scopes: ['game:avalon'], runOn: 'windows' },
  ],
  ['tools/test/games/avalon/verify-host-layout.mjs', ['game:avalon']],
  [
    'tools/test/games/avalon/verify-configured-delivery.mjs',
    ['game:avalon', 'box', 'shared', 'tooling'],
  ],
  [
    'tools/test/games/avalon/verify-avalon-compat.mjs',
    { scopes: ['game:avalon'], runOn: 'windows' },
  ],
  ['tools/test/games/avalon/verify-roundtable.mjs', ['game:avalon', 'shared']],
];
