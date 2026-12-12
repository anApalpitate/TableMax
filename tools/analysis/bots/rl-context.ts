import type { BotStrategy } from '../../../packages/game-sdk/src/index';
import { avalonDecisionContext } from '../../../games/avalon/bot/rl-model';
export { assassinContext } from '../../../games/avalon/bot/rl-model';
import { artContext } from '../../../games/modern-art/bot/seller-model';
import type { RlPilot } from './rl-catalog-adapters';
import { raAuctionContext } from '../../../games/ra/bot/rl-model';
export { raAuctionContext } from '../../../games/ra/bot/rl-model';
import { observe as observeUno } from '../../../games/uno/bot';
import { observeMemory as observeOriginal } from '../../../games/pokemon-encounters/bot/memory';
import {
  preliminaryEvaluation,
  preliminaryScore,
  valueOf,
} from '../../../games/pokemon-encounters/bot/strategy';
import type { PokemonView } from '../../../games/pokemon-encounters/rules/project';
import type { Action as PokemonAction } from '../../../games/pokemon-encounters/rules';
import {
  unoCandidateFeatures,
  unoCorrectionFeatureNames,
} from '../../../games/uno/bot/correction';
import type { UnoView, Action as UnoAction } from '../../../games/uno/types';
import type {
  Action as GridAction,
  PowerGridView,
} from '../../../games/power-grid/types';
import { getPlant, RESOURCES } from '../../../games/power-grid/data/catalog';
import { forecast } from '../../../games/power-grid/bot/planner';
import { purchaseEstimator } from './rl-grid-economy';
import {
  planProduction,
  pooledResources,
} from '../../../games/power-grid/rules/production';

type Input = Parameters<BotStrategy['decide']>[0];
type Encoded = ReturnType<RlPilot['encode']>;
const scale = (n: number, limit: number) =>
  Math.max(-1, Math.min(1, n / limit));

function grid(input: Input, base: Encoded, openingFuel = false) {
  const view = input.view as PowerGridView,
    self = view.self!;
  const own = view.players[self.seatId]!;
  const stock = pooledResources(own.plants);
  const plan = view.regions.length
    ? forecast(view, own.plants, self.cash, 1, input.signal, 128)
    : undefined;
  const stored = planProduction(own.plants, view.endThreshold, stock).output;
  const estimate = openingFuel ? purchaseEstimator(view) : undefined;
  const observation = [
    ...base.observation,
    scale(stored, view.endThreshold),
    scale(stored - own.cities.length, view.endThreshold),
    scale(plan?.powered ?? 0, view.endThreshold),
    scale(plan?.score ?? 0, 200),
    scale(plan?.cities.length ?? 0, view.endThreshold),
    ...RESOURCES.map((r) =>
      scale(
        openingFuel
          ? (plan?.demand[r] ?? 0)
          : Math.max(0, (plan?.demand[r] ?? 0) - stock[r]),
        8,
      ),
    ),
  ];
  const features = (input.actions as readonly GridAction[]).map((action, i) => {
    const city =
      action.type === 'build'
        ? view.buildOptions.find((c) => c.cityId === action.cityId)
        : undefined;
    const id =
      action.type === 'bid'
        ? view.auction?.plantId
        : action.type === 'offer'
          ? action.plantId
          : undefined;
    const plant = id === undefined ? undefined : getPlant(id);
    const purchase = estimate?.(action);
    const after =
      purchase?.output ??
      (action.type === 'buy-resource'
        ? planProduction(own.plants, view.endThreshold, {
            ...stock,
            [action.resource]: stock[action.resource] + (action.quantity ?? 1),
          }).output
        : stored);
    const remaining = city
      ? self.cash - city.cost
      : 'amount' in action
        ? self.cash - action.amount
        : (purchase?.cash ?? self.cash);
    return [
      ...base.features[i]!,
      scale(after - stored, 8),
      scale(city?.connectionCost ?? 0, 50),
      scale(city?.buildingCost ?? 0, 20),
      Number(!!city && !!plan?.cities.includes(city.cityId)),
      scale(
        city
          ? view.seatOrder.filter(
              (seat) =>
                seat !== self.seatId &&
                view.players[seat]!.cities.includes(city.cityId),
            ).length
          : 0,
        3,
      ),
      scale(remaining, 150),
      scale(plant?.output ?? 0, 8),
      Number(plant !== undefined && plant.input === 0),
      ...(purchase
        ? [
            Number(purchase.cheapest !== null),
            Number(purchase.affordableCity),
            scale(purchase.cash - (purchase.cheapest ?? 0), 120),
            scale(purchase.poweredNow, view.endThreshold),
            scale(purchase.poweredWithCity, view.endThreshold),
            action.type === 'buy-resource'
              ? scale(
                  (action.quantity ?? 1) - (plan?.demand[action.resource] ?? 0),
                  8,
                )
              : 0,
          ]
        : []),
    ];
  });
  return { ...base, observation, features };
}

export const gridOpeningFuelContext = (input: Input, base: Encoded) =>
  grid(input, base, true);

// Each encoder receives the same seat projection used by the incumbent. Opponent
// identities and pending hidden choices are never inputs.

export const decisionContext = {
  avalon: avalonDecisionContext,
  ra: raAuctionContext,
  'modern-art': artContext,
  'power-grid': grid,
  'pokemon-original'(input: Input, base: Encoded) {
    const v = input.view as PokemonView,
      seat = input.decision.seatId;
    const memory = observeOriginal(input.memory, v, seat, 'juewu');
    const estimate = preliminaryEvaluation(v, seat, memory);
    const own = estimate.boards[seat]!;
    const ownScore = preliminaryScore(own, estimate.distribution);
    const ncols = 3;
    const partners = (slot: number) => (slot + ncols) % own.length;
    const observation = [
      ...base.observation,
      scale(ownScore, 65),
      scale(estimate.opponentScore, 65),
      scale(estimate.opponentScore - ownScore, 50),
      scale(estimate.endingRisk, 2),
      ...own.flatMap((id) => [
        Number(id !== null),
        id === null ? 0 : scale(valueOf(id) ?? 0, 16),
        Number(id !== null && valueOf(id) === null),
      ]),
      ...v.seatOrder
        .filter((id) => id !== seat)
        .flatMap((id) => [
          scale(
            preliminaryScore(estimate.boards[id]!, estimate.distribution) -
              ownScore,
            50,
          ),
          scale(v.boards[id]!.filter((slot) => !slot.faceUp).length, 6),
          scale(v.winsBySeat[id] ?? 0, 3),
        ]),
    ];
    const costs = (input.actions as readonly PokemonAction[]).map(
      estimate.score,
    );
    const min = Math.min(...costs);
    const features = (input.actions as readonly PokemonAction[]).map((a, i) => {
      const board = estimate.boards[a.type === 'mew-target' ? a.seat : seat]!;
      const mate = 'slot' in a ? board[partners(a.slot)] : undefined;
      const held = v.held?.value;
      return [
        ...base.features[i]!,
        scale(costs[i]! - min, 40),
        scale(estimate.baseline - costs[i]!, 40),
        Number(!!mate),
        mate ? scale(valueOf(mate) ?? 0, 16) : 0,
        Number(!!mate && held != null && valueOf(mate) === held),
        Number(
          a.type === 'replace' &&
            !v.boards[seat]![a.slot]!.faceUp &&
            v.boards[seat]!.filter((x) => !x.faceUp).length === 1,
        ),
      ];
    });
    return { ...base, observation, features };
  },
  uno(input: Input, base: Encoded) {
    const view = input.view as UnoView;
    const memory = observeUno(view, input.memory, 'juewu');
    const features = (input.actions as readonly UnoAction[]).map((a, i) => [
      ...base.features[i]!,
      ...(a.type === 'play'
        ? unoCandidateFeatures(view, memory, a)
        : Array(unoCorrectionFeatureNames.length).fill(0)),
    ]);
    return { ...base, features };
  },
};
