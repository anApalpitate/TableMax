import { getPlant, RESOURCES } from '../../../games/power-grid/data/catalog';
import { income, price } from '../../../games/power-grid/data/economy';
import {
  fuelUse,
  planProduction,
  pooledResources,
} from '../../../games/power-grid/rules/production';
import type { Action, PowerGridView } from '../../../games/power-grid/types';
import type { BotStrategy } from '../../../packages/game-sdk/src/index';

type Input = Parameters<BotStrategy['decide']>[0];

export function gridSupplyCandidate(input: Input, reference: Action) {
  const view = input.view as PowerGridView;
  const own = view.self;
  if (
    reference.type !== 'run' ||
    view.phase !== 'powering' ||
    !own ||
    own.seatId !== view.actor ||
    Object.values(view.players).some(
      ({ cities }) => cities.length >= view.endThreshold,
    )
  )
    return;

  const player = view.players[own.seatId]!;
  const cities = player.cities.length;
  const produced = player.ran.reduce(
    (total, plant) => total + getPlant(plant).output,
    0,
  );
  const stopPower = Math.min(cities, produced);
  const action = (input.actions as readonly Action[]).find(
    (option) => option.type === 'finish' && option.cities === stopPower,
  );
  if (!action || produced === 0) return;

  const stock = pooledResources(player.plants);
  const used = fuelUse(reference.plantId, reference.coal);
  const remaining = { ...stock };
  for (const resource of RESOURCES) remaining[resource] -= used[resource];
  const afterRun = produced + getPlant(reference.plantId).output;
  const plan = planProduction(
    player.plants.filter(
      ({ id }) => id !== reference.plantId && !player.ran.includes(id),
    ),
    Math.max(0, cities - afterRun),
    remaining,
  );
  const runPower = Math.min(cities, afterRun + plan.output);
  const lostPower = runPower - stopPower;
  const lostIncome = income(runPower) - income(stopPower);
  let replacementCost = 0;
  for (const resource of RESOURCES) {
    used[resource] += plan.used[resource];
    for (let unit = 0; unit < used[resource]; unit++)
      replacementCost += price(resource, view.resources[resource] - unit) ?? 20;
  }
  // Match the archived fixed comparator's eligibility. This cost does not
  // become the reward or an input to the fit.
  if (lostPower > 2 || lostIncome > replacementCost + 3) return;

  const observation = [
    view.round,
    view.step,
    own.cash,
    cities,
    stopPower,
    ...RESOURCES.map((resource) => stock[resource]),
    ...RESOURCES.map((resource) => view.resources[resource]),
    ...RESOURCES.map((resource) => view.replenishment[resource]),
    ...view.playerOrder.map((seat) => view.players[seat]!.cities.length),
    view.playerOrder.indexOf(own.seatId),
  ];
  return {
    action,
    round: view.round,
    obs: observation,
    actions: [
      [
        0,
        runPower,
        income(runPower),
        ...RESOURCES.map((resource) => used[resource]),
      ],
      [1, stopPower, income(stopPower), ...RESOURCES.map(() => 0)],
    ],
  };
}
