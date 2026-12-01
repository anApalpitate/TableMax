import { original } from '../variants/original';
import { topology } from '../shared/topology';
const grid = topology(original.layout);
import type { Action } from '../rules';
import { categories } from '../rules/cards';
import type { PokemonView } from '../rules/project';
import type { StrategyMemory } from './memory';

export type CardId = string;
export type BeliefBoard = (CardId | null)[];

export const valueOf = (id: CardId) => {
  const card = byCategory.get(id)!;
  return card.value.kind === 'fixed' ? card.value.number! : null;
};
const byCategory = new Map(categories.map((c) => [c.categoryId, c]));

export function basicAction(
  view: PokemonView,
  actions: readonly Action[],
  seatId: string,
) {
  const own = view.boards[seatId]!;
  const priority = (slot: number) =>
    own[slot]!.faceUp ? 100 - (own[slot]!.card?.value ?? -100) : slot;
  let action: Action | undefined;
  if (view.phase === 'initial-flip')
    action = actions.find((a) => a.type === 'initial-flip');
  else if (view.phase === 'draw')
    action = actions.find((a) => a.type === 'draw' && a.source === 'deck');
  else if (view.phase === 'mew-other') {
    const start = view.seatOrder.indexOf(seatId);
    const other = view.seatOrder[(start + 1) % view.seatOrder.length]!;
    const candidates = actions.filter(
      (a): a is Extract<Action, { type: 'mew-target' }> =>
        a.type === 'mew-target' && a.seat === other,
    );
    candidates.sort(
      (a, b) =>
        (view.boards[other]![a.slot]!.faceUp ? 10 + a.slot : a.slot) -
        (view.boards[other]![b.slot]!.faceUp ? 10 + b.slot : b.slot),
    );
    action = candidates[0];
  } else if (view.phase === 'snorlax-choice')
    action = actions.find((a) => a.type === 'decline-ability');
  else if (view.phase === 'charizard-choice')
    action = actions.find((a) => a.type === 'peek');
  else if (view.phase === 'charizard-view')
    action = actions.find((a) => a.type === 'close-peek');
  else {
    const candidates = actions.filter(
      (
        a,
      ): a is Extract<Action, { type: 'replace' | 'initial-flip' | 'peek' }> =>
        a.type === 'replace',
    );
    candidates.sort(
      (a, b) =>
        (view.phase === 'rocket-pikachu'
          ? (own[a.slot]!.faceUp ? 10 + a.slot : a.slot) -
            (own[b.slot]!.faceUp ? 10 + b.slot : b.slot)
          : priority(a.slot) - priority(b.slot)) || a.slot - b.slot,
    );
    action = candidates[0];
  }
  return action ?? actions[0]!;
}

export function knownBoards(
  view: PokemonView,
  seatId: string,
  memory: StrategyMemory,
) {
  return Object.fromEntries(
    view.seatOrder.map((seat) => [
      seat,
      view.boards[seat]!.map(
        (slot, index) =>
          slot.card?.categoryId ??
          (seat === seatId ? memory.cards[index]! : null),
      ),
    ]),
  );
}

// Unseen cards are exchangeable: no assumptions about actual deck order,
// face-down boards or unknown cards below the discard top enter the strategy.
export function unseenCounts(
  view: PokemonView,
  known: Record<string, BeliefBoard>,
) {
  const counts = new Map(categories.map((c) => [c.categoryId, c.quantity]));
  for (const id of [
    ...Object.values(known).flat(),
    view.held?.categoryId ?? null,
    view.discardTop?.categoryId ?? null,
  ])
    if (id) counts.set(id, Math.max(0, (counts.get(id) ?? 0) - 1));
  return counts;
}

export function numericDistribution(counts: ReadonlyMap<string, number>) {
  const values = new Map<number, number>();
  for (const [id, count] of counts) {
    // An unknown Ditto has no fixed value; use the ordinary-card expectation
    // in this deliberately short-horizon level, rather than inventing a value.
    const value = valueOf(id);
    if (value !== null) values.set(value, (values.get(value) ?? 0) + count);
  }
  const total = [...values.values()].reduce((sum, count) => sum + count, 0);
  return [...values].map(([value, count]) => ({
    value,
    probability: count / total,
  }));
}

export function preliminaryScore(
  board: readonly (CardId | null)[],
  distribution: ReturnType<typeof numericDistribution>,
) {
  const mean = distribution.reduce(
    (sum, c) => sum + c.value * c.probability,
    0,
  );
  const value = (slot: number): number | null => {
    const id = board[slot];
    if (!id) return null;
    const fixed = valueOf(id);
    if (fixed !== null) return fixed;
    const adjacent = grid.horizontalNeighbors(slot).flatMap((next) => {
      const neighbor = board[next];
      const fixed = neighbor ? valueOf(neighbor) : null;
      return fixed === null ? [] : [fixed];
    });
    return adjacent.length ? Math.min(...adjacent) : mean;
  };
  const pair = (a: number, b: number) => (a === b ? 0 : a + b);
  let total = 0;
  for (const [top, bottom] of grid.columns) {
    const a = value(top!),
      b = value(bottom!);
    if (a !== null && b !== null) total += pair(a, b);
    else if (a !== null || b !== null) {
      const known = a ?? b!;
      total += distribution.reduce(
        (sum, c) => sum + c.probability * pair(known, c.value),
        0,
      );
    } else
      for (const left of distribution)
        for (const right of distribution)
          total +=
            left.probability *
            right.probability *
            pair(left.value, right.value);
  }
  return total;
}

export function bestPreliminaryPlacement(
  board: BeliefBoard,
  incoming: CardId | null,
  distribution: ReturnType<typeof numericDistribution>,
  _faceUp: readonly boolean[],
  scoreKnown: (board: BeliefBoard) => number = (candidate) =>
    preliminaryScore(candidate, distribution),
) {
  if (board.length !== _faceUp.length)
    throw new Error('Invalid placement board');
  let best = { slot: 0, score: Infinity };
  for (let slot = 0; slot < grid.count; slot++) {
    const next = [...board];
    next[slot] = incoming;
    const score = scoreKnown(next);
    if (score < best.score - 1e-9) best = { slot, score };
  }
  return best;
}

export function preliminaryEvaluation(
  view: PokemonView,
  seatId: string,
  memory: StrategyMemory,
) {
  const boards = knownBoards(view, seatId, memory);
  const own = boards[seatId]!;
  const distribution = numericDistribution(unseenCounts(view, boards));
  const faceUp = view.boards[seatId]!.map((slot) => slot.faceUp);
  const boardScore = (board: BeliefBoard) =>
    preliminaryScore(board, distribution);
  const opponents = view.seatOrder.filter((seat) => seat !== seatId);
  const lastRound = memory.version === 2 ? memory.summaries.at(-1) : undefined;
  const pace = lastRound
    ? Math.max(0.5, Math.min(1.5, 8 / Math.max(1, lastRound.turns)))
    : 1;
  const threatWeight = (seat: string) =>
    (view.winsBySeat[seat] === 2 ? 0.5 : 0.18) +
    (lastRound?.winners.includes(seat) ? 0.04 : 0);
  const otherScores = new Map(
    opponents.map((seat) => [seat, boardScore(boards[seat]!)]),
  );
  const opponentScore = Math.min(...otherScores.values());
  const criticalScore = Math.min(
    ...opponents
      .filter((seat) => view.winsBySeat[seat] === 2)
      .map((seat) => otherScores.get(seat)!),
  );
  const oneHidden = faceUp.filter(Boolean).length === 5;
  const endingRisk = Math.max(
    ...opponents.map((seat) => {
      const hidden = view.boards[seat]!.filter((slot) => !slot.faceUp).length;
      const history =
        memory.version === 2
          ? memory.history.filter((event) => event.actor === seat)
          : [];
      const discardRate = history.length
        ? history.filter((event) => event.verb === 'discard').length /
          history.length
        : 0;
      return (
        (hidden <= 1 ? 0.55 : hidden === 2 ? 0.25 : 0.05) *
        pace *
        (1 - discardRate * 0.3) *
        (view.winsBySeat[seat] === 2 ? 1.5 : 1)
      );
    }),
  );
  const positionCost = (score: number) =>
    score + Math.max(0, score - opponentScore) * endingRisk * 0.5;
  const baseline = positionCost(boardScore(own));
  const scorePlacement = (slot: number, incoming: CardId | null) => {
    const next = [...own];
    next[slot] = incoming;
    const ownScore = boardScore(next);
    const closes = oneHidden && !faceUp[slot];
    const criticalRival = criticalScore < ownScore;
    return (
      positionCost(ownScore) +
      (closes
        ? ownScore > opponentScore
          ? 24 + (criticalRival ? 12 : 0)
          : -12
        : 0)
    );
  };
  const score = (action: Action): number => {
    if (action.type === 'replace') {
      if (view.phase !== 'rocket-pikachu')
        return scorePlacement(action.slot, view.held!.categoryId);
      let result = scorePlacement(action.slot, null);
      for (const other of view.seatOrder.filter((seat) => seat !== seatId)) {
        const board = [...boards[other]!];
        board[action.slot] = null;
        result -=
          threatWeight(other) * (boardScore(board) - otherScores.get(other)!);
      }
      return result;
    }
    if (action.type === 'discard-held' || action.type === 'decline-ability')
      return baseline;
    if (action.type === 'swap') {
      const next = [...own];
      [next[action.a], next[action.b]] = [next[action.b]!, next[action.a]!];
      return positionCost(boardScore(next)) + 0.05;
    }
    if (action.type === 'mew-target') {
      const next = [...boards[action.seat]!];
      const incoming = next[action.slot]!;
      next[action.slot] = 'special-mew';
      return (
        positionCost(
          bestPreliminaryPlacement(
            own,
            incoming,
            distribution,
            faceUp,
            boardScore,
          ).score,
        ) -
        threatWeight(action.seat) *
          (boardScore(next) - otherScores.get(action.seat)!)
      );
    }
    if (action.type === 'draw') {
      if (action.source === 'deck') return baseline - 0.9;
      const incoming = view.discardTop!.categoryId;
      // Mandatory-effect cards need the deeper level's multi-step model.
      if (
        ['special-mew', 'special-team-rocket', 'special-zapdos'].includes(
          incoming,
        )
      )
        return baseline;
      return Math.min(
        ...Array.from({ length: grid.count }, (_, slot) =>
          scorePlacement(slot, incoming),
        ),
      );
    }
    if (action.type === 'peek') {
      if (memory.cards[action.slot]) return baseline + 0.1;
      const counterpart =
        own[
          grid.columns[grid.column(action.slot)]!.find(
            (slot) => slot !== action.slot,
          )!
        ];
      return (
        baseline -
        0.5 -
        (counterpart ? Math.abs(valueOf(counterpart) ?? 0) * 0.03 : 0)
      );
    }
    return baseline;
  };
  return { score, boards, distribution, baseline, opponentScore, endingRisk };
}

export function preliminaryAction(
  view: PokemonView,
  actions: readonly Action[],
  seatId: string,
  memory: StrategyMemory,
) {
  if (
    actions.length === 1 ||
    view.phase === 'initial-flip' ||
    view.phase === 'charizard-view'
  )
    return actions[0]!;
  const { score } = preliminaryEvaluation(view, seatId, memory);
  let best = actions[0]!;
  let bestScore = score(best);
  for (const candidate of actions.slice(1)) {
    const candidateScore = score(candidate);
    if (candidateScore < bestScore - 1e-9) {
      best = candidate;
      bestScore = candidateScore;
    }
  }
  return best;
}
