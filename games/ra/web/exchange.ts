import type { Scene, State } from '../rules/state';

export function winningBid(record: NonNullable<State['lastAuction']>) {
  return record.bids.find((bid) => bid.seat === record.winner)?.disk;
}

/** Both faces must come from this public exchange, never a seat's spent disks. */
export function exchangeFor(scene: Scene, record: State['lastAuction']) {
  if (
    scene.kind !== 'won' ||
    !record ||
    record.winner !== scene.seat ||
    record.received !== scene.disk
  )
    return;
  const paid = winningBid(record);
  if (paid != null) return { paid, received: scene.disk };
}
