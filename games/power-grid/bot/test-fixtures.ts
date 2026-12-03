import type { RuleContext } from '@tablemax/game-sdk';
import { emptyStock, PLANT_IDS, RESOURCES } from '../data/catalog';
import { settingsFor } from '../data/economy';
import { CITIES } from '../data/germany';
import { initialize, regionChoices, rules, type State } from '../rules';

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
