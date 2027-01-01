import type { BotDifficulty, BotStrategy } from '@tablemax/game-sdk';
import type { ManilaView } from '../rules/view';
import { bot as previous } from './index';

// The production lineup must not advertise the experimental residual model.
const strategy: BotStrategy = { ...previous };
delete strategy.model;

function supportsDifficulty(difficulty: BotDifficulty, seatCount: number) {
  return (
    difficulty === 'default' ||
    difficulty === 'mischief' ||
    (difficulty === 'doubao' && seatCount === 4)
  );
}

export const bot: BotStrategy = {
  ...strategy,
  version: '1.3.0',
  difficulties: ['default', 'doubao', 'mischief'],
  supportsDifficulty,
  decide(input) {
    const seats = (input.view as ManilaView).seatOrder.length;
    if (!supportsDifficulty(input.difficulty ?? 'default', seats))
      throw new Error('当前人数不支持此人机等级。');
    return strategy.decide(input);
  },
};
