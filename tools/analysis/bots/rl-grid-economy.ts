import { resourcePurchaseCost } from '../../../games/power-grid/rules/resource-purchase';
import {
  planProduction,
  pooledResources,
} from '../../../games/power-grid/rules/production';
import type { Action, PowerGridView } from '../../../games/power-grid/types';

/** Compare purchases using the actor's projected cash and the real marginal market prices. */
export function purchaseEstimator(view: PowerGridView) {
  const self = view.self!;
  const player = view.players[self.seatId]!;
  const stock = pooledResources(player.plants);
  const before = planProduction(player.plants, view.endThreshold, stock).output;
  const cheapest = view.buildOptions.reduce<number | null>(
    (cost, city) => (cost === null ? city.cost : Math.min(cost, city.cost)),
    null,
  );
  return (action: Action) => {
    let expense = 0,
      output = before;
    if (action.type === 'buy-resource') {
      const quantity = action.quantity ?? 1;
      const price = resourcePurchaseCost(
        action.resource,
        view.resources[action.resource],
        quantity,
      );
      if (price === null || price > self.cash)
        throw Error('Invalid projected fuel purchase');
      expense = price;
      output = planProduction(player.plants, view.endThreshold, {
        ...stock,
        [action.resource]: stock[action.resource] + quantity,
      }).output;
    }
    const cash = self.cash - expense;
    return {
      expense,
      cash,
      output,
      addedOutput: output - before,
      poweredNow: Math.min(output, player.cities.length),
      cheapest,
      affordableCity: cheapest !== null && cash >= cheapest,
      poweredWithCity: Math.min(
        output,
        player.cities.length + Number(cheapest !== null && cash >= cheapest),
      ),
    };
  };
}

export function isOpeningFuelDecision(view: PowerGridView) {
  return (
    view.phase === 'resources' &&
    !!view.self &&
    view.actor === view.self.seatId &&
    !(
      view.latest?.actor === view.self.seatId &&
      (view.latest.verb === 'buy-resource' || view.latest.verb === 'transfer')
    )
  );
}

export function gridDecisionRecord(view: PowerGridView, reference: Action) {
  const player = view.players[view.self!.seatId]!;
  const referencePurchase =
    view.phase === 'resources' ? purchaseEstimator(view)(reference) : null;
  return {
    round: view.round,
    phase: view.phase,
    cash: view.self!.cash,
    cities: player.cities.length,
    powered: player.powered,
    buildingExpense:
      reference.type === 'build'
        ? view.buildOptions.find((c) => c.cityId === reference.cityId)!.cost
        : 0,
    reference,
    selected: reference,
    referencePurchase,
    purchase: referencePurchase,
  };
}
