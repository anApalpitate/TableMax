import type { BotDifficulty, BotStrategy } from '@tablemax/game-sdk';
import type { ModernArtView } from '../ui/view';
import { bot as previous } from './index';

function supportsDifficulty(difficulty: BotDifficulty, seats: number) {
  return (
    difficulty === 'default' ||
    difficulty === 'mischief' ||
    ((difficulty === 'doubao' || difficulty === 'juewu') && seats === 4)
  );
}

export const bot: BotStrategy = {
  ...previous,
  version: '1.3.0',
  supportsDifficulty,
  model: {
    ...previous.model!,
    requiredDigest:
      '1b8dd38ed49e0a6e912007bd31c1c742ed5c0c574886d9c27d594880c8218834',
  },
  decide(input) {
    const difficulty = input.difficulty ?? 'default';
    if (
      !supportsDifficulty(
        difficulty,
        (input.view as ModernArtView).seatOrder.length,
      )
    )
      throw new Error('当前配置不支持此人机等级。');
    if (difficulty === 'juewu' && input.model === undefined)
      throw new Error('缺少已验收的人机模型。');
    return previous.decide(input);
  },
};
