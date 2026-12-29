import type { Table } from './domain';
import type { Layout } from './design';
import { arrange, panel } from './design';
import type { Point } from './atelier/space';

// All seats use the same public cues. Neither the bag nor a private score
// nor a face-down disk is needed to decide which pieces leave the boat.
export function passage(t: Table, l: Layout, previous?: Table) {
  const cues = t.game.scenes;
  const won = cues.find((c) => c.kind === 'won');
  const swap = cues.find((c) => c.kind === 'god');
  const flood = cues.filter((c) => c.kind === 'disaster');
  const gone = flood.flatMap((c) => c.discarded);
  const epoch = cues.find((c) => c.kind === 'settlement');
  const sun = cues.some((c) => c.kind === 'ra');
  const seat = won?.seat ?? swap?.seat ?? flood[0]?.seat;
  const owner = l.seats.find((s) => s.owner.seat === seat);
  const own = !!seat && seat === t.viewer;
  const receipt = panel(l, -1);
  const head: Point = owner
    ? [owner.center.x, owner.center.y - 0.28 * owner.center.w]
    : [receipt.x, receipt.y - receipt.h * 0.48];
  const oldDisk = owner?.disks.at(-1) ?? (own ? l.coins.at(-1) : undefined);
  const podium: Point = owner
    ? [owner.center.x, owner.center.y]
    : [receipt.x, receipt.y];
  // Compute the old tray once for this save. Remote compact seats have
  // only the public receipt. No other rack is substituted for their disk.
  const exchange = !!won && !!previous && !epoch && l.mode !== 'loss';
  let start;
  if (exchange && (owner || own)) {
    const origin = arrange(previous, l.w, l.h, null);
    const from =
      origin.seats.find((s) => s.owner.seat === won.seat)?.disks ??
      (own ? origin.coins : []);
    const index = previous.get(won.seat)?.disks.indexOf(t.game.center) ?? -1;
    start = from[index];
  }
  const kind = epoch
    ? 'epoch'
    : gone.length
      ? 'loss'
      : sun
        ? 'sun'
        : won || swap
          ? 'collect'
          : undefined;
  return {
    won,
    swap,
    exchange,
    start,
    gone,
    epoch,
    sun,
    seat,
    owner,
    own,
    head,
    oldDisk,
    podium,
    kind,
  };
}
