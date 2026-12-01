import type { BotStrategy } from '../../../packages/game-sdk/src/index';
import { connectionsFrom } from '../../../games/power-grid/data/germany';
import {
  maximumProduction,
  planProduction,
} from '../../../games/power-grid/rules/production';
import type { Action, PowerGridView } from '../../../games/power-grid/types';

type Decision = Parameters<BotStrategy['decide']>[0];

function winningBuild(input: Decision) {
  const view = input.view as unknown as PowerGridView;
  if (
    view.phase !== 'building' ||
    view.step !== 3 ||
    view.market.length ||
    !view.self ||
    view.actor !== view.self.seatId
  )
    return;

  const seat = view.self.seatId;
  const own = view.players[seat]!;
  const rivals = Object.entries(view.players)
    .filter(([id]) => id !== seat)
    .map(([, player]) => player);
  const remaining = view.endThreshold - own.cities.length;
  if (
    remaining < 1 ||
    remaining > view.buildOptions.length ||
    rivals.some((player) => player.cities.length >= view.endThreshold)
  )
    return;

  // There are no further resource purchases between building and terminal dispatch.
  const supply = planProduction(own.plants, view.endThreshold).output;
  if (rivals.some((player) => maximumProduction(player.plants) >= supply))
    return;

  const owned = [...own.cities];
  let firstCity: string | undefined;
  let cash = view.self.cash;
  for (let step = 0; step < remaining; step++) {
    const connection = connectionsFrom(owned, view.regions);
    let next: { cityId: string; cost: number } | undefined;
    for (const option of view.buildOptions) {
      if (owned.includes(option.cityId)) continue;
      const route = connection(option.cityId);
      if (!route) continue;
      const cost = route.cost + option.buildingCost;
      if (
        !next ||
        cost < next.cost ||
        (cost === next.cost && option.cityId.localeCompare(next.cityId) < 0)
      )
        next = { cityId: option.cityId, cost };
    }
    if (!next || cash < next.cost) return;
    firstCity ??= next.cityId;
    owned.push(next.cityId);
    cash -= next.cost;
  }

  return input.actions.find((value) => {
    const action = value as unknown as Action;
    return action.type === 'build' && action.cityId === firstCity;
  });
}

/** Share the terminal policy across all seats of an offline comparison. */
export function withGridTerminalProgress(strategy: BotStrategy): BotStrategy {
  return {
    ...strategy,
    version: `${strategy.version}-terminal-progress`,
    async decide(input) {
      input.signal.throwIfAborted();
      const action = winningBuild(input);
      return action === undefined
        ? strategy.decide(input)
        : { action, memory: input.memory };
    },
  };
}
