export const gameIds = [
  'pokemon-encounters',
  'modern-art',
  'power-grid',
  'rummikub',
  'uno',
  'avalon',
  'manila',
  'ra',
];
export const gameScopes = gameIds.map((id) => `game:${id}`);
export const validScopes = ['box', 'shared', 'tooling', ...gameScopes];
