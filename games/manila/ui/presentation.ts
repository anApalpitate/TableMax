import type { GameHost } from '@tablemax/web-host';
import type { ManilaView, SpaceView } from '../rules/view';
import { presentationChanges } from '../shared/presentation';

export function savedChanges(before: unknown, after: unknown): string[] {
  return presentationChanges(before as ManilaView, after as ManilaView);
}

// A ceiling from the visible berths. Never estimate a die result or a
// player's ability to pay. A docked vessel cannot return to the channel.
function insuranceQuote(
  game: Pick<ManilaView, 'boats' | 'spaces'>,
  seat?: string,
) {
  const possible = game.boats.filter((b) => b.destination !== 'port').length;
  const fees = game.spaces
    .filter((s) => s.kind === 'shipyard' && s.index < possible)
    .sort((a, b) => a.index - b.index)
    .map((s) => (s.occupant === seat ? 0 : (s.payout ?? 0)));
  return { fees, ceiling: fees.reduce((sum, fee) => sum + fee, 0) };
}

export function insuranceCeiling(
  game: Pick<ManilaView, 'boats' | 'spaces'>,
  seat?: string,
) {
  return insuranceQuote(game, seat).ceiling;
}

export const insuranceTerms =
  '送修第 1、2、3 艘依次赔 6、8、15 比索。空岗照赔，自有坞位免赔。';

export function insuranceOffer(game: ManilaView, space: SpaceView) {
  const seat = game.self?.seatId;
  const { fees, ceiling } = insuranceQuote(game, seat);
  const first = `先收 ₱${space.payout}`;
  if (!fees.length) return first + '，船已全部入港，无须赔付';
  const parts = fees.includes(0)
    ? fees
        .map((fee, i) => 'ABC'.charAt(i) + (fee ? ' 赔 ₱' + fee : ' 免赔'))
        .join('、')
    : '送修依次赔 ' + fees.join('＋');
  return `${first}，${parts}，最多赔 ₱${ceiling}`;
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

// A payout is recorded only alongside a result. Preserve the settlement mix
// (or finale) after the cash drawer, never infer a claim from a shipyard.
export function cueSequence(motion: string[]): ManilaCue[] {
  const cue = cueFor(motion);
  if (!cue) return [];
  const landing = landingAfterRoll(motion);
  const tracks: ManilaCue[] = [landing === 'dock' ? 'dock' : cue];
  if (landing === 'repair') tracks.push('repair');
  if (cue !== 'claim' && motion.includes('manila:insurance-pay'))
    tracks.unshift('claim');
  return tracks;
}

// One media slot, one playback grant per revision. Ignore an ended event or
// failed promise from a track that was superseded while it was loading.
export function playSequence(
  audio: HTMLAudioElement,
  tracks: ManilaCue[],
  current: () => boolean,
  start: (track: ManilaCue) => Promise<void>,
  blocked?: (value: boolean) => void,
) {
  const play = (index: number) => {
    const track = tracks[index];
    if (!track || !current()) return;
    audio.pause();
    const advance = () => {
      if (!current() || audio.onended !== advance) return;
      audio.onended = null;
      play(index + 1);
    };
    audio.onended = index + 1 < tracks.length ? advance : null;
    void start(track).then(
      () => {
        if (current()) blocked?.(false);
      },
      () => {
        if (current()) blocked?.(true);
        advance();
      },
    );
  };
  play(0);
}

export function landingAfterRoll(motion: string[]) {
  if (cueFor(motion) !== 'dice') return null;
  if (motion.some((m) => m.startsWith('manila:repair:'))) return 'repair';
  return motion.some((m) => m.startsWith('manila:arrive:')) ? 'dock' : null;
}
