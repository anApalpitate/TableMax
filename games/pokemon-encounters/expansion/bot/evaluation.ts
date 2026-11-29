import type { BotStrategy } from '@tablemax/game-sdk';
import type { View } from '../project';
import type { Action } from '../state';
import { bot } from './index';
import { observeMemory } from './memory';
import { choose, type ExpansionWorkProfile } from './strategy';

export const balancedExpansionWork: ExpansionWorkProfile = {
  samples: { default: 1, doubao: 6, juewu: 12 },
  rootBudget: 192,
  lookaheadSamples: 4,
};

/** An offline profile with bounded work, for reproducible paired comparisons. */
export function createFixedWorkExpansionBot(
  mode: 'legacy' | 'balanced' = 'legacy',
): BotStrategy {
  const work = mode === 'legacy' ? true : balancedExpansionWork;
  return {
    ...bot,
    version:
      bot.version +
      (mode === 'legacy' ? '/fixed-work-1-2-4' : '/fixed-work-balanced'),
    async decide({
      view: raw,
      actions,
      decision,
      memory,
      difficulty = 'default',
      random,
      signal,
    }) {
      signal.throwIfAborted();
      const view = raw as View;
      const observed = observeMemory(memory, view, decision.seatId, difficulty);
      return {
        action: choose(
          view,
          actions as readonly Action[],
          observed,
          difficulty,
          random,
          signal,
          work,
        ),
        memory: observed,
      };
    },
  };
}
