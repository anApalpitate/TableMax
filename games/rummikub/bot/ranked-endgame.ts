import type { BotStrategy } from '@tablemax/game-sdk';
import { planTurn } from './planner';
import { scoreMeldBranches } from './branch-ranking';
import { COLORS, getTile } from '../data/catalog';
import { createCoverCheck } from '../shared/cover-feasibility';
import { searchSets } from '../shared/solver';
import { inspectTurn, prepareTurn, TurnProofCache } from '../shared/turn';
import type { Action, PlayAction, RummikubView } from '../types';
import { rackFrontier, remainingRack } from './endgame-frontier';

/** The cover check only discards impossible targets. Every added layout must pass the real turn rules. */
function endgameChoice(
  view: RummikubView,
  teacher: Action,
  previous: readonly Action[],
  signal: AbortSignal,
  weights: readonly number[],
) {
  const self = view.self!;

  if (!self.opened) return teacher;
  const submitted = previous
    .filter((a): a is PlayAction => a.type === 'submit-turn')
    .map((action) => ({
      action,
      left: remainingRack(self.rack, action.table).length,
    }));
  const best = Math.min(self.rack.length, ...submitted.map((r) => r.left));
  if (best > 6) return teacher;
  const win = submitted.find((r) => r.left === 0);
  if (win) return win.action;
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
      ...(member === null && weights.some((w) => w !== 0)
        ? {
            scoreBranches: (choices, available) =>
              scoreMeldBranches(choices, available, weights),
          }
        : {}),
    });
    remainingNodes -= cover.nodes;
    if (!cover.melds) continue;
    const action = prepareTurn(
      { rack, opened: true, table: view.table },
      cover.melds,
      { maxNodes: 256, proofCache, signal },
    );
    if (!action) continue;
    if (member === null) return action;
    submitted.push({ action, left: 1 });
  }
  if (!submitted.length) return teacher;
  // The same heuristic reference is used for learning and for its zero-correction control.
  // Prefer the incumbent on equal rack counts; an immediate clearance is already fixed above.
  submitted.sort((a, b) => a.left - b.left);
  return submitted[0]!.action;
}

/** The learned scores only reorder alternatives in the full-rack cover search. */
export function rankedRackDecision(
  input: Parameters<BotStrategy['decide']>[0],
  weights: readonly number[],
) {
  const view = input.view as RummikubView;
  if (!view.self || view.self.seatId !== input.decision.seatId)
    throw Error('拉密策略决策身份不一致。');
  if (
    input.difficulty !== 'juewu' ||
    view.seatOrder.length !== 4 ||
    view.roundCount !== 1
  )
    throw Error('拉密模型与对局配置不兼容。');
  input.signal.throwIfAborted();
  const improvements: PlayAction[] = [];
  const plan = planTurn(view, 'juewu', input.signal, (candidate) => {
    improvements.push(candidate);
    if (improvements.length > 4) improvements.shift();
  });
  const legal = input.actions as Action[];
  const initial =
    plan.action ?? legal.find((a) => a.type === 'submit-turn') ?? legal[0];
  if (!initial) throw Error('拉密策略没有可用动作。');
  const ordered = [
    ...(plan.action ? [plan.action] : []),
    ...improvements.reverse(),
    ...legal,
  ];
  const choices = [
    ...new Map(
      ordered.map((action) => [JSON.stringify(action), action]),
    ).values(),
  ];
  const context = {
    rack: view.self.rack.map((t) => t.id),
    opened: view.self.opened,
    table: view.table,
  };
  for (const proposal of choices)
    if (proposal.type === 'submit-turn') inspectTurn(context, proposal);
  const frontier = rackFrontier(view, initial, choices, input.signal);
  const action = endgameChoice(view, initial, frontier, input.signal, weights);
  if (action.type === 'submit-turn') inspectTurn(context, action);
  input.signal.throwIfAborted();
  return { action, memory: null };
}
