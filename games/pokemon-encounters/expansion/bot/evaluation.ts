import type { BotStrategy } from '@tablemax/game-sdk';
import { bot, decideExpansion } from './index';
import type { ExpansionWorkProfile } from './strategy';

export const balancedExpansionWork: ExpansionWorkProfile = {
  samples: { default: 1, doubao: 6, juewu: 12 },
  rootBudget: 192,
  lookaheadSamples: 4,
};

/** An offline profile with bounded work, for reproducible paired comparisons. */
export function createFixedWorkExpansionBot(
  mode: 'legacy' | 'balanced' = 'legacy',
  onRanking?: Parameters<typeof decideExpansion>[3],
): BotStrategy {
  const work = mode === 'legacy' ? true : balancedExpansionWork;
  return {
    ...bot,
    version:
      bot.version +
      (mode === 'legacy' ? '/fixed-work-1-2-4' : '/fixed-work-balanced'),
    decide(input) {
      input.signal.throwIfAborted();
      return decideExpansion(input, work, undefined, onRanking);
    },
  };
}
