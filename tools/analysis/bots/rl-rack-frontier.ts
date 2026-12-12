import type { JsonValue } from '../../../packages/game-sdk/src/index';
import { getTile } from '../../../games/rummikub/data/catalog';
import { parseMeld } from '../../../games/rummikub/shared/melds';
import {
  prepareTurn,
  TurnProofCache,
} from '../../../games/rummikub/shared/turn';
import type {
  Action,
  Meld,
  RummikubView,
  Tile,
} from '../../../games/rummikub/types';

export function remainingRack(rack: readonly Tile[], table: readonly Meld[]) {
  const ids = new Set(table.flatMap((m) => m.tiles.map((t) => t.tileId)));
  return rack.filter((t) => !ids.has(t.id));
}

/** Supplement a complete layout with legal extensions built from the remaining rack. */
export function rackFrontier(
  view: RummikubView,
  teacher: Action,
  previous: readonly Action[],
  signal: AbortSignal,
): JsonValue[] {
  const self = view.self!;
  if (!self.opened) return [...previous];
  const initial = teacher.type === 'submit-turn' ? teacher.table : view.table;
  const remaining = remainingRack(self.rack, initial);
  if (!remaining.length) return [teacher];
  const choices = new Map<string, Action>([[JSON.stringify(teacher), teacher]]);
  for (const a of previous) {
    if (
      a.type === 'submit-turn' &&
      remainingRack(self.rack, a.table).length <= remaining.length + 1
    )
      choices.set(JSON.stringify(a), a);
  }
  if (remaining.length > 8) return [...choices.values()];
  const context = {
    rack: self.rack.map((t) => t.id),
    opened: true,
    table: view.table,
  };
  const proofs = new TurnProofCache();
  const frontier = [{ table: initial, rack: remaining }];
  let attempts = 0,
    validations = 0;
  for (let i = 0; i < frontier.length && i < 5; i++) {
    const { table, rack } = frontier[i]!;
    const accept = (index: number, melds: Meld[]) => {
      if (validations >= 12) return;
      validations++;
      const candidate = prepareTurn(
        context,
        [...table.slice(0, index), ...melds, ...table.slice(index + 1)],
        { proofCache: proofs, maxNodes: 160, signal },
      );
      if (!candidate) return;
      const key = JSON.stringify(candidate);
      if (choices.has(key)) return;
      choices.set(key, candidate);
      frontier.push({
        table: candidate.table,
        rack: remainingRack(rack, candidate.table),
      });
    };
    for (const [index, meld] of table.entries()) {
      signal.throwIfAborted();
      const ordered = [...meld.tiles].sort((a, b) => a.value - b.value);
      const bindings = Object.fromEntries(
        ordered
          .filter((t) => getTile(t.tileId).joker)
          .map((t) => [t.tileId, { color: t.color, value: t.value }]),
      );
      for (const t of rack) {
        if (attempts++ >= 512 || validations >= 12)
          return [...choices.values()];
        const extended = parseMeld(
          [...ordered.map((v) => v.tileId), t.id],
          bindings,
          meld.kind,
        );
        if (extended) accept(index, [extended]);
        if (!t.joker && meld.kind === 'run' && t.color === ordered[0]!.color) {
          const pivot = ordered.findIndex((v) => v.value === t.value);
          if (pivot >= 2 && ordered.length - pivot >= 3) {
            const first = parseMeld(
              ordered.slice(0, pivot + 1).map((v) => v.tileId),
              bindings,
              'run',
            );
            const last = parseMeld(
              [t.id, ...ordered.slice(pivot + 1).map((v) => v.tileId)],
              bindings,
              'run',
            );
            if (first && last) accept(index, [first, last]);
          }
        }
      }
      if (ordered.length < 4) continue;
      for (const [j, t] of ordered.entries()) {
        if (
          getTile(t.tileId).joker ||
          (meld.kind === 'run' && j !== 0 && j !== ordered.length - 1)
        )
          continue;
        const rest = parseMeld(
          ordered.filter((v) => v !== t).map((v) => v.tileId),
          bindings,
          meld.kind,
        );
        if (!rest) continue;
        for (let u = 0; u < rack.length; u++)
          for (let v = u + 1; v < rack.length; v++) {
            if (attempts++ >= 512 || validations >= 12)
              return [...choices.values()];
            const newMeld = parseMeld([t.tileId, rack[u]!.id, rack[v]!.id]);
            if (newMeld) accept(index, [rest, newMeld]);
          }
      }
    }
  }
  return [...choices.values()];
}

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
