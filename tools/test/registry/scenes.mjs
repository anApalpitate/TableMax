import { gameScopes } from './domains.mjs';
export default [
  [
    'tools/test/games/avalon/verify-council.mjs',
    {
      scopes: ['game:avalon', 'shared'],
      scene: 'council seats team seals speech',
    },
  ],
  [
    'tools/test/games/ra/verify-sun-boat.mjs',
    {
      scopes: ['game:ra', 'shared'],
      scene: 'sun-boat auctions disasters boat',
    },
  ],
  [
    'tools/test/games/manila/verify-spatial-table.mjs',
    {
      scopes: ['game:manila', 'shared'],
      scene: 'harbor voyages finance accounts',
    },
  ],
  [
    'tools/test/games/ra/verify-epochs.mjs',
    {
      scopes: ['game:ra', 'shared'],
      scene: 'epochs disk track holdings',
    },
  ],
  [
    'tools/test/games/modern-art/verify-receipts.mjs',
    {
      scopes: ['game:modern-art', 'shared'],
      scene: 'receipts lot price collection',
    },
  ],
  [
    'tools/test/games/manila/verify-accounts.mjs',
    {
      scopes: ['game:manila', 'shared'],
      scene: 'accounts dock receipt',
    },
  ],
  [
    'tools/test/games/uno/verify-circle.mjs',
    {
      scopes: ['game:uno', 'shared'],
      scene: 'circle direction hand pile',
    },
  ],
  [
    'tools/test/games/pokemon-encounters/verify-skills.mjs',
    {
      scopes: ['game:pokemon-encounters', 'shared'],
      scene: 'skills relay swap rocket',
    },
  ],
  [
    'tools/test/games/pokemon-encounters/verify-garden.mjs',
    {
      scopes: ['game:pokemon-encounters', 'shared'],
      scene: 'garden slots trail peek',
    },
  ],
  [
    'tools/test/games/manila/verify-table-entry.mjs',
    {
      scopes: ['game:manila', 'box', 'shared'],
      scene: 'entry orientation fullscreen',
    },
  ],
  [
    'tools/test/games/manila/verify-web-harbor.mjs',
    {
      scopes: ['game:manila', 'shared', 'tooling'],
      scene: 'harbor3d scene slot webgl',
    },
  ],
  [
    'tools/test/games/manila/verify-projection.mjs',
    {
      scopes: ['game:manila', 'shared', 'tooling'],
      scene: 'projection harbor cargo slot',
    },
  ],
  [
    'tools/test/games/manila/verify-voyage.mjs',
    {
      scopes: ['game:manila', 'shared'],
      scene: 'voyage harbor dock',
    },
  ],
  [
    'tools/test/games/modern-art/verify-bidding.mjs',
    {
      scopes: ['game:modern-art', 'shared'],
      scene: 'auction price lot collection',
      jointArgs: [
        '--matrix=risk',
        '--risk=all',
        '--boundary=desktop:959x650,desktop:960x650,host:1219x720,host:1220x720',
        '--probe=width:960x650',
      ],
    },
  ],
  [
    'tools/test/games/ra/verify-bidding.mjs',
    {
      scopes: ['game:ra', 'shared'],
      scene: 'bids disk tiles price',
      jointArgs: [
        '--matrix=risk',
        '--risk=660x390,2560x1440,2560x1600,3440x1440,3840x2160',
        '--boundary=desktop:1071x740,desktop:1072x740,desktop:1073x740',
        '--probe=height:1000x580',
      ],
    },
  ],
  [
    'tools/test/box/verify-living-room.mjs',
    {
      scopes: ['box', 'shared', ...gameScopes],
      scene: 'lobby cover seats',
    },
  ],
  [
    'tools/test/games/power-grid/verify-construction.mjs',
    {
      scopes: ['game:power-grid', 'shared'],
      scene: 'construction city fee supply',
    },
  ],
  [
    'tools/test/platform/verify-scene-frames.mjs',
    {
      scopes: ['shared', 'tooling', ...gameScopes],
      scene: 'frames stage plane',
    },
  ],
  [
    'tools/test/platform/verify-table-switch.mjs',
    {
      scopes: ['shared', 'tooling', 'box', ...gameScopes],
      scene: 'switching lifecycle table',
    },
  ],
  [
    'tools/test/platform/verify-compound-sounds.mjs',
    {
      scopes: ['shared', 'game:manila', 'game:ra', 'game:power-grid'],
      scene: 'compound-sounds payout disaster step',
    },
  ],
  [
    'tools/test/games/rummikub/verify-workshop.mjs',
    {
      scopes: ['game:rummikub', 'shared'],
      scene: 'workshop rack meld tiles',
    },
  ],
];
