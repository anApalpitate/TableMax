import type {
  BotStrategy,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { rules as gridRules } from '../../../games/power-grid/rules';
import { bot as gridBot } from '../../../games/power-grid/bot';
import { getPlant, RESOURCES } from '../../../games/power-grid/data/catalog';
import { resourcePurchaseCost } from '../../../games/power-grid/rules/resource-purchase';
import type {
  Action as GridAction,
  PowerGridView,
} from '../../../games/power-grid/types';
import { bot as rackBot, rules as rackRules } from '../../../games/rummikub';
import { planTurn } from '../../../games/rummikub/bot/planner';
import { inspectTurn } from '../../../games/rummikub/shared/turn';
import type {
  Action as RackAction,
  PlayAction,
  RummikubView,
} from '../../../games/rummikub/types';

type Input = Parameters<BotStrategy['decide']>[0];
const hot = (keys: readonly string[], key: unknown) =>
  keys.map((x) => Number(x === key));
const scale = (value: number, max: number) => Math.min(value / max, 1);
const individual = { role: 'individual', faction: 'individual' };
export const gridTypes = [
  'offer',
  'bid',
  'pass',
  'discard-plant',
  'buy-resource',
  'build',
  'run',
  'finish',
];
export function gridChoices(input: Input, teacher: JsonValue) {
  const expected = teacher as GridAction;
  if (!gridTypes.includes(expected.type)) return [teacher];
  return input.actions.filter((raw) => {
    const act = raw as GridAction;
    if (!gridTypes.includes(act.type)) return false;
    if (act.type !== 'bid' && act.type !== 'offer') return true;
    // Preserve every affordable plant and a small frontier of bid amounts.
    const view = input.view as PowerGridView;
    const start = act.type === 'offer' ? act.plantId : view.auction!.amount + 1;
    return (
      [0, 1, 2, 4, 8, 16].includes(act.amount - start) ||
      (expected.type === act.type &&
        expected.amount === act.amount &&
        (expected.type !== 'offer' ||
          (act.type === 'offer' && expected.plantId === act.plantId)))
    );
  });
}
function grid(input: Input) {
  const v = input.view as PowerGridView,
    self = v.self!;
  if (self.seatId !== input.decision.seatId) throw Error('Grid seat mismatch');
  const own = v.players[self.seatId]!;
  const lead = Math.max(
    ...Object.values(v.players).map((p) => p.cities.length),
  );
  const observation = [
    ...hot(
      ['offer', 'auction', 'replace', 'resources', 'building', 'powering'],
      v.phase,
    ),
    v.step / 3,
    scale(v.round, 15),
    scale(self.cash, 120),
    scale(lead, v.endThreshold),
    scale(own.cities.length, v.endThreshold),
    scale(own.capacity, v.endThreshold),
    scale(own.powered, v.endThreshold),
    scale(own.ran.length, 4),
    ...RESOURCES.flatMap((r) => [
      scale(v.resources[r], 24),
      scale(v.resourcePrices[r] ?? 20, 20),
      scale(
        own.plants.reduce((sum, p) => sum + p.resources[r], 0),
        12,
      ),
    ]),
  ];
  const features = (input.actions as GridAction[]).map((a) => {
    const id =
      'plantId' in a
        ? a.plantId
        : a.type === 'bid'
          ? v.auction!.plantId
          : undefined;
    const plant = id === undefined ? undefined : getPlant(id);
    const expense =
      'amount' in a
        ? a.amount
        : a.type === 'build'
          ? v.buildOptions.find((c) => c.cityId === a.cityId)!.cost
          : a.type === 'buy-resource'
            ? (resourcePurchaseCost(
                a.resource,
                v.resources[a.resource],
                a.quantity ?? 1,
              ) ?? self.cash)
            : 0;
    return [
      ...hot(gridTypes, a.type),
      scale(expense, 120),
      expense / Math.max(1, self.cash),
      scale(plant?.output ?? 0, 8),
      scale(plant?.input ?? 0, 5),
      ...hot([...RESOURCES, 'hybrid', 'green', 'fusion'], plant?.fuel),
      ...hot(RESOURCES, 'resource' in a ? a.resource : undefined),
      scale(a.type === 'buy-resource' ? (a.quantity ?? 1) : 0, 6),
      scale(a.type === 'run' ? a.coal : 0, 5),
      scale(a.type === 'finish' ? (a.cities ?? 0) : 0, v.endThreshold),
    ];
  });
  return { observation, features, ...individual };
}

export function rackChoices(input: Input, planner = planTurn) {
  const v = input.view as RummikubView,
    self = v.self!;
  const alternatives: PlayAction[] = [];
  const { action } = planner(v, 'juewu', input.signal, (candidate) => {
    alternatives.push(candidate);
    if (alternatives.length > 4) alternatives.shift();
  });
  const actions = [
    ...new Map(
      [
        ...(action ? [action] : []),
        ...alternatives.reverse(),
        ...(input.actions as RackAction[]),
      ].map((candidate) => [JSON.stringify(candidate), candidate]),
    ).values(),
  ];
  for (const a of actions)
    if (a.type === 'submit-turn') {
      inspectTurn(
        {
          rack: self.rack.map((t) => t.id),
          table: v.table,
          opened: self.opened,
        },
        a,
      );
    }
  return {
    actions: actions as JsonValue[],
    teacher: (action ??
      (input.actions as RackAction[]).find((a) => a.type === 'submit-turn') ??
      input.actions[0]) as JsonValue,
  };
}
function rack(input: Input) {
  const v = input.view as RummikubView,
    self = v.self!;
  if (self.seatId !== input.decision.seatId)
    throw Error('Rummikub seat mismatch');
  const other = v.seatOrder
    .filter((seat) => seat !== self.seatId)
    .map((seat) => v.players[seat]!);
  const observation = [
    Number(self.opened),
    scale(v.poolCount, 106),
    scale(v.table.length, 20),
    scale(self.rack.length, 30),
    scale(v.gameNumber, v.gameCount),
    scale(Math.min(...other.map((p) => p.rackCount)), 20),
    scale(other.filter((p) => p.opened).length, 3),
    scale(v.players[self.seatId]!.wins, v.gameCount),
  ];
  const features = (input.actions as RackAction[]).map((a) => {
    const played = new Set(
      a.type === 'submit-turn'
        ? a.table.flatMap((m) => m.tiles.map((t) => t.tileId))
        : [],
    );
    const left = self.rack.filter((t) => !played.has(t.id));
    return [
      ...hot(['submit-turn', 'draw', 'pass'], a.type),
      scale(self.rack.length - left.length, 20),
      scale(
        left.reduce((sum, t) => sum + (t.value ?? 30), 0),
        150,
      ),
      scale(left.filter((t) => t.joker).length, 2),
      Number(left.length === 0),
      scale(
        a.type === 'submit-turn'
          ? a.table.filter((m) => m.kind === 'run').length
          : 0,
        15,
      ),
    ];
  });
  return { observation, features, ...individual };
}

export const extraRlPilots = {
  'power-grid': {
    rules: gridRules,
    bot: gridBot,
    seats: 4,
    setup: undefined,
    encode: grid,
  },
  rummikub: {
    rules: rackRules,
    bot: rackBot,
    seats: 4,
    setup: undefined,
    encode: rack,
  },
};
