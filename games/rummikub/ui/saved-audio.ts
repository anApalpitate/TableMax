import type { RummikubView } from '../types';

// Ignore meld ordering and tile ordering. A simple extension keeps all old
// members together. Splitting or merging existing melds changes that relation.
function regrouped(before: RummikubView, game: RummikubView) {
  const after = new Map<string, number>();
  game.table.forEach((meld, index) => {
    for (const tile of meld.tiles) after.set(tile.tileId, index);
  });
  const used = new Set<number>();
  for (const meld of before.table) {
    const target = after.get(meld.tiles[0]!.tileId);
    if (
      target === undefined ||
      used.has(target) ||
      meld.tiles.some((tile) => after.get(tile.tileId) !== target)
    )
      return true;
    used.add(target);
  }
  return false;
}

export function savedTileSound(
  game: RummikubView,
  previous: RummikubView | null,
) {
  const event = game.latest;
  if (!event) return null;
  if (game.phase !== 'playing' || event.verb === 'game-ended')
    return game.results.at(-1)?.reason === 'blocked' ? 'blocked' : 'win';
  if (event.verb === 'next-game') return 'place';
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
    if (regrouped(previous, game)) return 'regroup';
  }
  return 'place';
}
