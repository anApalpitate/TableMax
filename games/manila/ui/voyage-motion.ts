import type { BoatView, ManilaView } from '../rules/view';
import type { Feedback } from './presentation';

export type SailingBoard = Pick<ManilaView, 'voyage' | 'dice' | 'boats'>;
export type Passage = {
  cargo: BoatView['cargo'];
  from: number;
  to: number;
  port: boolean;
};

/** The hull animation and the first contact in the soundtrack share this clock. */
export function passageTiming(leg: Passage, index: number) {
  const delay = 90 + index * 52;
  const duration = Math.min(955, 610 + Math.abs(leg.to - leg.from) * 54);
  return { delay, duration };
}

export function landingRate(
  legs: Passage[],
  motion: string[],
  cue: 'dock' | 'yard-result',
) {
  const kind = cue === 'dock' ? 'arrive' : 'repair';
  const index = legs.findIndex((leg) =>
    motion.includes('manila:' + kind + ':' + leg.cargo),
  );
  if (index < 0) return 1;
  const { delay, duration } = passageTiming(legs[index]!, index);
  // Contact in the approved mixes occurs at 862 and 916 ms respectively.
  return (cue === 'dock' ? 862 : 916) / (delay + duration);
}

// A landing is a change in the saved destination. Cell 13 on its own is
// also a real position at sea. Neither the die nor the client chooses a dock.
export function passages(
  previous: SailingBoard,
  next: SailingBoard,
): Passage[] {
  if (
    previous.voyage !== next.voyage ||
    next.dice.length !== previous.dice.length + 1
  )
    return [];
  const legs: Passage[] = [];
  for (const boat of next.boats) {
    const from = previous.boats.find((b) => b.cargo === boat.cargo);
    if (!from || from.destination !== 'sea') continue;
    const to = Math.min(13, boat.position);
    if (to <= from.position && boat.destination === 'sea') continue;
    legs.push({
      cargo: boat.cargo,
      from: from.position,
      to,
      port: boat.destination === 'port',
    });
  }
  return legs;
}

type Visit = {
  instanceId: string;
  branch: number;
  revision: number;
  game: SailingBoard;
};
type Stamp = Pick<Feedback, 'branch' | 'revision' | 'instanceId'>;
function sameTurn(a: Stamp, b: Stamp) {
  return (
    a.instanceId === b.instanceId &&
    a.branch === b.branch &&
    a.revision === b.revision
  );
}

/** The view and corresponding saved feedback may arrive in separate renders.
 * Only a continuous live pair is eligible. Initial mount and discontinuities
 * merely establish a baseline. No button, draft or local timer advances it. */
export class VoyageMotion {
  private last: Visit | null = null;
  private pending: { stamp: Stamp; legs: Passage[] } | null = null;
  update(
    current: Visit | null,
    confirmed: Stamp | null,
    sail: boolean,
  ): Passage[] {
    if (!current) {
      this.last = null;
      this.pending = null;
      return [];
    }
    const before = this.last;
    if (!before || !sameTurn(before, current)) {
      const continuous =
        before &&
        before.instanceId === current.instanceId &&
        before.branch === current.branch &&
        before.revision + 1 === current.revision;
      this.pending = continuous
        ? { stamp: current, legs: passages(before.game, current.game) }
        : null;
      this.last = current;
    }
    if (
      !this.pending ||
      !confirmed ||
      !sameTurn(this.pending.stamp, confirmed) ||
      !sail
    )
      return [];
    const { legs } = this.pending;
    this.pending = null;
    return legs;
  }
}
