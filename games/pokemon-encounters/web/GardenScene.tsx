import { TableScene, tableGeometry } from '@tablemax/web-host';
import pack from '../../../assets/games/pokemon-encounters/table.pck?url';

// The same blank piece is used on either side of every slot. The existing
// CardSkin owns the entire authorized face or identical back in the DOM.
export function GardenScene({
  compact,
  player,
  deck,
  discard,
}: {
  compact: boolean;
  player: boolean;
  deck: number;
  discard: number;
}) {
  return (
    <TableScene
      game="pokemon-encounters"
      pack={pack}
      compact={compact}
      still
      watch=".game-table"
      describe={(root, rect) => {
        const { face, collect } = tableGeometry(root, rect);
        const boards = collect(
          player
            ? '.game-table .game-seats .pokemon-board'
            : '.game-table .game-seats .seat.game-seat',
        ).map((el) => ({
          ...face(el),
          active: !player && el.classList.contains('active'),
        }));
        const cards = collect(
          '.game-table .game-seats .pokemon-board .card-slot .card-surface',
        ).map((el) => ({
          ...face(el),
          selected: !!el.closest('button.card-slot.selected'),
        }));
        const stands = collect(
          player
            ? '.game-table .player-decision-workbench'
            : '.game-table .table-side .decision-dashboard',
        ).map(face);
        const piles = collect('.game-table .pile-zone .pokemon-card').map(
          (el) => ({
            ...face(el),
            layers: Math.min(5, el.closest('.deck-pile') ? deck : discard),
          }),
        );
        return { boards, cards, stands, piles, player };
      }}
    />
  );
}
