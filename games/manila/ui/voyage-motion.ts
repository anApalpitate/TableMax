import type { BoatView, ManilaView } from '../rules/view';
import type { Feedback } from './presentation';

export type SailingBoard = Pick<ManilaView, 'voyage' | 'dice' | 'boats'>;
export type Passage = {
  cargo: BoatView['cargo'];
  from: number;
  to: number;
  port: boolean;
};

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
