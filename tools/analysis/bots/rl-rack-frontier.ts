import { remainingRack } from '../../../games/rummikub/bot/endgame-frontier';
import type { Action, RummikubView } from '../../../games/rummikub/types';
export {
  rackFrontier,
  remainingRack,
} from '../../../games/rummikub/bot/endgame-frontier';

export function rackOutlook(view: RummikubView, action: Action): number[] {
  const self = view.self!;
  const table = action.type === 'submit-turn' ? action.table : view.table;
  const rest = remainingRack(self.rack, table);
  const naturals = rest.filter((t) => !t.joker);
  let connected = 0,
    doubles = 0;
  for (const [i, t] of naturals.entries()) {
    if (
      naturals.some(
        (v) =>
          v.id !== t.id &&
          ((v.value === t.value && v.color !== t.color) ||
            (v.color === t.color &&
              v.value !== t.value &&
              Math.abs(v.value! - t.value!) <= 2)),
      )
    )
      connected++;
    if (
      naturals
        .slice(i + 1)
        .some((v) => v.color === t.color && v.value === t.value)
    )
      doubles++;
  }
  const minimum = Math.min(
    ...view.seatOrder
      .filter((id) => id !== self.seatId)
      .map((id) => view.players[id]!.rackCount),
  );
  return [
    connected / Math.max(1, rest.length),
    doubles / Math.max(1, rest.length),
    Math.min(1, rest.length / 20),
    Number(rest.length === 0),
    Number(rest.length <= 2),
    Number(minimum <= 2),
    Math.min(1, table.filter((m) => m.tiles.length >= 4).length / 15),
  ];
}
