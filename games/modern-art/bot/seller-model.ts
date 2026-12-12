import type { BotStrategy, JsonValue } from '@tablemax/game-sdk';
import { readCandidateRating } from '@tablemax/game-sdk';
import {
  policyScores,
  type ActorWeights,
} from '../../../packages/game-sdk/src/actor-scores';
import type { Action as ArtAction, ModernArtView } from '../ui/view';
import { ArtEvaluator } from './valuation';
import { observeMemory } from './memory';
import { RoundPlanner } from './planner';
import { encodeAuctionBid, onceAuctionEncoder } from './learning';
import { artDemand, sellerChoices } from './demand';
type Input = Parameters<BotStrategy['decide']>[0];
type Encoded = {
  observation: number[];
  features: number[][];
  role: string;
  faction: string;
};
const hot = (values: readonly string[], key: unknown) =>
  values.map((x) => Number(x === key));
const scale = (value: number, limit: number) =>
  Math.max(-1, Math.min(1, value / limit));
const individual = { role: 'individual', faction: 'individual' };
const auctionTypes = ['open', 'once', 'sealed', 'fixed', 'double'];
export function artEncode(input: Input) {
  const v = input.view as ModernArtView,
    self = v.self!;
  if (self.seatId !== input.decision.seatId)
    throw Error('Modern Art seat mismatch');
  const observation = [
    v.round / 4,
    scale(self.cash, 300),
    scale(self.hand.length, 20),
    ...hot(auctionTypes, v.auction?.kind),
    Number(v.auction?.seller === self.seatId),
    scale(v.auction?.currentBid ?? 0, 100),
    ...v.artists.flatMap((a) => [
      a.playedCount / 5,
      scale(a.currentValue, 100),
      scale(self.hand.filter((c) => c.artistId === a.id).length, 8),
    ]),
  ];
  const features = (input.actions as readonly ArtAction[]).map((a) => {
    const cards =
      'cardId' in a
        ? self.hand.filter((c) => c.id === a.cardId)
        : (v.auction?.cards ?? []);
    const charge =
      'amount' in a
        ? a.amount
        : a.type === 'buy'
          ? (v.auction?.fixedPrice ?? 0)
          : 0;
    return [
      ...hot(
        [
          'offer',
          'add-double',
          'bid',
          'sealed-bid',
          'set-price',
          'decline-double',
          'pass',
          'buy',
        ],
        a.type,
      ),
      scale(charge, self.cash || 1),
      scale(charge, 120),
      cards.length / 2,
      ...hot(auctionTypes, cards[0]?.auctionKind),
      ...v.artists.map((x) => cards.filter((c) => c.artistId === x.id).length),
      scale(
        cards.reduce(
          (sum, c) =>
            sum +
            (v.artists.find((x) => x.id === c.artistId)?.currentValue ?? 0),
          0,
        ),
        120,
      ),
    ];
  });
  return { observation, features, ...individual };
}

export function artContext(input: Input, base: Encoded) {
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

type ArtActor = ActorWeights & { game: 'modern-art' };
type SellerModel = {
  schema: 1;
  kind: 'modern-art-seller';
  reference: JsonValue;
  anchor: ArtActor;
  actor: ArtActor;
  margin: number;
};
export function isSellerModel(value: unknown): value is SellerModel {
  return (
    !!value &&
    typeof value === 'object' &&
    'kind' in value &&
    value.kind === 'modern-art-seller'
  );
}
export function validateSellerModel(value: unknown): JsonValue {
  if (
    !isSellerModel(value) ||
    value.schema !== 1 ||
    !Number.isFinite(value.margin) ||
    value.margin < 0 ||
    value.margin > 2
  )
    throw Error('Invalid Modern Art seller model');
  readCandidateRating(
    value.reference,
    onceAuctionEncoder.id,
    onceAuctionEncoder.width,
  );
  for (const actor of [value.anchor, value.actor]) {
    if (
      !actor ||
      actor.game !== 'modern-art' ||
      actor.obs !== 45 ||
      actor.act !== 40 ||
      actor.hidden !== 24 ||
      actor.precision !== 'f16'
    )
      throw Error('Invalid Modern Art actor dimensions');
    policyScores(actor);
  }
  return value as unknown as JsonValue;
}
export function sellerAction(
  input: Input,
  reference: JsonValue,
  model: SellerModel,
): JsonValue {
  const actions = sellerChoices(input, reference);
  if (actions.length === 1) return reference;
  const ref = actions.findIndex(
    (a) => JSON.stringify(a) === JSON.stringify(reference),
  );
  if (ref < 0) throw Error('Missing seller reference');
  const choices = { ...input, actions };
  const { observation, features } = artDemand(
    choices,
    artContext(choices, artEncode(choices)),
  );
  const anchor = policyScores(model.anchor)(observation, features);
  const scores = policyScores(model.actor)(observation, features).map(
    (s, i) => s - anchor[i]! + (i === ref ? model.margin : 0),
  );
  const top = Math.max(...scores);
  return actions[scores[ref] === top ? ref : scores.indexOf(top)]!;
}
