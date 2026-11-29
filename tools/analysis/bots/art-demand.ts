import type { Action, ModernArtView } from '../../../games/modern-art/ui/view';
import type {
  BotStrategy,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { observeMemory } from '../../../games/modern-art/bot/memory';
import { RoundPlanner } from '../../../games/modern-art/bot/planner';
import { ArtEvaluator } from '../../../games/modern-art/bot';

type Input = Parameters<BotStrategy['decide']>[0];
type Features = {
  observation: number[];
  features: number[][];
  role: string;
  faction: string;
};
const unit = (x: number) => Math.max(0, Math.min(1, x));
const scaled = (x: number) => Math.max(-1, Math.min(1, x / 120));

/** Estimate willingness to pay from public supply and hand sizes, integrating
 * over unknown holdings. Other seats' cash, hands and pending bids stay hidden. */
function market(input: Input) {
  const v = input.view as ModernArtView,
    own = v.self!,
    a = v.auction!;
  const memory = observeMemory(input.memory, v, 2);
  const planner = new RoundPlanner(v, memory, 2, input.signal);
  const lot = new ArtEvaluator(v, 2, planner).lotValue();
  const unknown = Object.values(planner.unknown).reduce((s, n) => s + n, 0);
  const artist = v.artists.find((x) => x.id === a.cards[0]!.artistId)!;
  const supply = unit(planner.unknown[artist.id] / Math.max(1, unknown));
  const ranked = [...v.artists].sort(
    (left, right) => right.playedCount - left.playedCount,
  );
  const rank = ranked.indexOf(artist);
  const past = artist.history.reduce((sum, x) => sum + x, 0);
  const nominal =
    rank < 3 && artist.playedCount > 0 ? past + 30 - rank * 10 : 0;
  const buyers = v.seatOrder.filter(
    (id) => id !== own.seatId && !a.passes.includes(id),
  );
  const budgets = buyers.map((id) => {
    const size = v.players[id]!.handCount,
      expected = size * supply;
    const spread = Math.sqrt(size * supply * (1 - supply));
    return [0, 1, 2].flatMap((level) =>
      [-1, 0, 1].map((z) => {
        const held = Math.max(0, expected + z * spread);
        const price =
          nominal === 0
            ? level === 2 && held >= 1
              ? (past + 10) * 0.2
              : 0
            : nominal *
              (artist.playedCount >= 4
                ? 1
                : Math.min(
                    0.95,
                    0.45 +
                      0.11 * artist.playedCount +
                      held * (level === 2 ? 0.1 : 0.04) +
                      supply * [0.06, 0.1, 0.14][level]!,
                  ));
        return price * a.cards.length * [0.48, 0.69, 0.82][level]!;
      }),
    );
  });
  return { v, own, a, lot, buyers, budgets };
}

/** Distribution of the highest rival quote and the seller-clockwise tie priority. */
function sealedPrices(demand: ReturnType<typeof market>) {
  const { v, own, a, buyers, budgets } = demand;
  const rank = (id: string) =>
    (v.seatOrder.indexOf(id) -
      v.seatOrder.indexOf(a.seller) +
      v.seatOrder.length) %
    v.seatOrder.length;
  let outcomes = new Map<number, number>([[-2, 1]]);
  for (const [index, id] of buyers.entries()) {
    const next = new Map<number, number>(),
      samples = budgets[index]!,
      tie = Number(rank(id) < rank(own.seatId));
    for (const [key, p] of outcomes)
      for (const bid of samples) {
        const code = Math.max(key, 2 * Math.floor(bid) + tie);
        next.set(code, (next.get(code) ?? 0) + p / samples.length);
      }
    outcomes = next;
  }
  return outcomes;
}

export function sealedDemandChoices(input: Input, teacher: JsonValue) {
  const a = teacher as Action;
  if (a.type !== 'sealed-bid') return [teacher];
  const selected = new Set([0, a.amount]);
  for (const key of sealedPrices(market(input)).keys()) {
    const high = Math.floor(key / 2);
    selected.add(high);
    selected.add(high + 1);
  }
  return input.actions.filter((raw) => {
    const choice = raw as Action;
    return choice.type === 'sealed-bid' && selected.has(choice.amount);
  });
}

/** A seller bidding on their own lot both pays the bank and forgoes sale income. */
export function sellerChoices(input: Input, teacher: JsonValue) {
  const v = input.view as ModernArtView;
  if (v.phase !== 'auction' || v.auction?.seller !== v.self?.seatId)
    return [teacher];
  if (v.auction!.kind === 'sealed') return sealedDemandChoices(input, teacher);
  const { lot, budgets } = market(input);
  const floor = v.auction!.currentBid + 1;
  const selected = new Set([
    0,
    floor,
    'amount' in (teacher as Action)
      ? (teacher as { amount: number }).amount
      : -1,
  ]);
  for (const n of [lot / 3, lot / 2, (lot * 2) / 3, ...budgets.flat()]) {
    selected.add(Math.floor(n));
    selected.add(Math.floor(n) + 1);
  }
  return input.actions.filter((raw) => {
    const a = raw as Action;
    return !('amount' in a) || selected.has(a.amount);
  });
}

export function artDemand(input: Input, encoded: Features): Features {
  if (!(input.view as ModernArtView).auction)
    return {
      ...encoded,
      features: encoded.features.map((row) => [...row, 0, 0, 0, 0, 0, 0]),
    };
  const demand = market(input),
    { own, a, lot, budgets } = demand;
  const sealed = a.kind === 'sealed' ? sealedPrices(demand) : undefined;
  const features = (input.actions as readonly Action[]).map((action, i) => {
    const price =
      'amount' in action ? action.amount : (a.fixedPrice ?? a.currentBid);
    const capacity = budgets.map(
      (samples) =>
        samples.reduce((s, n) => s + unit(0.5 + (n - price) / 5), 0) /
        samples.length,
    );
    const noBuyer = capacity.reduce((p, c) => p * (1 - c), 1);
    const offer = action.type === 'set-price';
    const buys =
      action.type === 'buy' ||
      action.type === 'bid' ||
      action.type === 'sealed-bid';
    const seller = own.seatId === a.seller;
    let win =
      action.type === 'buy' ? 1 : buys && price >= a.currentBid ? noBuyer : 0;
    let net = offer
      ? (1 - noBuyer) * price + noBuyer * (lot - price)
      : win * (lot - price - (seller ? a.currentBid : 0));
    if (sealed && action.type === 'sealed-bid') {
      win = 0;
      net = 0;
      for (const [code, mass] of sealed) {
        if (2 * price >= code) {
          win += mass;
          net += mass * (lot - price);
        } else if (seller) net += mass * Math.floor(code / 2);
      }
    }
    return [
      ...encoded.features[i]!,
      noBuyer,
      scaled(net),
      scaled(lot - price),
      win,
      scaled(Math.max(0, ...budgets.flat()) - price),
      scaled(seller ? a.currentBid : 0),
    ];
  });
  return { ...encoded, features };
}
