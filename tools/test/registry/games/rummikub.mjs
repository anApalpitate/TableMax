export default [
  ['apps/server/src/rummikub.test.ts', ['game:rummikub']],
  ['apps/server/src/rummikub-worker.test.ts', ['game:rummikub']],
  [
    'tools/test/games/rummikub/verify-rummikub-runtime.mjs',
    { scopes: ['game:rummikub'], runOn: 'windows' },
  ],
];
