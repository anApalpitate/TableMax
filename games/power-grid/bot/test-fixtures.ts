import type { RuleContext, BotStrategy, JsonValue } from '@tablemax/game-sdk';
import type { Action, PowerGridView } from '../types';
import { emptyStock, PLANT_IDS, RESOURCES } from '../data/catalog';
import { settingsFor } from '../data/economy';
import { CITIES } from '../data/germany';
import { initialize, regionChoices, rules, type State } from '../rules';

// Match the specialist's six-seat, default-strategy stream. Stop at the
// first actionable paid connection, without changing either layout fixture.
export async function denseBuilding(seats: string[], bot: BotStrategy) {
  if (seats.length !== 6) throw new Error('Six seats required');
  let seed = 728;
  const random = {
    next() {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) / 4294967296;
    },
  };
  const context = { seats, random };
  let state = rules.initialize(context);
  const initial = structuredClone(state),
    trace: { seat: string; action: JsonValue }[] = [];
  const signal = new AbortController().signal;
  for (let step = 0; step < 1500 && !rules.ended(state); step++) {
    rules.validateState(state, seats);
    const decision = rules.decisions(state)[0]!,
      seat = decision.seatId;
    const view = rules.project(state, {
      role: 'player',
      seatId: seat,
    }) as PowerGridView;
    const actions = rules.legalActions(state, seat) as Action[];
    if (
      view.phase === 'building' &&
      Object.values(view.players).reduce((n, p) => n + p.cities.length, 0) > 30
    ) {
      const target = view.buildOptions.find(
        (o) =>
          o.connectionCost > 0 &&
          actions.some((a) => a.type === 'build' && a.cityId === o.cityId),
      );
      if (target) return { state, trace, initial, seed, target };
    }
    const { action } = await bot.decide({
      view,
      actions,
      decision,
      memory: null,
      difficulty: 'default',
      random,
      signal,
    });
    trace.push({ seat, action });
    state = rules.apply(state, action, seat, context).state;
  }
  throw new Error('No actionable six-player dense scene in 1500 decisions');
}

export function pressureAuction(context: RuleContext, opening: number): State {
  const [own, rival, other] = context.seats as readonly [
    string,
    string,
    string,
  ];
  let state = initialize(context);
  const settings = settingsFor(context.seats.length);
  state.regions = regionChoices(settings.regions)[0]!;
  state.round = 2;
  state.phase = 'offer';
  state.playerOrder = [rival, own, other];
  state.actor = rival;
  const assets = [3, 13, 5];
  context.seats.forEach((seat, index) => {
    state.players[seat]!.cash = 100;
    state.players[seat]!.plants = [
      { id: assets[index]!, resources: emptyStock() },
    ];
  });
  const cities = CITIES.filter(({ region }) => state.regions.includes(region));
  state.players[own]!.cities = [cities[2]!.id];
  state.players[rival]!.cities = [cities[0]!.id, cities[1]!.id];
  state.incomeIssued = 150;
  state.spent = 0;
  state.hiddenRemoved = PLANT_IDS.filter(
    (id) => id > 10 && !assets.includes(id),
  ).slice(0, settings.removed);
  const available = PLANT_IDS.filter(
    (id) => !assets.includes(id) && !state.hiddenRemoved.includes(id),
  );
  state.market = available.slice(0, 8);
  state.deck = [...available.slice(8), 0];
  state = rules.apply(
    state,
    { type: 'offer', plantId: 4, amount: opening },
    rival,
    context,
  ).state as State;
  return rules.apply(state, { type: 'pass' }, other, context).state as State;
}

export function terminalBuildingFixture(
  context: RuleContext,
  hasLaterBuilder = false,
): State {
  const state = initialize(context);
  const [own, later, trigger, other] = context.seats as readonly [
    string,
    string,
    string,
    string,
  ];
  const settings = settingsFor(4);
  state.regions = regionChoices(settings.regions)[0]!;
  state.phase = 'building';
  state.step = 3;
  state.round = 13;
  state.bought = [...context.seats];
  state.playerOrder = hasLaterBuilder
    ? [later, own, trigger, other]
    : [own, later, trigger, other];
  state.phaseIndex = hasLaterBuilder ? 2 : 3;
  state.actor = own;
  const cities = CITIES.filter(({ region }) =>
    state.regions.includes(region),
  ).map(({ id }) => id);
  const setups = [
    {
      cities: cities.slice(0, 16),
      plants: [
        { id: 25, resources: { ...emptyStock(), coal: 2 } },
        { id: 26, resources: { ...emptyStock(), oil: 2 } },
        { id: 39, resources: { ...emptyStock(), uranium: 1 } },
      ],
      cash: 132,
    },
    {
      cities: hasLaterBuilder
        ? [...cities.slice(16), ...cities.slice(0, 16 - (cities.length - 16))]
        : [],
      plants: [
        { id: 44, resources: emptyStock() },
        { id: 50, resources: emptyStock() },
        { id: 32, resources: { ...emptyStock(), oil: 3 } },
      ],
      cash: 110,
    },
    {
      cities: cities.slice(0, settings.end),
      plants: [{ id: 13, resources: emptyStock() }],
      cash: 100,
    },
    { cities: [], plants: [{ id: 3, resources: emptyStock() }], cash: 100 },
  ];
  let cash = 0;
  const owned = new Set<number>();
  for (const [index, seat] of context.seats.entries()) {
    const player = setups[index]!;
    Object.assign(state.players[seat]!, player);
    cash += player.cash;
    for (const plant of player.plants) {
      owned.add(plant.id);
      for (const resource of RESOURCES)
        state.resources[resource] -= plant.resources[resource];
    }
  }
  state.hiddenRemoved = PLANT_IDS.filter(
    (id) => id > 10 && !owned.has(id),
  ).slice(0, settings.removed);
  const available = PLANT_IDS.filter(
    (id) => !owned.has(id) && !state.hiddenRemoved.includes(id),
  );
  state.market = available.filter((id) => id > settings.end).slice(0, 6);
  state.deck = available.filter(
    (id) => id > settings.end && !state.market.includes(id),
  );
  state.removed = [0, ...available.filter((id) => id <= settings.end)];
  state.incomeIssued = cash - 50 * 4;
  state.spent = 0;
  return rules.validateState(state, context.seats) as State;
}
