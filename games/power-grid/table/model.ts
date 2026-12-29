import type { TableProps } from '@tablemax/web-host';
import { getPlant, RESOURCES, RESOURCE_LABELS } from '../data/catalog';
import { price, TOTAL_RESOURCES } from '../data/economy';
import { getCity, EDGES } from '../data/germany';
import { fuelUse } from '../rules/production';
import type {
  Action,
  Phase,
  PowerGridLog,
  PowerGridView,
  Resource,
  Stock,
} from '../types';

export const seatColors = [
  '#cb4534',
  '#1472ac',
  '#13805c',
  '#8b53ae',
  '#bb5b09',
  '#ad3469',
];
export const phaseInfo: Record<Phase, [number, string]> = {
  regions: [0, '选择区域'],
  offer: [2, '发起竞拍'],
  auction: [2, '竞拍电厂'],
  replace: [2, '新旧交接'],
  resources: [3, '采购燃料'],
  building: [4, '建设城市'],
  powering: [5, '运行供电'],
  ended: [0, '最终结算'],
};
export const resources = RESOURCES;
export const fuelName = RESOURCE_LABELS;
export type Page =
  'atlas' | 'plants' | 'fuel' | 'business' | 'income' | 'history' | 'depot';
export type Seat = TableProps['view']['seats'][number] & {
  no: number;
  color: string;
  avatar: string;
};
export type Intent<K extends Action['type']> = Extract<Action, { type: K }>;
export type Table = ReturnType<typeof projectTable>;
export function projectTable({ view, avatarFor, finished }: TableProps) {
  const grid = view.gameView as PowerGridView;
  const me =
    view.self.role === 'player' && grid.self?.seatId === view.self.seatId
      ? grid.self
      : null;
  const host = view.self.role === 'host';
  const owner = me?.seatId === grid.actor && !!view.decisionId && !finished;
  const legal = owner ? (view.actions as Action[]) : [];
  function choices<K extends Action['type']>(kind: K) {
    return legal.filter((a): a is Intent<K> => a.type === kind);
  }
  const seats = grid.seatOrder.map((id, i) => {
    const seat = view.seats.find((s) => s.id === id)!;
    return {
      ...seat,
      no: i + 1,
      color: seatColors[i]!,
      avatar: avatarFor?.(seat.avatarId) ?? '',
    };
  });
  const seat = (id: string) => seats.find((s) => s.id === id)!;
  return {
    grid,
    me,
    owner,
    legal,
    choices,
    host,
    seats,
    seat,
    actor: grid.actor ? seat(grid.actor) : null,
    order: grid.playerOrder.map(seat),
    decision: [
      view.branch,
      view.instanceId,
      view.decisionId,
      grid.actor,
      grid.round,
      grid.phase,
    ].join('/'),
  };
}

export const stockText = (s: Stock) =>
  RESOURCES.filter((r) => s[r])
    .map((r) => RESOURCE_LABELS[r] + '×' + s[r])
    .join('　');
export const recipe = (id: number, coal: number) =>
  stockText(fuelUse(id, coal)) || '免燃料';
export const city = (id: string) => getCity(id).name;
export function routeLegs(path: string[]) {
  return path.slice(1).map((to, i) => {
    const from = path[i]!;
    const edge = EDGES.find(
      (e) =>
        (e.from === from && e.to === to) || (e.to === from && e.from === to),
    )!;
    return { from, to, cost: edge.cost };
  });
}
export function ladder(resource: Resource, remaining: number) {
  const rungs: { cost: number; space: number; filled: number }[] = [];
  for (let n = TOTAL_RESOURCES[resource]; n > 0; n--) {
    const cost = price(resource, n)!;
    if (rungs.at(-1)?.cost !== cost) rungs.push({ cost, space: 0, filled: 0 });
    rungs.at(-1)!.space++;
    if (n <= remaining) rungs.at(-1)!.filled++;
  }
  return rungs;
}
export function quantityCost(
  resource: Resource,
  count: number,
  quantity: number,
) {
  return Array.from({ length: quantity }, (_, n) =>
    price(resource, count - n)!,
  );
}
export function quoteBreakdown(prices: number[]) {
  const grouped = new Map<number, number>();
  for (const p of prices) grouped.set(p, (grouped.get(p) ?? 0) + 1);
  return [...grouped]
    .map(([p, n]) => (n === 1 ? String(p) : p + '×' + n))
    .join(' + ');
}
export function eventText(log: PowerGridLog) {
  if (log.verb === 'buy-resource')
    return log.text.replace('购入', log.plantId + ' 号厂购入');
  if (log.verb === 'run')
    return (
      log.plantId + ' 号厂发电，可供 ' + getPlant(log.plantId!).output + ' 城。'
    );
  return log.text;
}
type Snapshot = {
  branch: number;
  revision: number;
  instanceId: string;
  resync: number;
  latest: string | null;
};
export function snapshot(table: TableProps, grid: PowerGridView): Snapshot {
  const { branch, revision, instanceId } = table.view;
  return {
    branch,
    revision,
    instanceId,
    resync: table.resync ?? 0,
    latest: grid.latest?.id ?? null,
  };
}
// Never replay a disconnected or divergent journal. A single commit can contain
// several records, for example a pass, a plant sale and a market update.
export function newResult(
  last: Snapshot,
  now: Snapshot,
  journal: PowerGridLog[],
) {
  if (
    last.instanceId !== now.instanceId ||
    last.branch !== now.branch ||
    last.resync !== now.resync ||
    last.revision + 1 !== now.revision ||
    last.latest === now.latest
  )
    return null;
  const start = last.latest
    ? journal.findIndex((x) => x.id === last.latest) + 1
    : 0;
  if (last.latest && !start) return null;
  const changes = journal.slice(start);
  if (!changes.length || (!last.latest && changes[0]!.id !== 'pg-1'))
    return null;
  return (
    changes.find((c) => c.verb === 'end') ??
    changes.find((c) => c.verb === 'purchase-plant') ??
    changes.find((c) => c.actor !== null) ??
    changes.at(-1)!
  );
}

// Capture only public deltas plus the current viewer's own quote. Other
// players may see the new city but their paths are not the builder's.
export function beforeCommit(grid: PowerGridView) {
  const actor = grid.actor;
  const player = actor ? grid.players[actor] : null;
  return {
    actor,
    powered: player?.powered ?? 0,
    cities: player?.cities ?? [],
    stock: grid.resources,
    quotes:
      grid.phase === 'building' && (!grid.self || grid.self.seatId === actor)
        ? grid.buildOptions
        : [],
  };
}
export type Receipt = PowerGridLog & {
  line: string[];
  units: number;
  live: boolean;
  previousPower: number;
};
export function delivery(
  event: PowerGridLog,
  previous: ReturnType<typeof beforeCommit>,
  grid: PowerGridView,
  live: boolean,
): Receipt {
  const quote =
    event.verb === 'build' &&
    event.actor &&
    previous.actor === event.actor &&
    event.cityId &&
    grid.players[event.actor]?.cities.includes(event.cityId)
      ? previous.quotes.find(
          (q) => q.cityId === event.cityId && q.cost === event.amount,
        )
      : undefined;
  const path = quote?.path ?? [];
  const valid =
    path.length > 1 &&
    path.at(-1) === event.cityId &&
    previous.cities.includes(path[0]!) &&
    path
      .slice(1)
      .every((id, i) =>
        EDGES.some(
          (e) =>
            (e.from === path[i] && e.to === id) ||
            (e.from === id && e.to === path[i]),
        ),
      );
  const units =
    event.verb === 'buy-resource' && event.resource
      ? previous.stock[event.resource] - grid.resources[event.resource]
      : 0;
  return {
    ...event,
    live,
    line: valid ? [...path] : [],
    units: Math.max(0, units),
    previousPower: previous.actor === event.actor ? previous.powered : 0,
  };
}
