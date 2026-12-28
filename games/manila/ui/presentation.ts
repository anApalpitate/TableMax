import type { GameHost } from '@tablemax/web-host';
import type { ManilaView } from '../rules/view';
import { presentationChanges } from '../shared/presentation';

export function savedChanges(before: unknown, after: unknown): string[] {
  return presentationChanges(before as ManilaView, after as ManilaView);
}

// A ceiling from the visible berths. Never estimate a die result or a
// player's ability to pay. A docked vessel cannot return to the channel.
export function insuranceCeiling(
  game: Pick<ManilaView, 'boats' | 'spaces'>,
  seat: string,
) {
  const possible = game.boats.filter((b) => b.destination !== 'port').length;
  return game.spaces.reduce(
    (amount, s) =>
      amount +
      (s.kind === 'shipyard' && s.index < possible && s.occupant !== seat
        ? (s.payout ?? 0)
        : 0),
    0,
  );
}

export function berthLabel(boat: ManilaView['boats'][number]) {
  if (boat.destination === 'sea' || boat.destinationIndex === null) return '';
  return (
    (boat.destination === 'port' ? '港' : '坞') +
    ('ABC'[boat.destinationIndex] ?? '')
  );
}
export type Feedback = NonNullable<GameHost['feedback']>;
export const feedbackKey = (feedback: Feedback | null) =>
  feedback
    ? `manila:${feedback.instanceId}:${feedback.branch}:${feedback.revision}`
    : '';
export class SavedFeedback {
  private readonly seen = new Set<string>();
  constructor(initial: Feedback | null) {
    if (initial) this.seen.add(feedbackKey(initial));
  }
  accept(feedback: Feedback | null) {
    const key = feedbackKey(feedback);
    if (!key || this.seen.has(key)) return false;
    this.seen.add(key);
    if (this.seen.size > 64) this.seen.delete(this.seen.values().next().value!);
    return true;
  }
}
export type ManilaCue =
  | 'auction'
  | 'setup'
  | 'wood'
  | 'coin'
  | 'raise'
  | 'premium'
  | 'claim'
  | 'voyage'
  | 'dice'
  | 'water'
  | 'bell'
  | 'yard-result'
  | 'dock'
  | 'boarding'
  | 'repair'
  | 'pirate'
  | 'celebration';
export function cueFor(motion: string[]): ManilaCue | null {
  const has = (kind: string) =>
    motion.some(
      (value) =>
        value === `manila:${kind}` || value.startsWith(`manila:${kind}:`),
    );
  if (has('ended')) return 'celebration';
  if (has('plunder')) return 'pirate';
  // This single track already contains the settlement bell. A payment alone
  // must never imply that another boat has reached the shipyard.
  if (has('result') && has('repair')) return 'yard-result';
  if (has('result')) return 'bell';
  if (has('voyage')) return 'voyage';
  if (has('auction')) return 'auction';
  if (has('setup')) return 'setup';
  if (has('sail')) return 'dice';
  if (has('arrive')) return 'dock';
  if (has('repair')) return 'repair';
  if (has('insurance-pay')) return 'claim';
  if (has('board')) return 'boarding';
  if (has('pilot')) return 'water';
  if (has('insurance-income')) return 'premium';
  if (has('bid')) return 'raise';
  if (has('trade')) return 'coin';
  return has('place') ? 'wood' : null;
}

export function landingAfterRoll(motion: string[]) {
  if (cueFor(motion) !== 'dice') return null;
  if (motion.some((m) => m.startsWith('manila:repair:'))) return 'repair';
  return motion.some((m) => m.startsWith('manila:arrive:')) ? 'dock' : null;
}
