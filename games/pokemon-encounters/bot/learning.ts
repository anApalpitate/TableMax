import type { PokemonView } from '../rules/project';
import type { Action } from '../rules';

function drawFeatures(
  board: readonly { faceUp: boolean; card: { value: number | null } | null }[],
  discard: boolean,
  value: number | null,
  round: number,
  deck: number,
) {
  const visible = board.flatMap(({ card }) =>
    card?.value == null ? [] : [card.value],
  );
  const average =
    visible.reduce((sum, entry) => sum + entry, 0) /
    Math.max(visible.length, 1);
  const take = Number(discard);
  return [
    take,
    (take * (value ?? 0)) / 20,
    take * Number(value === null),
    (take * average) / 20,
    (take * visible.length) / board.length,
    take * Number(value !== null && visible.includes(value)),
    (take * Math.min(round, 10)) / 10,
    (take * Math.min(deck, 100)) / 100,
  ];
}

export function encodeOriginalDraw(
  view: PokemonView,
  action: Action,
  seat: string,
) {
  const board = view.boards[seat];
  if (view.turnSeat !== seat || !board || action.type !== 'draw') return null;
  return drawFeatures(
    board,
    action.source === 'discard',
    view.discardTop?.value ?? null,
    view.roundNumber,
    view.deckCount,
  );
}
