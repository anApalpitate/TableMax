import {
  applyCandidateRating,
  readCandidateRating,
  type BotStrategy,
} from '@tablemax/game-sdk';
import type { Action, ModernArtView } from '../ui/view';
import { RULES_VERSION } from '../data/catalog';
import { observeMemory, validateMemory } from './memory';
import { ArtEvaluator } from './valuation';
export { ArtEvaluator } from './valuation';
import { RoundPlanner } from './planner';
import { marketLeader, pressureBid } from './mischief';
import { encodeAuctionBid, onceAuctionEncoder } from './learning';
import {
  isSellerModel,
  validateSellerModel,
  sellerAction,
} from './seller-model';

const baseline: BotStrategy = {
  id: 'modern-art-local',
  version: '1.1.0',
  gameId: 'modern-art',
  rulesVersion: RULES_VERSION,
  difficulties: ['default', 'doubao', 'juewu', 'mischief'],
  validateMemory,
  async decide({
    view: inputView,
    actions: inputActions,
    decision,
    difficulty = 'default',
    random,
    signal,
    memory,
  }) {
    if (signal.aborted) throw new Error('策略已取消。');
    const view = inputView as ModernArtView;
    const actions = inputActions as readonly Action[];
    if (!view.self || view.self.seatId !== decision.seatId || !actions.length)
      throw new Error('缺少本人合法决策。');
    const level =
      difficulty === 'mischief'
        ? 2
        : ['default', 'doubao', 'juewu'].indexOf(difficulty);
    if (level < 0) throw new Error('不支持的人机等级。');
    const observed = observeMemory(memory, view, level);
    const planner = new RoundPlanner(view, observed, level, signal);
    const leadingRival =
      difficulty === 'mischief' ? marketLeader(view) : undefined;
    const evaluator = new ArtEvaluator(view, level, planner, leadingRival);
    let selected: Action | undefined;
    if (
      actions[0]!.type === 'offer' ||
      actions.some((action) => action.type === 'add-double')
    ) {
      const candidates = actions.filter(
        (action): action is Extract<Action, { cardId: string }> =>
          'cardId' in action,
      );
      const ratings = candidates.map((action) => ({
        action,
        score:
          evaluator.offered(
            view.self!.hand.find((card) => card.id === action.cardId)!,
            action.type,
          ) + (level === 0 ? random.next() * 12 : 0),
      }));
      ratings.sort(
        (a, b) =>
          b.score - a.score || a.action.cardId.localeCompare(b.action.cardId),
      );
      selected =
        ratings[0] && (view.phase !== 'double' || ratings[0].score > 0)
          ? ratings[0].action
          : actions.find((action) => action.type === 'decline-double');
    } else if (actions.some((action) => action.type === 'set-price')) {
      const amount = Math.min(
        view.self.cash,
        Math.max(0, evaluator.budget() + (level ? 2 : 0)),
      );
      selected = actions.find(
        (action) => action.type === 'set-price' && action.amount === amount,
      );
    } else if (actions.some((action) => action.type === 'sealed-bid')) {
      const amount = evaluator.budget();
      selected = actions.find(
        (action) => action.type === 'sealed-bid' && action.amount === amount,
      );
    } else if (actions.some((action) => action.type === 'buy')) {
      selected = actions.find(
        (action) =>
          action.type ===
          (view.auction!.fixedPrice! <= evaluator.budget() ? 'buy' : 'pass'),
      );
    } else if (actions.some((action) => action.type === 'bid')) {
      const bids = actions.filter(
        (action): action is Extract<Action, { amount: number }> =>
          action.type === 'bid',
      );
      const budget = evaluator.budget();
      const current = view.auction!.currentBid;
      const target =
        observed.raises >= 2
          ? budget
          : Math.floor(
              budget *
                (observed.raises === 1
                  ? 0.88
                  : level === 0
                    ? 0.5 + random.next() * 0.18
                    : [0, 0.64, 0.72][level]!),
            );
      const jump = Math.max(2, Math.ceil(budget * [0.2, 0.26, 0.28][level]!));
      const amount =
        view.auction!.kind === 'once'
          ? budget
          : Math.min(budget, Math.max(target, current + jump));
      selected =
        bids.find((action) => action.amount === amount) ??
        actions.find((action) => action.type === 'pass');
      if (leadingRival && selected?.type === 'pass')
        selected =
          pressureBid(
            view.auction!,
            leadingRival,
            observed.raises,
            bids,
            budget,
            evaluator.lotValue(),
            evaluator.available(),
          ) ?? selected;
    }
    selected ??= actions[0]!;
    if (view.auction?.kind === 'open' && selected.type === 'bid')
      observed.raises = Math.min(3, observed.raises + 1);
    return { action: selected, memory: observed };
  },
};

const { id: encoder, width } = onceAuctionEncoder;
export const bot: BotStrategy = {
  ...baseline,
  version: '1.2.0',
  model: {
    difficulties: ['juewu'],
    supportsMatch: (seatCount) => seatCount === 4,
    validate: (model) =>
      isSellerModel(model)
        ? validateSellerModel(model)
        : readCandidateRating(model, encoder, width),
  },
  async decide(input) {
    const result = await baseline.decide(input);
    if (input.model === undefined) return result;
    const view = input.view as ModernArtView;
    if (input.difficulty !== 'juewu' || view.seatOrder.length !== 4)
      throw new Error('现代艺术学习评分只适用于四人绝悟。');
    input.signal.throwIfAborted();
    const seller = isSellerModel(input.model) ? input.model : undefined;
    const reference = applyCandidateRating(
      readCandidateRating(
        seller ? seller.reference : input.model,
        encoder,
        width,
      ),
      (observed, action, seat) =>
        encodeAuctionBid(observed as ModernArtView, action as Action, seat),
      input.view,
      input.actions,
      input.decision.seatId,
      result.action,
    );
    return {
      ...result,
      action: seller ? sellerAction(input, reference, seller) : reference,
    };
  },
};
