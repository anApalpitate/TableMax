import { original } from '../variants/original';
import { topology } from '../shared/topology';
const grid = topology(original.layout);
import { instances } from './cards';
import { scoreBoard, type Score } from './scoring';
import type { JsonValue, PublicAction } from '@tablemax/game-sdk';
import { validPublicAction } from './public-actions';
import {
  validDiscardSources,
  type DiscardEffect,
} from '../shared/discard-trails';

const validInstances = new Set(instances);

export const phases = [
  'initial-flip',
  'draw',
  'place',
  'mew-other',
  'mew-self',
  'rocket-meowth',
  'rocket-pikachu',
  'zapdos-self',
  'zapdos-receive',
  'snorlax-choice',
  'charizard-choice',
  'charizard-view',
  'round-result',
  'match-result',
] as const;
export type Phase = (typeof phases)[number];
export type Slot = { instanceId: string; faceUp: boolean };
export type State = {
  gameId: 'pokemon-encounters';
  rulesVersion: 'tablemax-cn-s19-v1';
  stateVersion: 1;
  roundNumber: number;
  seatOrder: string[];
  winsBySeat: Record<string, number>;
  boards: Record<string, Slot[]>;
  deck: string[];
  discard: string[];
  held: string | null;
  phase: Phase;
  turnSeat: string;
  initialDone: string[];
  step: number;
  drawSource: 'deck' | 'discard' | null;
  coin: 'meowth' | 'pikachu' | null;
  recipientQueue: string[];
  recipientIndex: number;
  peekSlot: number | null;
  roundResult: { scores: Record<string, Score>; winners: string[] } | null;
  matchWinners: string[];
  events: {
    id: number;
    kind: 'draw' | 'replace' | 'effect-complete' | 'round-result';
    text: string;
    action?: PublicAction;
    effect?: DiscardEffect;
  }[];
};

export function actor(s: State): string {
  return s.phase === 'zapdos-receive'
    ? s.recipientQueue[s.recipientIndex]!
    : s.turnSeat;
}
export function decisionId(s: State, seat: string) {
  if (s.phase === 'initial-flip') return `r${s.roundNumber}-initial-${seat}`;
  return `r${s.roundNumber}-d${s.step}-${s.phase}-${seat}`;
}

// Copy the ordinary JSON graph without serializing the entire event history.
// Delegate non-JSON extensions to the native serializer rather than flattening them.
export function copyState(state: State): State {
  const copies = new Map<object, JsonValue>();
  let needsNativeClone = false;
  function copy(value: JsonValue): JsonValue {
    if (typeof value === 'function' || typeof value === 'symbol')
      needsNativeClone = true;
    if (value === null || typeof value !== 'object' || needsNativeClone)
      return value;
    const known = copies.get(value);
    if (known !== undefined) return known;
    const array = Array.isArray(value);
    const prototype = Object.getPrototypeOf(value);
    if (
      array
        ? prototype !== Array.prototype
        : prototype !== Object.prototype && prototype !== null
    ) {
      needsNativeClone = true;
      return value;
    }
    // Allocate the array directly: unknown caller metadata can shadow array methods.
    const result = array ? new Array<JsonValue>(value.length) : {};
    copies.set(value, result);
    const source = value as Record<string, JsonValue>;
    const fields = result as Record<string, JsonValue>;
    for (const key of Object.keys(value)) {
      if (key === '__proto__') {
        needsNativeClone = true;
        break;
      }
      fields[key] = copy(source[key]!);
    }
    return result;
  }
  const result = copy(state) as State;
  return needsNativeClone ? structuredClone(state) : result;
}

export function validateState(input: unknown, seats: readonly string[]): State {
  const s = input as State;
  const fail = () => {
    throw new Error('Invalid Pokemon state');
  };
  if (
    !s ||
    s.gameId !== 'pokemon-encounters' ||
    s.rulesVersion !== 'tablemax-cn-s19-v1' ||
    s.stateVersion !== 1 ||
    !Array.isArray(s.seatOrder) ||
    JSON.stringify(s.seatOrder) !== JSON.stringify(seats) ||
    seats.length < original.players.min ||
    seats.length > original.players.max ||
    new Set(seats).size !== seats.length ||
    !phases.includes(s.phase) ||
    !seats.includes(s.turnSeat) ||
    !Number.isInteger(s.roundNumber) ||
    s.roundNumber < 1 ||
    !Number.isInteger(s.step) ||
    s.step < 0 ||
    !s.boards ||
    !s.winsBySeat ||
    !Array.isArray(s.deck) ||
    !Array.isArray(s.discard) ||
    !Array.isArray(s.initialDone) ||
    !Array.isArray(s.recipientQueue) ||
    !Array.isArray(s.matchWinners) ||
    !Array.isArray(s.events)
  )
    return fail();
  if (
    Object.keys(s.boards).length !== seats.length ||
    Object.keys(s.winsBySeat).length !== seats.length ||
    seats.some(
      (seat) =>
        !Number.isInteger(s.winsBySeat[seat]) ||
        s.winsBySeat[seat]! < 0 ||
        s.winsBySeat[seat]! > original.winningRounds ||
        !Array.isArray(s.boards[seat]) ||
        s.boards[seat]!.length !== grid.count ||
        s.boards[seat]!.some(
          (slot) =>
            !slot ||
            typeof slot.instanceId !== 'string' ||
            typeof slot.faceUp !== 'boolean',
        ),
    )
  )
    return fail();
  const all = [
    ...seats.flatMap((seat) => s.boards[seat]!.map((slot) => slot.instanceId)),
    ...s.deck,
    ...s.discard,
    ...(s.held === null ? [] : [s.held]),
  ];
  if (
    all.length !== instances.length ||
    new Set(all).size !== instances.length ||
    all.some((id) => !validInstances.has(id))
  )
    return fail();
  if (
    !['deck', 'discard', null].includes(s.drawSource) ||
    !['meowth', 'pikachu', null].includes(s.coin) ||
    (s.peekSlot !== null &&
      (!Number.isInteger(s.peekSlot) ||
        s.peekSlot < 0 ||
        s.peekSlot >= grid.count)) ||
    !Number.isInteger(s.recipientIndex) ||
    s.recipientIndex < 0 ||
    new Set(s.initialDone).size !== s.initialDone.length ||
    s.initialDone.some((seat) => !seats.includes(seat))
  )
    return fail();
  const result = s.phase === 'round-result' || s.phase === 'match-result';
  const holds = [
    'place',
    'mew-other',
    'mew-self',
    'rocket-meowth',
    'rocket-pikachu',
    'zapdos-self',
    'zapdos-receive',
  ].includes(s.phase);
  if (
    holds !== (s.held !== null) ||
    (s.phase === 'initial-flip' &&
      (s.initialDone.length >= seats.length ||
        s.drawSource !== null ||
        // Old initial snapshots keep their empty discard; never supplement on load.
        ![0, 1].includes(s.discard.length) ||
        s.deck.length !== 56 - seats.length * 6 - s.discard.length ||
        seats.some(
          (seat) =>
            s.boards[seat]!.filter((c) => c.faceUp).length !==
            (s.initialDone.includes(seat) ? 1 : 0),
        ))) ||
    (s.phase !== 'initial-flip' && s.initialDone.length !== seats.length)
  )
    return fail();
  const required: Partial<Record<Phase, string>> = {
    'mew-other': 'special-mew',
    'rocket-meowth': 'special-team-rocket',
    'rocket-pikachu': 'special-team-rocket',
    'zapdos-self': 'special-zapdos',
  };
  if (required[s.phase] && s.held?.split('#')[0] !== required[s.phase])
    return fail();
  if (
    (s.phase === 'rocket-meowth' && s.coin !== 'meowth') ||
    (s.phase === 'rocket-pikachu' && s.coin !== 'pikachu')
  )
    return fail();
  const queue = Array.from(
    { length: seats.length - 1 },
    (_, i) => seats[(seats.indexOf(s.turnSeat) + i + 1) % seats.length]!,
  );
  if (s.phase === 'zapdos-receive') {
    if (
      JSON.stringify(queue) !== JSON.stringify(s.recipientQueue) ||
      s.recipientIndex >= queue.length
    )
      return fail();
  } else if (s.recipientQueue.length !== 0 || s.recipientIndex !== 0)
    return fail();
  if (s.phase === 'charizard-view') {
    if (s.peekSlot === null || s.boards[s.turnSeat]![s.peekSlot]!.faceUp)
      return fail();
  } else if (s.peekSlot !== null) return fail();
  if (
    s.phase === 'charizard-choice' &&
    s.boards[s.turnSeat]!.every((c) => c.faceUp)
  )
    return fail();
  if (result) {
    if (
      !s.roundResult ||
      s.held !== null ||
      seats.some((seat) => s.boards[seat]!.some((c) => !c.faceUp))
    )
      return fail();
    const scores = Object.fromEntries(
      seats.map((seat) => [
        seat,
        scoreBoard(s.boards[seat]!.map((c) => c.instanceId)),
      ]),
    );
    const min = Math.min(...Object.values(scores).map((v) => v.total));
    const winners = seats.filter((seat) => scores[seat]!.total === min);
    if (
      JSON.stringify(scores) !== JSON.stringify(s.roundResult.scores) ||
      JSON.stringify(winners) !== JSON.stringify(s.roundResult.winners) ||
      winners.some((seat) => s.winsBySeat[seat]! < 1)
    )
      return fail();
  } else if (s.roundResult !== null) return fail();
  const match = seats.filter(
    (seat) => s.winsBySeat[seat] === original.winningRounds,
  );
  if (
    JSON.stringify(match) !== JSON.stringify(s.matchWinners) ||
    (s.phase === 'match-result') !== match.length > 0
  )
    return fail();
  if (
    s.events.length > 30 ||
    s.events.some(
      (event, i) =>
        !Number.isInteger(event.id) ||
        event.id < 1 ||
        event.id > s.step ||
        (i > 0 && event.id <= s.events[i - 1]!.id) ||
        !['draw', 'replace', 'effect-complete', 'round-result'].includes(
          event.kind,
        ) ||
        typeof event.text !== 'string' ||
        event.text.length > 100 ||
        (event.action !== undefined &&
          !validPublicAction(event.action, seats)) ||
        (event.effect !== undefined &&
          (!event.action ||
            !['replace', 'zapdos-pass', 'rocket-refill', 'discard'].includes(
              event.action.verb,
            ) ||
            !event.effect ||
            typeof event.effect !== 'object' ||
            Array.isArray(event.effect) ||
            Object.keys(event.effect).join(',') !== 'discardSources' ||
            !validDiscardSources(
              event.effect.discardSources,
              seats,
              grid.count,
            ))),
    )
  )
    return fail();
  return copyState(s);
}
