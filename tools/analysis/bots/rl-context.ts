import type { BotStrategy } from '../../../packages/game-sdk/src/index';
import type {
  Action as AvalonAction,
  AvalonView,
} from '../../../games/avalon/types';
import { cleanProbability, hypotheses } from '../../../games/avalon/bot';
import type {
  Action as ArtAction,
  ModernArtView,
} from '../../../games/modern-art/ui/view';
import { ArtEvaluator } from '../../../games/modern-art/bot';
import { observeMemory } from '../../../games/modern-art/bot/memory';
import { RoundPlanner } from '../../../games/modern-art/bot/planner';
import {
  encodeAuctionBid,
  onceAuctionEncoder,
} from '../../../games/modern-art/bot/learning';
import type { RlPilot } from './rl-catalog-adapters';
import { merlinVoteLikelihood } from './avalon-role-evidence';
import { raAuctionContext } from '../../../games/ra/bot/rl-model';
export { raAuctionContext } from '../../../games/ra/bot/rl-model';
import { observe as observeUno } from '../../../games/uno/bot';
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
import {
  planProduction,
  pooledResources,
} from '../../../games/power-grid/rules/production';

type Input = Parameters<BotStrategy['decide']>[0];
type Encoded = ReturnType<RlPilot['encode']>;
const scale = (n: number, limit: number) =>
  Math.max(-1, Math.min(1, n / limit));

function avalon(input: Input, base: Encoded) {
  const view = input.view as AvalonView,
    own = view.self!;
  const beliefs = hypotheses(view, 'juewu');
  const threshold = view.questFailThresholds[view.questNumber - 1]!;
  const sign = own.alignment === 'good' ? 1 : -1;
  const clean = (team: string[]) => cleanProbability(team, beliefs, threshold);
  const rotation = view.seatOrder.indexOf(own.seatId);
  const seats = view.seatOrder.map(
    (_, i) => view.seatOrder[(i + rotation) % view.seatOrder.length]!,
  );
  const currentRisk = view.team.length ? 1 - clean(view.team) : 0;
  const observation = [
    ...base.observation,
    currentRisk,
    threshold / 3,
    Number(view.rejectedTeams === 4),
    Number(view.successCount === 2),
    Number(view.failCount === 2),
    ...seats.flatMap((seat) => [
      beliefs.reduce(
        (total, h) => total + (h.evil.includes(seat) ? h.weight : 0),
        0,
      ),
      scale(
        view.history.filter((p) => p.leader === seat && p.approved).length,
        5,
      ),
    ]),
  ];
  const features = (input.actions as readonly AvalonAction[]).map(
    (action, i) => {
      const team = action.type === 'propose-team' ? action.team : view.team;
      const decision =
        action.type === 'propose-team' || action.type === 'vote-team';
      const reject = action.type === 'vote-team' && action.vote === 'reject';
      const risk = team.length ? 1 - clean(team) : 0;
      const continuity = view.quests
        .filter((q) => q.succeeded)
        .reduce(
          (n, q) => n + q.team.filter((seat) => team.includes(seat)).length,
          0,
        );
      return [
        ...base.features[i]!,
        risk,
        sign * (0.5 - risk),
        Number(team.includes(own.seatId)),
        scale(continuity, 12),
        decision ? (reject ? -1 : 1) * sign * (0.5 - risk) : 0,
        reject && view.rejectedTeams === 4 ? -sign : 0,
      ];
    },
  );
  return { ...base, observation, features };
}

function art(input: Input, base: Encoded) {
  const view = input.view as ModernArtView,
    own = view.self!;
  const memory = observeMemory(input.memory, view, 2);
  const planner = new RoundPlanner(view, memory, 2, input.signal);
  const evaluator = new ArtEvaluator(view, 2, planner);
  const available = evaluator.available();
  const lot = view.auction ? evaluator.lotValue() : 0;
  const budget = view.auction ? evaluator.budget() : 0;
  const owned = view.players[own.seatId]!.collection;
  const observation = [
    ...base.observation,
    scale(available, 300),
    scale(budget, 100),
    scale(lot, 150),
    scale(view.auction?.fixedPrice ?? 0, 100),
    memory.raises / 3,
    ...view.artists.flatMap((artist) => [
      scale(planner.unknown[artist.id], 16),
      scale(owned.filter((c) => c.artistId === artist.id).length, 8),
      scale(
        view.seatOrder
          .filter((seat) => seat !== own.seatId)
          .reduce(
            (count, seat) =>
              count +
              view.players[seat]!.collection.filter(
                (c) => c.artistId === artist.id,
              ).length,
            0,
          ),
        12,
      ),
    ]),
  ];
  const features = (input.actions as readonly ArtAction[]).map((action, i) => {
    const isOffer = action.type === 'offer' || action.type === 'add-double';
    const value = isOffer
      ? evaluator.offered(
          own.hand.find((c) => c.id === action.cardId)!,
          action.type,
        )
      : lot;
    const price =
      'amount' in action
        ? action.amount
        : action.type === 'buy'
          ? (view.auction?.fixedPrice ?? 0)
          : 0;
    return [
      ...base.features[i]!,
      scale(value, 160),
      scale(value - price, 160),
      scale(budget - price, 100),
      scale(available - price, 300),
      ...(encodeAuctionBid(view, action, own.seatId) ??
        Array(onceAuctionEncoder.width).fill(0)),
    ];
  });
  return { ...base, observation, features };
}

/** An assassin can compare past public proposals with the evil seats they know. */
export function assassinContext(
  input: Input,
  base: Encoded,
  voteLikelihood = false,
): Encoded {
  const view = input.view as AvalonView;
  const self = view.self!;
  const evil = new Set([self.seatId, ...self.knowledge.evilSeats]);
  const early = view.history.filter((p) => p.proposalNumber < 5);
  const probabilities = voteLikelihood
    ? merlinVoteLikelihood(view, input.signal)
    : undefined;
  const tainted = (team: readonly string[]) =>
    team.some((seat) => evil.has(seat));
  const dirty = early.filter((p) => tainted(p.team));
  const clean = early.filter((p) => !tainted(p.team));
  const features = (input.actions as readonly AvalonAction[]).map(
    (action, i) => {
      if (action.type !== 'assassinate' || self.role !== 'assassin')
        return [
          ...base.features[i]!,
          ...Array(voteLikelihood ? 12 : 10).fill(0),
        ];
      const seat = action.target;
      const leads = early.filter((p) => p.leader === seat);
      const informedRejects = dirty.filter(
        (p) => p.votes[seat] === 'reject',
      ).length;
      const informedApprovals = clean.filter(
        (p) => p.votes[seat] === 'approve',
      ).length;
      return [
        ...base.features[i]!,
        Number(evil.has(seat)),
        scale(informedRejects, 12),
        scale(informedApprovals, 12),
        informedRejects / Math.max(1, dirty.length),
        informedApprovals / Math.max(1, clean.length),
        scale(leads.length, 6),
        scale(leads.filter((p) => tainted(p.team)).length, 6),
        scale(leads.filter((p) => !p.team.includes(seat)).length, 6),
        scale(
          early.filter(
            (p) => p.team.includes(seat) && p.votes[seat] === 'reject',
          ).length,
          6,
        ),
        scale(early.length - informedRejects - informedApprovals, 12),
        ...(probabilities
          ? [
              probabilities.get(seat) ?? 0,
              (probabilities.get(seat) ?? 0) -
                Math.max(0, ...probabilities.values()),
            ]
          : []),
      ];
    },
  );
  return { ...base, features };
}

function grid(input: Input, base: Encoded) {
  const view = input.view as PowerGridView,
    self = view.self!;
  const own = view.players[self.seatId]!;
  const stock = pooledResources(own.plants);
  const plan = view.regions.length
    ? forecast(view, own.plants, self.cash, 1, input.signal, 128)
    : undefined;
  const stored = planProduction(own.plants, view.endThreshold, stock).output;
  const observation = [
    ...base.observation,
    scale(stored, view.endThreshold),
    scale(stored - own.cities.length, view.endThreshold),
    scale(plan?.powered ?? 0, view.endThreshold),
    scale(plan?.score ?? 0, 200),
    scale(plan?.cities.length ?? 0, view.endThreshold),
    ...RESOURCES.map((r) =>
      scale(Math.max(0, (plan?.demand[r] ?? 0) - stock[r]), 8),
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
    const after =
      action.type === 'buy-resource'
        ? planProduction(own.plants, view.endThreshold, {
            ...stock,
            [action.resource]: stock[action.resource] + (action.quantity ?? 1),
          }).output
        : stored;
    const remaining = city
      ? self.cash - city.cost
      : 'amount' in action
        ? self.cash - action.amount
        : self.cash;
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
    ];
  });
  return { ...base, observation, features };
}

// Each encoder receives the same seat projection used by the incumbent. Opponent
// identities and pending hidden choices are never inputs.

export const decisionContext = {
  avalon,
  ra: raAuctionContext,
  'modern-art': art,
  'power-grid': grid,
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
