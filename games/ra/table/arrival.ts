import { face, glyph, disasterText, type RaView, type Table } from './domain';
import type { Layout } from './design';
import { arrange, panel } from './design';
import type { Point } from './atelier/space';

// Only the saved public outcome can name a disaster or exchanged tile.
// A disaster drawn onto the boat has no owner and costs nobody anything yet.
export function omenFor(g: RaView, previous: RaView) {
  const swap = g.scenes.find((c) => c.kind === 'god');
  const losses = g.scenes.filter((c) => c.kind === 'disaster');
  const count = losses.reduce((n, c) => n + c.discarded.length, 0);
  if (swap) {
    const target = face(swap.id);
    return {
      kind: 'god',
      face: target.face,
      title: '神迹交换',
      caption:
        '神明换得' +
        glyph(target) +
        (losses.length
          ? ' · 弃置 ' + count + ' 枚'
          : g.pending
            ? ' · 待处理'
            : ''),
    };
  }
  if (losses.length) {
    const piece = face(losses[0]!.id);
    return {
      kind: 'disaster',
      face: piece.face,
      title: losses.length > 1 ? '灾难接连降临' : glyph(piece),
      caption: count ? '弃置 ' + count + ' 枚石板' : '没有可弃石板',
    };
  }
  if (g.pending && previous.pending?.tile.id !== g.pending.tile.id) {
    const piece = g.pending.tile;
    return {
      kind: 'disaster',
      face: piece.face,
      title: glyph(piece),
      caption: disasterText(piece),
    };
  }
  if (g.scenes.some((c) => c.kind === 'ra'))
    return {
      kind: 'ra',
      face: 'ra',
      title: '拉神降临',
      caption:
        g.raDrawn === g.limit
          ? '拉轨已满 · 时代结算'
          : '拉轨 ' + g.raDrawn + ' / ' + g.limit + ' · 开始竞拍',
    };
  const drawn = g.lot.find(
    (item, i) => item?.kind === 'disaster' && previous.lot[i] === null,
  );
  if (drawn)
    return {
      kind: 'disaster',
      face: drawn.face,
      title: glyph(drawn),
      caption: '进入拍卖行 · 得主处理',
    };
}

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
  const omen = previous ? omenFor(t.game, previous.game) : undefined;
  const kind = epoch
    ? 'epoch'
    : gone.length
      ? 'loss'
      : sun
        ? 'sun'
        : won || swap
          ? 'collect'
          : omen?.kind;
  return {
    omen,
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
