import type { RummikubView } from '../types';

// Ignore meld ordering and tile ordering. A simple extension keeps all old
// members together. Splitting or merging existing melds changes that relation.
export function regroupedTiles(
  before: RummikubView['table'],
  groups: readonly { tiles: readonly (string | { tileId: string })[] }[],
) {
  const origin = new Map<string, number>();
  before.forEach((group, index) => {
    for (const tile of group.tiles) origin.set(tile.tileId, index);
  });
  const changes = new Set<number>();
  const remaining = before.map((group) => group.tiles.length);
  for (const { tiles } of groups) {
    const part = new Map<number, number>();
    for (const tile of tiles) {
      const at = origin.get(typeof tile === 'string' ? tile : tile.tileId);
      if (at === undefined) continue;
      part.set(at, (part.get(at) ?? 0) + 1);
    }
    for (const [index, size] of part) {
      remaining[index] = remaining[index]! - size;
      // A split, or tiles from two different old groups joining one set.
      if (size !== before[index]!.tiles.length || part.size > 1)
        changes.add(index);
    }
  }
  for (const [id, index] of origin) {
    if (!changes.has(index) && remaining[index] === 0) origin.delete(id);
  }
  return origin;
}

export function savedTileSound(
  game: RummikubView,
  previous: RummikubView | null,
) {
  const event = game.latest;
  if (!event) return null;
  if (game.phase !== 'playing' || event.verb === 'game-ended')
    return game.results.at(-1)?.reason === 'blocked' ? 'blocked' : 'win';
  if (event.verb === 'next-game') return 'rack';
  if (event.verb !== 'submit-turn') return event.verb;
  if (
    previous &&
    previous.gameNumber === game.gameNumber &&
    (previous.latest?.serial ?? 0) + 1 === event.serial
  ) {
    if (
      event.actor &&
      previous.players[event.actor]?.opened === false &&
      game.players[event.actor]?.opened
    )
      return 'opening';
    if (regroupedTiles(previous.table, game.table).size) return 'regroup';
  }
  return 'place';
}
