import { awaitingBid } from '../shared/auction';
import type { TableProps } from '@tablemax/web-host';
import { insuranceOffer } from '../ui/presentation';
import type {
  Action,
  BoatView,
  CargoId,
  ManilaView,
  SpaceView,
  VoyageResult,
} from '../rules/view';

export type { Action, BoatView, CargoId, ManilaView, SpaceView, VoyageResult };
type RoomView = TableProps['view'];
export type PilotView = ManilaView & {
  pilot?: {
    mode: 'play' | 'choice';
    finished: boolean;
    lastVoyage: VoyageResult | null;
  };
};
export const names: Record<CargoId, string> = {
  nutmeg: '肉豆蔻',
  silk: '丝绸',
  ginseng: '人参',
  jade: '翡翠',
};
export const palette: Record<CargoId, string> = {
  nutmeg: '#a64015',
  silk: '#ac2349',
  ginseng: '#8d4820',
  jade: '#087750',
};
export const seatColors = [
  '#b83334',
  '#007868',
  '#285ba4',
  '#844398',
  '#ac5109',
] as const;
export const berths = ['A', 'B', 'C'];
export const grades = [0, 5, 10, 15, 20, 30];
export const jobNames: Record<string, string> = {
  'pirate-0': '海盗船长',
  'pirate-1': '第二海盗',
  'pilot-small': '小领航',
  'pilot-large': '大领航',
  insurance: '保险行',
};
export const reasons = {
  auction: '港务长竞价',
  share: '购买股份',
  place: '派遣同伙',
  insurance: '修船理赔',
};
export function cargo(g: ManilaView, id: CargoId) {
  return g.cargos.find((c) => c.id === id)!;
}
// Physical opening on a public boat. Only the actor's legal actions authorise a move.
export function boardingSlot(g: ManilaView, b: BoatView) {
  return g.phase === 'board' &&
    b.destination === 'sea' &&
    b.position === 13 &&
    b.crew.length < cargo(g, b.cargo).costs.length
    ? b.crew.length
    : -1;
}
export function occupier(g: ManilaView, id: string) {
  return g.spaces.find((s) => s.id === id)?.occupant ?? null;
}
export function nextRepair(g: ManilaView) {
  const index = g.boats.filter((b) => b.destination === 'shipyard').length;
  const yard = g.spaces.find((s) => s.id === 'shipyard-' + index)!;
  const insurer = occupier(g, 'insurance');
  if (insurer && insurer === yard.occupant) return '自有坞免赔';
  if (!insurer && !yard.occupant) return '空岗，无赔付';
  return (insurer ? '保险行赔 ₱' : '银行付 ₱') + yard.payout;
}
export function postName(s: SpaceView): string {
  if (s.cargo) return names[s.cargo] + '船';
  if (s.kind === 'port' || s.kind === 'shipyard')
    return (s.kind === 'port' ? '港口' : '修船坞') + berths[s.index];
  return jobNames[s.id]!;
}
export function destination(b: BoatView) {
  return b.destination === 'sea'
    ? b.position + ' 格'
    : (b.destination === 'port' ? '港口' : '修船坞') +
        berths[b.destinationIndex!];
}
export function voyageReceipt(previous: ManilaView, next: ManilaView) {
  const roll = next.dice.at(-1);
  return {
    roll:
      previous.voyage === next.voyage &&
      next.movement === previous.movement + 1 &&
      roll?.movement === next.movement
        ? roll
        : undefined,
    origins: previous.boats,
    boats: shipOutcomes(previous, next),
  };
}
// Discriminate capture at sea from the captain's later choice of berth.
export function shipOutcomes(previous: ManilaView, next: ManilaView) {
  if (previous.voyage !== next.voyage) return [];
  return next.boats.filter((boat) => {
    const old = previous.boats.find((b) => b.cargo === boat.cargo);
    return (
      old?.destination === 'sea' &&
      (boat.destination !== 'sea' || (boat.plundered && !old.plundered))
    );
  });
}
export function actualCost(g: ManilaView, s: SpaceView) {
  return Math.min(
    s.cost,
    g.self ? g.self.cash + g.self.availableCredit : s.cost,
  );
}
export function payoutHint(g: ManilaView, b: BoatView) {
  const n = b.crew.length + 1;
  return '按当前人数，进港每人分 ₱' + cargo(g, b.cargo).payout / n;
}
export function risk(g: ManilaView, space: SpaceView) {
  const boat = g.boats.find((b) => b.cargo === space.cargo);
  switch (space.kind) {
    case 'cargo':
      return boat ? payoutHint(g, boat) : '进港均分';
    case 'insurance':
      return insuranceOffer(g, space);
    case 'port':
    case 'shipyard':
      return (
        '第 ' +
        (space.index + 1) +
        ' 船' +
        (space.kind === 'port' ? '入港' : '送修') +
        ' 收 ₱' +
        space.payout
      );
    case 'pilot':
      return '末掷前可调 ' + (space.index + 1) + ' 格';
    case 'pirate':
      return g.movement < 2
        ? '二掷停在 13 可登船，末掷可掠夺'
        : '末掷停在 13 可掠夺';
  }
}
export const signed = (n: number) => (n > 0 ? '+' + n : String(n));
export const sum = (record: Record<string, number>) =>
  Object.values(record).reduce((n, x) => n + x, 0);

type Setup = Extract<Action, { type: 'setup' }>;
type Pilot = Extract<Action, { type: 'pilot' }>;
export type Draft = {
  selected: string;
  bid: string;
  setup: Setup;
  moves: Pilot['moves'];
  title: string;
};
export function initialDraft(g: ManilaView): Draft {
  return {
    selected: '',
    bid: String(g.auction.bid + 1),
    setup: {
      type: 'setup',
      cargos: ['silk', 'ginseng', 'jade'],
      positions: [3, 3, 3],
    },
    moves: [],
    title: '',
  };
}
export function spare(g: ManilaView, setup: Setup) {
  return g.cargos.find((c) => !setup.cargos.includes(c.id))!.id;
}
export function replaceCargo(g: ManilaView, setup: Setup, id: CargoId): Setup {
  return {
    ...setup,
    cargos: setup.cargos.map((c) => (c === id ? spare(g, setup) : c)),
  };
}
export function atPosition(setup: Setup, i: number, value: number): Setup {
  return {
    ...setup,
    positions: setup.positions.map((n, index) => (index === i ? value : n)),
  };
}
export function sameSetup(a: Setup, b: Setup) {
  return a.cargos.every(
    (id, i) => b.cargos[i] === id && b.positions[i] === a.positions[i],
  );
}
export function adjust(
  actions: Action[],
  moves: Pilot['moves'],
  cargo: CargoId,
  step: number,
) {
  const delta = (moves.find((m) => m.cargo === cargo)?.delta ?? 0) + step;
  const candidates = moves.filter((m) => m.cargo !== cargo);
  if (delta) candidates.push({ cargo, delta });
  return actions.find(
    (a): a is Pilot =>
      a.type === 'pilot' &&
      a.moves.length === candidates.length &&
      candidates.every((c) =>
        a.moves.some((m) => m.cargo === c.cargo && m.delta === c.delta),
      ),
  );
}
export function steer(
  actions: Action[],
  moves: Pilot['moves'],
  id: CargoId,
  signedSteps: number,
) {
  const rest = moves.filter((m) => m.cargo !== id);
  for (let n = Math.min(Math.abs(signedSteps), 2); n > 0; n--) {
    const desired = [...rest, { cargo: id, delta: n * Math.sign(signedSteps) }];
    const command = actions.find(
      (a): a is Pilot =>
        a.type === 'pilot' &&
        a.moves.length === desired.length &&
        desired.every((c) =>
          a.moves.some((m) => m.cargo === c.cargo && m.delta === c.delta),
        ),
    );
    if (command) return command;
  }
}
export function pilotLabel(g: ManilaView, moves: Pilot['moves']) {
  return moves
    .map((m) => {
      const end = g.boats.find((b) => b.cargo === m.cargo)!.position + m.delta;
      return names[m.cargo] + (end > 13 ? '入港' : '至 ' + end);
    })
    .join('，');
}
export type Passage = ReturnType<typeof passage>;
export function passage(
  view: RoomView,
  finished: boolean,
  avatarFor?: (id: string) => string,
) {
  const g = view.gameView as PilotView;
  const host = view.self.role !== 'player';
  const claimant = host
    ? null
    : g.self?.seatId === view.self.seatId
      ? g.self
      : null;
  const me = claimant?.seatId ?? null;
  // A paused rollback still identifies the next seat, but grants no
  // decisions. Keep the public position readable until actions return.
  const paused = view.paused || Boolean(view.botError);
  const actions =
    me &&
    (g.phase === 'auction' ? awaitingBid(g.auction, me) : me === g.turnSeat) &&
    !finished &&
    !paused
      ? (view.actions as Action[])
      : [];
  const acting = actions.length > 0;
  const crew = g.seatOrder.map((id) => view.seats.find((s) => s.id === id)!);
  const label = (id: string | null | undefined) =>
    id
      ? (crew.find((s) => s?.id === id)?.name ??
        '第 ' + (g.seatOrder.indexOf(id) + 1) + ' 座')
      : '';
  const index = (id?: string | null) => (id ? g.seatOrder.indexOf(id) : -1);
  const bids = actions.filter(
    (a): a is Extract<Action, { type: 'bid' }> => a.type === 'bid',
  );
  const area = actions.filter(
    (a): a is Extract<Action, { type: 'place' }> => a.type === 'place',
  );
  const spaces = area.map((a) => g.spaces.find((s) => s.id === a.space)!);
  const records = g.result ?? g.pilot?.lastVoyage ?? null;
  const heading = finished && g.phase === 'auction';
  const result = g.phase === 'round-result' || g.phase === 'ended';
  const next =
    !paused && g.phase === 'round-result'
      ? ((view.capabilities.control && view.self.role !== 'public'
          ? view.lifecycleActions.find(isNextVoyage)
          : undefined) ?? actions.find(isNextVoyage))
      : undefined;
  const captain = occupier(g, 'pirate-0');
  const raid = actions.find(
    (a): a is Extract<Action, { type: 'plunder' }> => a.type === 'plunder',
  );
  const phaseName: Record<ManilaView['phase'], string> = {
    auction: heading ? '下航次预览' : '竞拍港务长',
    share: '港务长购股',
    setup: '装货与起点',
    place: '派遣同伙',
    board: '第 13 格',
    'pilot-small': '小领航',
    'pilot-large': '大领航',
    plunder: '海盗分赃',
    financing: g.payment ? reasons[g.payment.reason] : '待付',
    'round-result': '航次结算',
    ended: '最终结算',
  };
  const session = [
    view.instanceId,
    view.branch,
    view.self.role,
    view.self.seatId,
  ].join('/');
  // A new price can invalidate an amount without erasing what was typed.
  const scope =
    g.phase === 'auction'
      ? `${session}/auction/${g.voyage}`
      : [session, view.decisionId ?? view.revision, g.phase, g.turnSeat].join(
          '/',
        );
  const version = [session, view.revision, view.decisionId].join(':');
  const page =
    g.phase === 'auction' && !heading
      ? 'auction'
      : result
        ? 'result'
        : g.phase === 'board'
          ? 'board'
          : g.phase === 'setup'
            ? acting
              ? 'setup'
              : 'wharf'
            : g.phase === 'place'
              ? 'coast'
              : g.phase.startsWith('pilot-')
                ? 'pilot'
                : g.phase === 'plunder'
                  ? 'raid'
                  : g.phase === 'financing'
                    ? 'bank'
                    : 'market';
  return {
    g,
    host,
    me,
    self: claimant,
    acting,
    actions,
    crew,
    label,
    index,
    bids,
    spaces,
    records,
    next,
    ended: g.phase === 'ended',
    avatar: (id: string) => {
      const seat = crew.find((candidate) => candidate?.id === id);
      return seat?.avatarId ? avatarFor?.(seat.avatarId) : undefined;
    },
    heading,
    result,
    captain,
    raid,
    name: phaseName[g.phase],
    session,
    scope,
    version,
    page,
    view,
  };
}
function isNextVoyage(
  action: unknown,
): action is Extract<Action, { type: 'next-voyage' }> {
  return (
    !!action &&
    typeof action === 'object' &&
    'type' in action &&
    action.type === 'next-voyage'
  );
}
export function legal(p: Passage, key: string): Action | undefined {
  return p.actions.find((a) => {
    switch (a.type) {
      case 'place': {
        const s = p.spaces.find((s) => s.id === a.space);
        return (s?.cargo ?? a.space) === key;
      }
      case 'board':
        return (a.cargo ?? 'stay') === key;
      case 'buy-share':
        return a.cargo === key;
      case 'plunder':
        return a.destination === key;
      case 'mortgage':
      case 'repay':
        return a.shareId === key;
      case 'pass':
      case 'skip-share':
        return a.type === key;
      default:
        return false;
    }
  });
}
export function stageModel(p: Passage, d: Draft, show: boolean) {
  const { g, host, me, actions, index, page, view } = p;
  const posts = Object.fromEntries(
    g.spaces
      .filter((s) => s.kind !== 'cargo')
      .map((s) => [s.id, index(s.occupant)]),
  );
  const bid = g.auction.bid;
  const live: string[] = [];
  for (const a of actions) {
    if (a.type === 'place')
      live.push(g.spaces.find((s) => s.id === a.space)?.cargo ?? a.space);
    if (a.type === 'board') live.push(a.cargo ?? 'stay');
    if (a.type === 'plunder') live.push(a.destination);
    if (a.type === 'buy-share') live.push(a.cargo);
  }
  const boats =
    page === 'setup'
      ? d.setup.cargos.map((id, i) => ({
          id,
          pos: d.setup.positions[i]!,
          end: 'sea',
          die: 0,
          crew: [],
          target: id,
        }))
      : g.boats.map((b) => ({
          id: b.cargo,
          pos: b.position,
          end: b.destination,
          // Godot keeps this face until the next decision. Rolls belong to the
          // saved receipt, never to the next placement or pilot control.
          die: 0,
          crew: b.crew.map(index),
          boardingSlot: boardingSlot(g, b),
          target: b.cargo,
        }));
  if (page === 'setup') live.push(...d.setup.cargos);
  const layout = [
    p.version,
    page,
    page === 'setup' ? JSON.stringify(d.setup) : '',
    live.join('-'),
  ].join('|');
  return {
    key: layout,
    session: p.session,
    step: view.revision,
    show,
    host,
    page,
    local: index(me),
    active: index(g.phase === 'auction' ? g.auction.highBidder : g.turnSeat),
    count: g.seatOrder.length,
    lead: index(g.auction.highBidder),
    bid,
    roll: g.movement,
    posts,
    boats,
    cargos: g.cargos.map((c) => c.id),
    spare: page === 'setup' ? spare(g, d.setup) : '',
    assignments: Object.fromEntries(
      g.spaces.filter((s) => s.occupant).map((s) => [s.id, index(s.occupant)]),
    ),
    forecast:
      page === 'pilot'
        ? Object.fromEntries(d.moves.map((m) => [m.cargo, m.delta]))
        : {},
    allowed:
      page === 'pilot' && p.acting
        ? Object.fromEntries(
            g.boats.map((b) => [
              b.cargo,
              [-2, -1, 1, 2].filter(
                (k) =>
                  !!steer(actions, d.moves, b.cargo, k)?.moves.some(
                    (m) => m.cargo === b.cargo && m.delta === k,
                  ),
              ),
            ]),
          )
        : {},
    charges: g.payment?.reason ?? '',
    pending: g.boats
      .filter((b) => b.plundered && b.destination === 'sea')
      .map((b) => b.cargo),
    cash: g.seatOrder.map((id) => g.players[id]!.cash),
    certificateCount: g.payment ? g.players[g.payment.seatId]!.shareCount : 0,
    paidCount: g.payment ? g.players[g.payment.seatId]!.mortgageCount : 0,
    live,
    selected: d.selected,
  };
}
export type StageModel = ReturnType<typeof stageModel>;
