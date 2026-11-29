import type { Action, ModernArtView } from '../../../games/modern-art/ui/view';
import type { BotStrategy } from '../../../packages/game-sdk/src/index';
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
export function artDemand(input: Input, encoded: Features): Features {
  const v = input.view as ModernArtView,
    own = v.self!,
    a = v.auction;
  if (!a)
    return {
      ...encoded,
      features: encoded.features.map((r) => [...r, 0, 0, 0, 0, 0, 0]),
    };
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
    const win =
      action.type === 'buy' ? 1 : buys && price >= a.currentBid ? noBuyer : 0;
    const net = offer
      ? (1 - noBuyer) * price + noBuyer * (lot - price)
      : win * (lot - price - (seller ? a.currentBid : 0));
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
