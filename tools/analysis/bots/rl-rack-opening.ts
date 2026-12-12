import { SearchBudget } from '../../../games/rummikub/bot/budget';
import { buildCandidates } from '../../../games/rummikub/bot/candidates';
import { planTurn } from '../../../games/rummikub/bot/planner';
import { prepareTurn } from '../../../games/rummikub/shared/turn';
import type {
  Action,
  Meld,
  PlayAction,
  RummikubView,
  Tile,
} from '../../../games/rummikub/types';
import { remainingRack } from './rl-rack-frontier';

const faceKey = (tile: Tile) =>
  tile.joker ? 'joker' : `${tile.color}/${tile.value}`;
const compatible = (a: Tile, b: Tile) =>
  !a.joker &&
  !b.joker &&
  ((a.value === b.value && a.color !== b.color) ||
    (a.color === b.color &&
      a.value !== b.value &&
      Math.abs(a.value! - b.value!) <= 2));

/** Compare legal opening compositions; drawing instead of an available opening is outside this decision. */
export function openingLayouts(
  view: RummikubView,
  teacher: Action,
  previous: readonly Action[],
  signal: AbortSignal,
): Action[] {
  const self = view.self!;
  if (self.opened || teacher.type !== 'submit-turn') return [teacher];
  const left = remainingRack(self.rack, teacher.table);
  if (!left.length) return [teacher];
  const size = self.rack.length - left.length,
    rack = self.rack.map((t) => t.id);
  const context = { rack, opened: false, table: view.table };
  const key = (tiles: readonly Tile[]) => tiles.map(faceKey).sort().join(',');
  const seen = new Set([key(left)]);
  const options: {
    table: Meld[];
    count: number;
    jokers: number;
    links: number;
    points: number;
  }[] = [];
  const offer = (table: Meld[]) => {
    if (options.length >= 24) return;
    const rest = remainingRack(self.rack, table),
      count = self.rack.length - rest.length;
    if (!rest.length || count < size - 2 || count > size) return;
    const id = key(rest);
    if (seen.has(id)) return;
    seen.add(id);
    options.push({
      table,
      count,
      jokers: rest.filter((t) => t.joker).length,
      links: rest.filter((t) => rest.some((v) => compatible(t, v))).length,
      points: rest.reduce((n, t) => n + (t.value ?? 30), 0),
    });
  };
  for (const action of previous)
    if (action.type === 'submit-turn') offer(action.table);
  const pool = buildCandidates(
    self.rack,
    [],
    new SearchBudget('default', signal),
  );
  const leftIds = new Set(left.map((t) => t.id));
  const played = pool.tiles
    .filter((t) => !leftIds.has(t.id))
    .sort(
      (a, b) =>
        Number(b.joker) - Number(a.joker) ||
        left.filter((t) => compatible(t, b)).length -
          left.filter((t) => compatible(t, a)).length,
    );
  const reserve = [
    0n,
    ...played.slice(0, 5).map((t) => pool.bits[pool.tiles.indexOf(t)]!),
  ];
  for (const blocked of reserve) {
    const allowed = pool.candidates.filter((m) => (m.mask & blocked) === 0n);
    for (const first of allowed.slice(0, 6)) {
      signal.throwIfAborted();
      let used = first.mask,
        points = first.meld.tiles.reduce((n, t) => n + t.value, 0);
      const melds = [first.meld];
      if (points >= 30) offer([...view.table, ...melds]);
      for (const c of allowed) {
        if (c.mask & used) continue;
        used |= c.mask;
        melds.push(c.meld);
        points += c.meld.tiles.reduce((n, t) => n + t.value, 0);
        if (points >= 30) offer([...view.table, ...melds]);
      }
      if (options.length >= 24) break;
    }
    if (options.length >= 24) break;
  }
  const result: PlayAction[] = [teacher];
  const priorities = [
    (o: (typeof options)[number]) => o.count,
    (o: (typeof options)[number]) => o.jokers,
    (o: (typeof options)[number]) => o.links,
    (o: (typeof options)[number]) => -o.points,
  ];
  for (const priority of priorities) {
    if (!options.length) break;
    options.sort(
      (a, b) =>
        priority(b) - priority(a) ||
        b.count - a.count ||
        b.links - a.links ||
        a.points - b.points,
    );
    const action = prepareTurn(context, options.shift()!.table, {
      signal,
      maxNodes: 128,
    });
    if (action) result.push(action);
  }
  return result;
}

/** A bounded next turn on the unchanged public table, evaluated only for authorized candidate layouts. */
export function openingFollowup(
  view: RummikubView,
  action: PlayAction,
  signal: AbortSignal,
) {
  const self = view.self!,
    left = remainingRack(self.rack, action.table);
  const hypothetical: RummikubView = {
    ...view,
    table: action.table,
    self: { ...self, opened: true, rack: left },
    players: {
      ...view.players,
      [self.seatId]: {
        ...view.players[self.seatId]!,
        opened: true,
        rackCount: left.length,
      },
    },
  };
  const next = planTurn(hypothetical, 'default', signal).action;
  const after = next ? remainingRack(left, next.table) : left;
  return [
    (left.length - after.length) / Math.max(1, left.length),
    Number(after.length === 0),
    Math.min(1, after.reduce((n, t) => n + (t.value ?? 30), 0) / 150),
  ];
}
