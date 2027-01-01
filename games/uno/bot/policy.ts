import type { BotDifficulty } from '@tablemax/game-sdk';
import { getCard } from '../data/catalog';
import type { UnoDecisionObservation } from '../rules/project';
import { leadingRival, pressureOnLeader } from './mischief';
import type { Action, Card, Color } from '../types';
import type { Memory } from './memory';

const points = (card: Card) =>
  card.kind === 'number' ? card.value! : card.color ? 20 : 50;
function adjacent(
  view: UnoDecisionObservation,
  seat: string,
  direction = view.direction,
  steps = 1,
): string {
  return view.seatOrder[
    (view.seatOrder.indexOf(seat) +
      direction * steps +
      view.seatOrder.length * 2) %
      view.seatOrder.length
  ]!;
}
function colorCount(hand: readonly Card[], color: Color): number {
  return hand.filter((card) => card.color === color).length;
}
function chosenColorScore(
  view: UnoDecisionObservation,
  color: Color,
  hand: readonly Card[],
  memory: Memory,
  difficulty: BotDifficulty,
): number {
  let value =
    colorCount(hand, color) * 8 +
    hand
      .filter((card) => card.color === color)
      .reduce((sum, card) => sum + points(card), 0) *
      0.18;
  if ((difficulty === 'juewu' || difficulty === 'mischief') && view.self) {
    const rival = adjacent(view, view.self.seatId),
      known = memory.knownCards[rival] ?? [],
      hint = memory.colorHints[rival];
    value -= known.filter((id) => getCard(id).color === color).length * 5;
    if (hint?.color === color)
      value -= hint.strength * (view.players[rival]!.handCount <= 2 ? 14 : 5);
  }
  return value;
}
export function chooseAction(
  view: UnoDecisionObservation,
  rawActions: readonly Action[],
  memory: Memory,
  difficulty: BotDifficulty,
  signal?: AbortSignal,
  random: { next(): number } = { next: () => 0 },
): Action {
  if (!view.self || !rawActions.length)
    throw new Error('UNO 策略没有本人合法选择。');
  if (signal?.aborted) throw new Error('UNO 策略已取消。');
  const self = view.self,
    hand = self.hand;
  // Every tier handles out-of-turn UNO race responses before the main turn.
  const uno =
    rawActions.find((a) => a.type === 'declare-uno') ??
    rawActions.find((a) => a.type === 'catch-uno');
  if (uno) return uno;
  const choose = rawActions.filter(
    (a): a is Extract<Action, { type: 'choose-color' }> =>
      a.type === 'choose-color',
  );
  if (choose.length && difficulty === 'default')
    return choose[Math.floor(random.next() * choose.length)]!;
  if (choose.length) {
    let best = choose[0]!;
    let score = chosenColorScore(view, best.color, hand, memory, difficulty);
    for (let i = 1; i < choose.length; i++) {
      const candidate = choose[i]!;
      const value = chosenColorScore(
        view,
        candidate.color,
        hand,
        memory,
        difficulty,
      );
      if (value > score) {
        best = candidate;
        score = value;
      }
    }
    return best;
  }
  const accept = rawActions.find((a) => a.type === 'accept-draw-four');
  if (accept) {
    const challenge = rawActions.find((a) => a.type === 'challenge-draw-four');
    const claim = view.drawFour;
    // A challenge is based on authorized remembered evidence, never a hidden flag.
    const knownGuilty =
      claim &&
      (memory.knownCards[claim.offender] ?? []).some(
        (id) => getCard(id).color === claim.previousColor,
      );
    if (difficulty !== 'default' && knownGuilty && challenge) return challenge;
    // Transfer only a legally usable +4 from our own authorized hand.
    if (
      !rawActions.some(
        (a) =>
          a.type === 'play' &&
          getCard(a.cardId).kind === 'wild-draw-four' &&
          !hand.some((card) => card.color === view.activeColor),
      )
    )
      return accept;
  }
  const plays = rawActions
    .filter((a): a is Extract<Action, { type: 'play' }> => a.type === 'play')
    .filter(
      (a) =>
        getCard(a.cardId).kind !== 'wild-draw-four' ||
        !hand.some((c) => c.color === view.activeColor),
    );
  if (!plays.length) {
    const fallback = rawActions.find(
      (a) =>
        a.type === 'draw' ||
        a.type === 'pass' ||
        a.type === 'accept-draw-penalty',
    );
    if (!fallback) throw new Error('UNO 策略没有合法主动作。');
    return fallback;
  }
  if (difficulty === 'default') {
    const ids = [...new Set(plays.map((a) => a.cardId))];
    const id = ids[Math.floor(random.next() * ids.length)]!;
    const variants = plays.filter((a) => a.cardId === id);
    return variants[Math.floor(random.next() * variants.length)]!;
  }
  const seat = self.seatId,
    next = adjacent(view, seat),
    danger = view.players[next]!.handCount <= 2;
  const leader = difficulty === 'mischief' ? leadingRival(view) : undefined;
  function evaluate(action: Extract<Action, { type: 'play' }>): number {
    const card = getCard(action.cardId),
      remaining = hand.filter((c) => c.id !== action.cardId),
      color = card.color ?? action.color!;
    if (!remaining.length) return 100000;
    let score =
      points(card) * 0.6 +
      chosenColorScore(view, color, remaining, memory, difficulty);
    score -= card.color === null ? 30 : 0; // Save flexible wilds while ordinary exits remain.
    if (card.kind === 'draw-two') score += danger ? 48 : 11;
    if (card.kind === 'wild-draw-four') score += danger ? 58 : 13;
    if (card.kind === 'skip') score += danger ? 37 : 8;
    if (card.kind === 'reverse') {
      const opposite = adjacent(view, seat, view.direction === 1 ? -1 : 1);
      score +=
        view.seatOrder.length === 2
          ? 12
          : danger
            ? view.players[opposite]!.handCount > 2
              ? 32
              : -8
            : 3;
    }
    if (difficulty === 'doubao') return score;
    // Score next two accessible plays under visible colors/symbols, plus last-card risk.
    let followups = 0;
    for (const c of remaining) {
      if (signal?.aborted) throw new Error('UNO 策略已取消。');
      if (
        c.color === null ||
        c.color === color ||
        (c.kind === card.kind &&
          (c.kind !== 'number' || c.value === card.value))
      )
        followups++;
    }
    score +=
      followups * 4 +
      new Set(remaining.filter((c) => c.color).map((c) => c.color)).size * 2;
    const extraTurn =
      view.seatOrder.length === 2 &&
      (['skip', 'reverse'].includes(card.kind) ||
        (!view.setup?.drawPenaltyStacking &&
          ['draw-two', 'wild-draw-four'].includes(card.kind)));
    if (extraTurn)
      score += followups ? 20 + Math.max(...remaining.map(points)) * 0.3 : -12;
    if (remaining.length === 1) {
      const last = remaining[0]!;
      score += last.color === null ? 26 : last.color === color ? 23 : 4;
      if (
        extraTurn &&
        (last.color === null || last.color === color || last.kind === card.kind)
      )
        score += 100;
    }
    const responder =
      card.kind === 'reverse' && view.seatOrder.length > 2
        ? adjacent(view, seat, view.direction === 1 ? -1 : 1)
        : card.kind === 'skip' ||
            (!view.setup?.drawPenaltyStacking &&
              ['draw-two', 'wild-draw-four'].includes(card.kind))
          ? adjacent(view, seat, view.direction, 2)
          : next;
    if (responder !== seat && view.players[responder]!.handCount === 1) {
      const known = memory.knownCards[responder] ?? [],
        hint = memory.colorHints[responder];
      if (
        known.some(
          (id) =>
            getCard(id).color === color ||
            getCard(id).color === null ||
            (getCard(id).kind === card.kind &&
              getCard(id).value === card.value),
        )
      )
        score -= 80;
      else if (hint?.color === color) score -= hint.strength * 30;
    }
    return (
      score + (leader ? pressureOnLeader(view, action, memory, leader) : 0)
    );
  }
  // Keep the former card/colour tie-break while scoring each play once.
  let best = plays[0]!;
  if (plays.length === 1) return best;
  let bestScore = evaluate(best);
  for (let i = 1; i < plays.length; i++) {
    const candidate = plays[i]!;
    const score = evaluate(candidate);
    if (
      score > bestScore ||
      (score === bestScore &&
        (candidate.cardId.localeCompare(best.cardId) ||
          String(candidate.color).localeCompare(String(best.color))) < 0)
    ) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}
