import type { BotStrategy } from '@tablemax/game-sdk';
import type { View } from '../project';
import type { Action } from '../state';
import { bot } from './index';
import { observeMemory } from './memory';
import { choose } from './strategy';

/** An offline profile with bounded work, for reproducible paired comparisons. */
export function createFixedWorkExpansionBot(): BotStrategy {
  return {
    ...bot,
    version: bot.version + '/fixed-work-1-2-4',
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
          true,
        ),
        memory: observed,
      };
    },
  };
}
