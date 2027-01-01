export default [
  [
    'tools/test/games/modern-art/verify-touch-boundaries.mjs',
    ['box', 'shared', 'game:modern-art'],
  ],
  ['apps/server/src/modern-art-open.test.ts', ['game:modern-art']],
  ['apps/server/src/modern-art.test.ts', ['game:modern-art']],
  [
    'packages/platform-core/src/modern-art-auction.test.ts',
    ['game:modern-art'],
  ],
  [
    'tools/test/games/modern-art/verify-modern-art-empty-gallery.mjs',
    { scopes: ['game:modern-art'], runOn: 'windows' },
  ],
  [
    'tools/test/games/modern-art/component-viewports.test.mjs',
    ['game:modern-art', 'tooling'],
  ],
  [
    'tools/test/games/modern-art/verify-auction-sequence.mjs',
    ['game:modern-art', 'shared'],
  ],
  [
    'tools/test/games/modern-art/verify-modern-art-workspace.mjs',
    ['game:modern-art', 'shared'],
  ],
  [
    'tools/test/games/modern-art/verify-modern-art-refinement.mjs',
    ['game:modern-art', 'shared'],
  ],
  [
    'tools/test/games/modern-art/verify-modern-art-auction-layout.mjs',
    ['game:modern-art'],
  ],
  ['tools/dev/scene-studio.mjs', ['tooling', 'shared', 'game:modern-art']],
  [
    'tools/test/games/modern-art/verify-salon.mjs',
    ['game:modern-art', 'shared'],
  ],
  [
    'tools/test/games/modern-art/verify-modern-art-debug.mjs',
    { scopes: ['box', 'shared', 'game:modern-art'], runOn: 'windows' },
  ],
  [
    'tools/test/games/modern-art/verify-room-resume.mjs',
    ['box', 'shared', 'game:modern-art'],
  ],
];
