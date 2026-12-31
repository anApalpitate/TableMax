export default [
  ['apps/server/src/power-grid-concurrency.test.ts', ['game:power-grid']],
  ['apps/server/src/power-grid.test.ts', ['game:power-grid']],
  [
    'tools/test/games/power-grid/verify-match.mjs',
    ['game:power-grid', 'shared'],
  ],
  ['tools/test/games/power-grid/verify-power-grid-ui.mjs', ['game:power-grid']],
  [
    'tools/test/games/power-grid/verify-atlas.mjs',
    ['game:power-grid', 'shared'],
  ],
];
