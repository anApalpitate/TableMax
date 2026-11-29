import {
  readCandidateRating,
  type BotStrategy,
  type JsonValue,
} from '@tablemax/game-sdk';
import {
  policyScores,
  type ActorWeights,
} from '../../../packages/game-sdk/src/actor-scores';
import type { Action as RaAction, RaView } from '../rules';
import { auctionDiskEncoder, encodeAuctionDisk } from './learning';
import { evaluateRa } from './valuation';

type Input = Parameters<BotStrategy['decide']>[0];
type Encoded = {
  observation: number[];
  features: number[][];
  role: string;
  faction: string;
};
const individual = { role: 'individual', faction: 'individual' };
const hot = (values: readonly string[], key: unknown) =>
  values.map((x) => Number(x === key));
const scale = (n: number, limit: number) =>
  Math.max(-1, Math.min(1, n / limit));

export function raEncode(input: Input) {
  const v = input.view as RaView,
    self = v.players.find((p) => p.seat === input.decision.seatId)!;
  if (!self.private) throw Error('Ra seat mismatch');
  const value = v.auction
    ? evaluateRa(v, self, 'juewu', input.signal)
    : undefined;
  const alreadyActed = new Set(v.auction?.bids.map((bid) => bid.seat));
  const later = v.players.filter(
    (p) => p.seat !== self.seat && !alreadyActed.has(p.seat),
  );
  const kinds = [
    'god',
    'gold',
    'pharaoh',
    'nile',
    'flood',
    'civilization',
    'monument',
    'disaster',
  ];
  const observation = [
    v.epoch / 3,
    v.raDrawn / v.limit,
    scale(v.center, 16),
    scale(self.private.score, 80),
    ...kinds.flatMap((kind) => [
      scale(self.held.filter((t) => t.kind === kind).length, 8),
      scale(v.lot.filter((t) => t?.kind === kind).length, 8),
    ]),
    ...Array.from({ length: 4 }, (_, i) => scale(self.disks[i] ?? 0, 16)),
    scale(
      Math.max(0, ...(v.auction?.bids.map((bid) => bid.disk ?? 0) ?? [])),
      16,
    ),
    Number(v.auction?.caller === self.seat),
    scale(later.filter((p) => p.disks.length > 0).length, 3),
  ];
  const features = (input.actions as readonly RaAction[]).map((a) => {
    const selected = a.type === 'spendGod' ? v.lot[a.slot] : undefined;
    const discarded =
      a.type === 'discard'
        ? self.held.filter((t) => a.tileIds.includes(t.id))
        : [];
    return [
      ...hot(
        ['draw', 'invokeRa', 'pass', 'finishGod', 'bid', 'spendGod', 'discard'],
        a.type,
      ),
      scale(a.type === 'bid' ? a.disk : 0, 16),
      ...hot(kinds, selected?.kind),
      ...kinds.map(
        (kind) => discarded.filter((t) => t.kind === kind).length / 2,
      ),
      scale(value?.(a) ?? 0, 20),
      ...(encodeAuctionDisk(v, a, self.seat) ??
        Array(auctionDiskEncoder.width).fill(0)),
      a.type === 'bid'
        ? scale(
            later.filter((p) => p.disks.some((disk) => disk > a.disk)).length,
            3,
          )
        : 0,
    ];
  });
  return { observation, features, ...individual };
}

export function raAuctionContext(input: Input, base: Encoded): Encoded {
  const v = input.view as RaView,
    auction = v.auction;
  const origin = v.players.findIndex((p) => p.seat === input.decision.seatId);
  const own = v.players[origin]!;
  if (!own?.private) throw Error('No authorized bidder');
  if (!auction)
    return {
      ...base,
      features: base.features.map((row) => [...row, 0, 0, 0, 0, 0]),
    };
  const seen = new Set(auction.bids.map((b) => b.seat));
  const remaining = Array.from(
    { length: v.players.length - 1 },
    (_, i) => v.players[(origin + i + 1) % v.players.length]!,
  ).filter((p) => !seen.has(p.seat));
  const diskOwner = new Map(
    v.players.flatMap((p) => p.disks.map((d) => [d, p] as const)),
  );
  const publicHigh = Math.max(0, ...auction.bids.map((b) => b.disk ?? 0));
  const zero = (n: number) => Array(n).fill(0) as number[];
  // Earlier bidders cannot act again. Evaluate projected holdings once per bidder
  // and mix uniformly random, shallow, and detailed responses without seat-type labels.
  const order = [own, ...remaining];
  const responses = order.map((p, i) => {
    const bids = [
      ...auction.bids,
      ...order
        .slice(0, i)
        .map((earlier) => ({ seat: earlier.seat, disk: null })),
    ];
    const view = { ...v, actor: p.seat, auction: { ...auction, bids } };
    const quick = evaluateRa(view, p, 'doubao', input.signal);
    const detailed = evaluateRa(view, p, 'juewu', input.signal);
    return new Map(
      p.disks.map((disk) => {
        const action = { type: 'bid' as const, disk };
        return [disk, [quick(action), detailed(action)] as const] as const;
      }),
    );
  });
  const utilities = new Map<number, number>();
  const closed = {
    ...v,
    auction: {
      ...auction,
      bids: v.players.map((p) => ({ seat: p.seat, disk: null })),
    },
  };
  for (const player of v.players) {
    const calc = evaluateRa(closed, player, 'juewu', input.signal);
    for (const disk of player.disks)
      utilities.set(disk, calc({ type: 'bid', disk }));
  }
  const projections = new Map<number, number[]>();
  function forecast(start: number) {
    const cached = projections.get(start);
    if (cached) return cached;
    let weights = zero(17);
    weights[start] = 1;
    remaining.forEach((p, i) => {
      const next = zero(17);
      for (let high = 0; high < weights.length; high++) {
        const mass = weights[high]!;
        if (!mass) continue;
        const choices = p.disks.filter((d) => d > high);
        if (
          p.seat !== auction!.caller ||
          auction!.cause !== 'invokeOpen' ||
          high > 0 ||
          !choices.length
        )
          choices.push(0);
        const ranked = choices.map((d) => responses[i + 1]!.get(d) ?? [0, 0]);
        const probabilities = choices.map(() => 1 / choices.length);
        for (const level of [0, 1] as const) {
          const max = Math.max(...ranked.map((value) => value[level]!));
          const likelihood = ranked.map((value) =>
            Math.exp((value[level]! - max) / (level === 0 ? 0.8 : 0.1)),
          );
          const sum = likelihood.reduce((a, b) => a + b, 0);
          likelihood.forEach((w, k) => {
            probabilities[k]! += w / sum;
          });
        }
        choices.forEach((disk, k) => {
          next[disk || high]! += (mass * probabilities[k]!) / 3;
        });
      }
      weights = next;
    });
    const result = zero(5);
    weights.forEach((mass, disk) => {
      if (!mass) return;
      const winner = diskOwner.get(disk);
      const utility = utilities.get(disk) ?? 0;
      result[0]! += mass * Number(winner === own);
      result[1]! += mass * Number(!winner);
      result[2]! += mass * (winner === own ? 1 : -1 / 3) * utility;
      result[3]! += (mass * disk) / 16;
      result[4]! += mass * Number(disk === start);
    });
    result[2] = scale(result[2]!, 20);
    projections.set(start, result);
    return result;
  }
  return {
    ...base,
    features: (input.actions as readonly RaAction[]).map((a, i) => [
      ...base.features[i]!,
      ...forecast(a.type === 'bid' ? a.disk : publicHigh),
    ]),
  };
}

type Weights = ActorWeights & { game: 'ra' };
type Residual = {
  schema: 1;
  kind: 'ra-auction-residual';
  reference: JsonValue;
  anchor: Weights;
  actor: Weights;
  margin: number;
};
export function isRaResidual(value: unknown): value is Residual {
  return (
    !!value &&
    typeof value === 'object' &&
    'kind' in value &&
    value.kind === 'ra-auction-residual'
  );
}
export function validateRaResidual(input: unknown): JsonValue {
  if (
    !isRaResidual(input) ||
    input.schema !== 1 ||
    !Number.isFinite(input.margin) ||
    input.margin < 0 ||
    input.margin > 2
  )
    throw Error('Invalid Ra residual model');
  readCandidateRating(
    input.reference,
    auctionDiskEncoder.id,
    auctionDiskEncoder.width,
  );
  for (const actor of [input.anchor, input.actor]) {
    if (
      !actor ||
      actor.game !== 'ra' ||
      actor.obs !== 27 ||
      actor.act !== 40 ||
      actor.hidden !== 24 ||
      actor.precision !== 'f16'
    )
      throw Error('Invalid Ra actor dimensions');
    policyScores(actor);
  }
  return input as unknown as JsonValue;
}
export function raLearningChoices(input: Input, teacher: JsonValue) {
  const a = teacher as RaAction;
  if (
    (a.type !== 'bid' && a.type !== 'pass') ||
    !(input.actions as readonly RaAction[]).some((x) => x.type === 'bid')
  )
    return [teacher];
  return input.actions.filter((x) =>
    ['bid', 'pass'].includes((x as RaAction).type),
  );
}
export function applyRaResidual(
  input: Input,
  reference: JsonValue,
  model: Residual,
): JsonValue {
  const actions = raLearningChoices(input, reference);
  if (actions.length < 2) return reference;
  const ref = actions.findIndex(
    (a) => JSON.stringify(a) === JSON.stringify(reference),
  );
  if (ref < 0) throw Error('Missing Ra reference');
  const choices = { ...input, actions };
  const { observation, features } = raAuctionContext(
    choices,
    raEncode(choices),
  );
  const frozen = policyScores(model.anchor)(observation, features);
  const scores = policyScores(model.actor)(observation, features).map(
    (x, i) => x - frozen[i]! + (i === ref ? model.margin : 0),
  );
  const top = Math.max(...scores);
  return actions[scores[ref] === top ? ref : scores.indexOf(top)]!;
}
