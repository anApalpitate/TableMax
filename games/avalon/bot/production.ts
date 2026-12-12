import type { BotDifficulty, BotStrategy } from '@tablemax/game-sdk';
import type { AvalonView } from '../types';
import { bot as previous, botsByVariant as historical } from './index';

function supportsDifficulty(difficulty: BotDifficulty, seats: number) {
  return (
    difficulty === 'default' ||
    difficulty === 'mischief' ||
    (difficulty === 'doubao' && (seats === 6 || seats === 7)) ||
    (difficulty === 'juewu' && seats === 6)
  );
}

export const bot: BotStrategy = {
  ...previous,
  version: '1.3.0',
  supportsDifficulty,
  model: {
    ...previous.model!,
    requiredDigest:
      '4b4341437a438096d5b86285f01b721668ec0c05d318c8a6c4e495e5fe04ec8e',
  },
  decide(input) {
    const difficulty = input.difficulty ?? 'default';
    if (
      !supportsDifficulty(
        difficulty,
        (input.view as AvalonView).seatOrder.length,
      )
    )
      throw new Error('当前人数不支持此人机等级。');
    if (difficulty === 'juewu' && input.model === undefined)
      throw new Error('缺少已验收的人机模型。');
    return previous.decide(input);
  },
};

export const botsByVariant = { ...historical, configured: bot };
