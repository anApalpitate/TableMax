import { COLORS, getTile } from '../../../games/rummikub/data/catalog';
import { createCoverCheck } from '../../../games/rummikub/shared/cover-feasibility';
import { searchSets } from '../../../games/rummikub/shared/solver';
import {
  prepareTurn,
  TurnProofCache,
} from '../../../games/rummikub/shared/turn';
import type {
  Action,
  PlayAction,
  RummikubView,
} from '../../../games/rummikub/types';
import { remainingRack } from './rl-rack-frontier';

/** The cover check only discards impossible targets. Every added layout must pass the real turn rules. */
export function endgameChoices(
  view: RummikubView,
  teacher: Action,
  previous: readonly Action[],
  signal: AbortSignal,
) {
  const self = view.self!;
  const referenceOnly = () => ({ reference: teacher, actions: [teacher] });
  if (!self.opened) return referenceOnly();
  const submitted = previous
    .filter((a): a is PlayAction => a.type === 'submit-turn')
    .map((action) => ({
      action,
      left: remainingRack(self.rack, action.table).length,
    }));
  const best = Math.min(self.rack.length, ...submitted.map((r) => r.left));
  if (best > 6) return referenceOnly();
  const win = submitted.find((r) => r.left === 0);
  if (win) return { reference: win.action, actions: [win.action] };
  const rack = self.rack.map((t) => t.id),
    old = view.table.flatMap((m) => m.tiles.map((p) => p.tileId));
  const faces = new Map<string, string>();
  for (const t of self.rack)
    if (!faces.has(`${t.color}/${t.value}`))
      faces.set(`${t.color}/${t.value}`, t.id);
  const omit = [null, ...(best > 1 ? [...faces.values()].slice(0, 4) : [])];
  const possible = createCoverCheck(signal),
    proofCache = new TurnProofCache();
  let remainingNodes = 768;
  for (const member of omit) {
    signal.throwIfAborted();
    if (remainingNodes <= 1) break;
    const target = [...old, ...rack.filter((id) => id !== member)];
    if (target.length === old.length) continue;
    const counts = Array<number>(53).fill(0);
    for (const id of target) {
      const t = getTile(id);
      counts[t.joker ? 52 : 13 * COLORS.indexOf(t.color!) + t.value! - 1]!++;
    }
    if (!possible(counts, counts, false)) continue;
    const cover = searchSets(target, target, {
      maxNodes: Math.min(512, remainingNodes - 1),
      signal,
    });
    remainingNodes -= cover.nodes;
    if (!cover.melds) continue;
    const action = prepareTurn(
      { rack, opened: true, table: view.table },
      cover.melds,
      { maxNodes: 256, proofCache, signal },
    );
    if (!action) continue;
    if (member === null) return { reference: action, actions: [action] };
    submitted.push({ action, left: 1 });
  }
  if (!submitted.length) return referenceOnly();
  // The same heuristic reference is used for learning and for its zero-correction control.
  // Prefer the incumbent on equal rack counts; an immediate clearance is already fixed above.
  submitted.sort((a, b) => a.left - b.left);
  const first = submitted[0]!;
  const actions = [
    ...new Map(
      submitted
        .filter((r) => r.left <= first.left + 1)
        .map((r) => [JSON.stringify(r.action), r.action]),
    ).values(),
  ].slice(0, 6);
  return { reference: first.action, actions };
}
