import type { TableProps } from '@tablemax/web-host';
import type { Action, RaView } from '../rules';
import { tile, tileNames, type Tile, type Kind } from '../rules/data';

export type { Action, RaView, Tile };
export type Seat = RaView['players'][number];
export type Lot = RaView['lot'];
export type Bid = Extract<Action, { type: 'bid' }>;
export type Swap = Extract<Action, { type: 'spendGod' }>;
export type Loss = Extract<Action, { type: 'discard' }>;
export type Sale = NonNullable<RaView['lastAuction']>;
export type Score = NonNullable<Seat['private']>['scores'][number];
export type Cue = RaView['scenes'][number];

const eraNames = ['第一时代', '第二时代', '第三时代'] as const;
const eraNumerals = ['Ⅰ', 'Ⅱ', 'Ⅲ'] as const;
export function eraLabel(epoch: number, compact = false) {
  return (compact ? eraNumerals : eraNames)[epoch - 1] ?? String(epoch);
}

export function finalRanks(game: RaView) {
  if (game.phase !== 'ended') return [];
  const ranked = game.players
    .flatMap((p) =>
      p.private
        ? [
            {
              seat: p.seat,
              total: p.private.score,
              scores: p.private.scores,
              highest: Math.max(...p.disks, ...p.private.spentDisks),
            },
          ]
        : [],
    )
    .sort((a, b) => b.total - a.total || b.highest - a.highest);
  return ranked.map((result, index) => ({
    ...result,
    rank: index + 1,
    tied:
      ranked[index - 1]?.total === result.total ||
      ranked[index + 1]?.total === result.total,
  }));
}

export const glyph = (t: Tile) => tileNames[t.face] ?? t.face;
export const face = (id: string) => tile(id);
export const title = (id: string) => glyph(tile(id));
export const colors = [0xc14b2c, 0x047989, 0x77548b, 0x3d803c, 0x9b6219];
export const ink = (n: number) => '#' + n.toString(16).padStart(6, '0');
export const families: Record<Kind, string> = {
  god: '神明',
  gold: '黄金',
  pharaoh: '法老',
  nile: '尼罗河',
  flood: '洪水',
  civilization: '文明',
  monument: '纪念物',
  disaster: '灾难',
  ra: '拉',
};
export const kindOrder: Kind[] = [
  'god',
  'gold',
  'pharaoh',
  'nile',
  'flood',
  'civilization',
  'monument',
  'disaster',
  'ra',
];
export const badge = (kind: Kind) =>
  ({
    god: 0xf69e35,
    gold: 0xe2b547,
    pharaoh: 0x20865e,
    nile: 0x14849f,
    flood: 0x1388b6,
    civilization: 0x8d5067,
    monument: 0xa67544,
    disaster: 0xc43c24,
    ra: 0xda6e19,
  })[kind];
export function stacks(tiles: Tile[]) {
  const groups = new Map<string, Tile[]>();
  for (const t of tiles) {
    const arr = groups.get(t.face) ?? [];
    arr.push(t);
    groups.set(t.face, arr);
  }
  return [...groups.values()]
    .map((pieces) => ({ item: pieces[0]!, pieces }))
    .sort(
      (a, b) => kindOrder.indexOf(a.item.kind) - kindOrder.indexOf(b.item.kind),
    );
}
export const totalKind = (p: Seat, kind: Kind) =>
  p.held.filter((t) => t.kind === kind).length;
export const tileRule = (t: Tile) => {
  switch (t.kind) {
    case 'god':
      return '每枚可换一枚非神明拍品，未用的每枚得 2 分。';
    case 'gold':
      return '每枚得 3 分。';
    case 'pharaoh':
      return '持有最多得 5 分，最少扣 2 分。并列同奖同罚，全席相同得 0 分。';
    case 'nile':
      return '有洪水才计分，每枚尼罗河得 1 分。';
    case 'flood':
      return '每枚得 1 分，同时让所有尼罗河计分。';
    case 'civilization':
      return '没有文明扣 5 分。1 或 2 种得 0 分，3、4、5 种依次得 5、10、15 分。';
    case 'monument':
      return '第三时代按种类和同种枚数计分。';
    case 'disaster':
      return disasterText(t) + '。不足两枚时全弃，刚到手的也算。';
    case 'ra':
      return '推进一格并开拍。到达终点时直接结算。';
  }
};
export const fate = (t: Tile) =>
  t.kind === 'disaster'
    ? '立即处理'
    : ['pharaoh', 'nile', 'monument'].includes(t.kind)
      ? '跨时代保留'
      : '结算后弃置';
export const disasterText = (t: Tile) =>
  ({
    war: '弃两枚文明',
    earthquake: '弃两枚纪念物',
    drought: '弃两枚河流，洪水优先',
    funeral: '弃两枚法老',
  })[t.face] ?? '';
export function shortRule(t: Tile) {
  switch (t.kind) {
    case 'god':
      return '未用每枚 2 分';
    case 'gold':
      return '每枚 3 分';
    case 'pharaoh':
      return '比数量，跨时代保留';
    case 'nile':
      return '有洪水才计 1 分';
    case 'flood':
      return '洪水和河各 1 分';
    case 'monument':
      return '第三时代计分';
    case 'civilization':
      return '文明按种类计分';
    case 'disaster':
      return disasterText(t);
    case 'ra':
      return '推进拉轨';
  }
}
export const reason = (cause: Sale['cause']) =>
  ({ invokeFull: '满行喊拉', invokeOpen: '喊拉', drawRa: '抽到拉' })[cause];
export const allPass = (cause: Sale['cause']) =>
  ({
    invokeFull: '全过清空拍品',
    invokeOpen: '其他人都跳过，喊拉者必须出价',
    drawRa: '全过保留拍品',
  })[cause];
export const plus = (n: number) =>
  n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0';
export const paid = (last: Sale) =>
  last.bids.filter((b) => b.disk !== null).at(-1)?.disk ?? null;
export const decisionKey = (v: TableProps['view']) =>
  [
    v.instanceId,
    v.branch,
    v.self.role,
    v.self.seatId,
    v.decisionId,
    v.selectionToken,
  ].join('~');

export function pilgrimage({
  view,
  finished,
  avatarFor,
}: Pick<TableProps, 'view' | 'finished' | 'avatarFor'>) {
  const game = view.gameView as RaView;
  const viewer = view.self.role === 'player' ? view.self.seatId : null;
  const host = viewer === null;
  const me = game.players.find((p) => p.seat === viewer);
  const actor = game.players.find((p) => p.seat === game.actor);
  const turn = !!me && me === actor && !finished;
  const nextEpoch =
    game.phase === 'settlement' && !finished
      ? (view.lifecycleActions as Action[]).find((a) => a.type === 'nextEpoch')
      : undefined;
  const actions: Action[] = turn ? (view.actions as Action[]) : [];
  const simple = (type: Action['type']) => actions.find((a) => a.type === type);
  const bids = actions.filter((a): a is Bid => a.type === 'bid');
  const swaps = actions.filter((a): a is Swap => a.type === 'spendGod');
  const losses = actions.filter((a): a is Loss => a.type === 'discard');
  const auction = game.auction;
  const lead = auction?.bids.filter((b) => b.disk !== null).at(-1);
  const force =
    auction &&
    auction.cause === 'invokeOpen' &&
    auction.caller === game.actor &&
    !lead;
  const last = game.lastAuction;
  const order = (id?: string | null) =>
    game.players.findIndex((p) => p.seat === id);
  const num = (id?: string | null) => order(id) + 1;
  const who = (id?: string | null) =>
    view.seats.find((s) => s.id === id)?.name ?? (id ? num(id) + ' 号席' : '');
  const name = (id?: string | null) => (id && id === viewer ? '你' : who(id));
  const turnOf = (label: string, id: string | null | undefined) => ({
    label,
    id,
  });
  const tint = (id?: string | null) => colors[Math.max(0, order(id))]!;
  const get = (id?: string | null) => game.players.find((p) => p.seat === id);
  const score = (p?: Seat) =>
    p
      ? ((!host && p === me ? p.private?.score : undefined) ??
        game.publicScores?.find((s) => s.seat === p.seat)?.total)
      : undefined;
  const latest = (p: Seat) =>
    (game.phase === 'ended' || p === me
      ? p.private?.scores.at(-1)
      : undefined) ?? game.publicScores?.find((s) => s.seat === p.seat)?.latest;
  const history = (p: Seat): Score[] => {
    if (game.phase === 'ended' || p === me) return p.private?.scores ?? [];
    const newest = latest(p);
    return newest ? [newest] : [];
  };
  const settlement = game.scenes.find(
    (c): c is Extract<Cue, { kind: 'settlement' }> => c.kind === 'settlement',
  );
  const settled = (p: Seat) =>
    game.phase === 'ended'
      ? p.held
      : settlement?.holdings.find((h) => h.seat === p.seat)?.ids.map(tile);
  const spent = (p: Seat) =>
    Array.from({ length: p.spent }, (_, i) =>
      game.phase === 'ended' || p === me
        ? (p.private?.spentDisks[i] ?? null)
        : null,
    );
  const disks = (p: Seat) => [...p.disks, ...spent(p)];
  const announced = (p: Seat) => auction?.bids.find((b) => b.seat === p.seat);
  const nextAvailable = (from: string | null, omit?: string | null) => {
    const idx = order(from);
    for (let i = 1; i <= game.players.length; i++) {
      const p = game.players[(idx + i) % game.players.length]!;
      if (p.disks.length > (p.seat === omit ? 1 : 0)) return p.seat;
    }
    return null;
  };
  // A proposed bid can bypass several exhausted or outbid seats. Nothing from
  // the bag or the unprojected disaster queue is needed to name the next bidder.
  function sequence(draft?: number) {
    if (game.phase === 'ended') return '整局结算';
    if (game.phase === 'settlement') return '时代结算';
    if (finished)
      return game.epoch === 1
        ? turnOf('下一手 ', game.actor)
        : turnOf('新首席 ', game.actor);
    if (!auction) {
      if (game.phase === 'disaster') return turn ? '选两枚弃置' : '等待弃置';
      const nxt = nextAvailable(game.actor);
      return nxt === game.actor ? '可连续行动' : turnOf('下家 ', nxt);
    }
    const threshold = draft ?? lead?.disk ?? 0;
    const orderLeft = game.players.length - auction.bids.length - 1;
    const idx = order(game.actor);
    for (let i = 1; i <= orderLeft; i++) {
      const p = game.players[(idx + i) % game.players.length]!;
      if (p.disks.some((d) => d > threshold))
        return turnOf(draft ? '下位出价' : '下家', p.seat);
    }
    if (
      !draft &&
      !force &&
      !lead &&
      auction.cause === 'invokeOpen' &&
      game.actor !== auction.caller
    )
      return turnOf('下家 ', auction.caller);
    const projectedWinner = draft || force ? game.actor : lead?.seat;
    if (game.lot.some((t) => t?.kind === 'disaster')) return '成交先处理灾难';
    const nxt = nextAvailable(auction.caller, projectedWinner);
    if (!draft && !force) {
      // The last player's pass and bid can leave different players eligible.
      if (nxt !== nextAvailable(auction.caller, game.actor)) return '最后一位';
    }
    return nxt ? turnOf('拍后 ', nxt) : '拍后结算';
  }
  return {
    game,
    viewer,
    host,
    me,
    actor,
    turn,
    actions,
    nextEpoch,
    simple,
    bids,
    swaps,
    losses,
    auction,
    lead,
    force: !!force,
    last,
    order,
    num,
    who,
    name,
    portrait: (id: string) => {
      const s = view.seats.find((seat) => seat.id === id);
      return s && avatarFor?.(s.avatarId);
    },
    tint,
    get,
    score,
    latest,
    history,
    settlement,
    settled,
    spent,
    disks,
    announced,
    sequence,
    finished,
  };
}
export type Table = ReturnType<typeof pilgrimage>;

export function eligibleLoss(groups: Loss[], chosen: string[], extra?: string) {
  const wanted = extra ? [...chosen, extra] : chosen;
  return groups.find((a) => {
    const bag = a.tileIds.map((id) => tile(id).face);
    return wanted.every((f) => {
      const idx = bag.indexOf(f);
      if (idx < 0) return false;
      bag.splice(idx, 1);
      return true;
    });
  });
}
