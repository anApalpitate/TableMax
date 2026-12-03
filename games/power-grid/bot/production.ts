import type { BotStrategy } from '@tablemax/game-sdk';
import type { PowerGridView } from '../types';
import { bot as baseline } from './index';
import { terminalBuildingCandidate } from './terminal-building';

/** The previous release and frozen comparison still use the original entry. */
export const bot: BotStrategy = {
  ...baseline,
  version: '1.2.0',
  difficulties: ['default', 'doubao'],
  supportsDifficulty(difficulty, seatCount) {
    return (
      difficulty === 'default' || (difficulty === 'doubao' && seatCount === 4)
    );
  },
  validateMemory(input) {
    return terminalBuildingCandidate.validateMemory(input);
  },
  decide(input) {
    const difficulty = input.difficulty ?? 'default';
    if (difficulty === 'default') return baseline.decide(input);
    if (
      difficulty === 'doubao' &&
      (input.view as PowerGridView).seatOrder.length === 4
    )
      return terminalBuildingCandidate.decide(input);
    throw new Error('当前人数不支持此人机等级。');
  },
};
