import type { TableProps } from '@tablemax/web-host';
import {
  allPass,
  face,
  glyph,
  paid,
  title,
  type Table,
  type Tile,
} from './domain';

export type RecordLine = {
  label: string;
  seat: string | null;
  tiles: Tile[];
  gap?: true;
  bid?: number;
  trade?: { value: number | null; received: number | null };
};

type Stamp = Pick<
  TableProps['view'],
  'instanceId' | 'branch' | 'revision' | 'self'
>;

/** A resync is a transport event. Only consecutive authoritative states support inferences. */
export function recordChange(before: Stamp, after: Stamp) {
  if (
    before.instanceId !== after.instanceId ||
    before.branch !== after.branch ||
    before.self.role !== after.self.role ||
    before.self.seatId !== after.self.seatId ||
    after.revision < before.revision
  )
    return 'replace';
  if (before.revision === after.revision) return 'same';
  return after.revision === before.revision + 1 ? 'next' : 'gap';
}

export function recordGap(lines: RecordLine[]): RecordLine[] {
  if (!lines.length || lines[0]?.gap) return lines;
  const gap: RecordLine = {
    gap: true,
    seat: null,
    tiles: [],
    label: '同步期间的部分行动未记录',
  };
  return [gap, ...lines].slice(0, 120);
}

/** Each line comes from the visible before/after pair or one public cue.
 * Deliberately store no score, per-player down values, or future draw data. */
export function publicRecord(t: Table, old?: Table) {
  const g = t.game;
  const before = old?.game;
  const lines: RecordLine[] = [];
  const push = (label: string, seat: string | null, tiles: Tile[] = []) => {
    lines.push({ label, seat, tiles });
  };
  const lot = g.lot.find((item, i) => item && item.id !== before?.lot[i]?.id);
  if (before && lot && before.phase === 'turn')
    push('抽出' + glyph(lot), before.actor, [lot]);
  if (before?.phase === 'settlement' && g.epoch > before.epoch)
    push('第 ' + g.epoch + ' 时代开始', null);
  if (before?.phase === 'godChain' && g.scenes.length === 0)
    push('结束神明行动', before.actor);
  const ra = g.scenes.find((a) => a.kind === 'ra');
  const open = g.scenes.find((a) => a.kind === 'auction');
  const sale = g.lastAuction;
  if (ra?.kind === 'ra') push('抽到太阳神', ra.seat);
  else if (open?.kind === 'auction') push('喊拉', open.seat);
  const close =
    !!sale &&
    !g.auction &&
    (before?.auction || open || g.scenes.some((a) => a.kind === 'won'));
  const bidding = g.auction ?? (close ? sale : null);
  if (bidding) {
    const previous = before?.auction?.bids.length ?? 0;
    for (const b of bidding.bids.slice(previous))
      lines.push(
        b.disk === null
          ? { label: '跳过', seat: b.seat, tiles: [] }
          : { label: '出价', bid: b.disk, seat: b.seat, tiles: [] },
      );
  }
  if (close && sale && !sale.winner) push(allPass(sale.cause), null);
  for (const cue of g.scenes) {
    switch (cue.kind) {
      case 'won': {
        const amount = sale ? paid(sale) : g.center;
        const items = cue.tiles.map(({ id }) => face(id));
        lines.push({
          label: '成交换盘',
          trade: { value: amount, received: cue.disk },
          seat: cue.seat,
          tiles: items,
        });
        break;
      }
      case 'god':
        push('用神明换得' + title(cue.id), cue.seat, [face(cue.id)]);
        break;
      case 'disaster':
        push(
          '遇到' +
            title(cue.id) +
            '，' +
            (cue.discarded.length
              ? '弃置 ' + cue.discarded.length + ' 枚'
              : '无石板可弃'),
          cue.seat,
          cue.discarded.map(face),
        );
        break;
      case 'settlement':
        push('第 ' + cue.epoch + ' 时代结算', null);
        break;
    }
  }
  return lines.reverse();
}
