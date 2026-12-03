import type { BotDifficulty, BotStrategy, JsonValue } from '@tablemax/game-sdk';
import type { RummikubView } from '../types';
import { bot as previous } from './index';

const model = previous.model!;

function supportsDifficulty(
  difficulty: BotDifficulty,
  seats: number,
  setup: JsonValue | undefined,
) {
  return (
    difficulty === 'default' ||
    difficulty === 'mischief' ||
    (difficulty === 'doubao' && [2, 3, 4].includes(seats)) ||
    (difficulty === 'juewu' && model.supportsMatch?.(seats, setup) === true)
  );
}

export const bot: BotStrategy = {
  ...previous,
  version: '1.3.0',
  supportsDifficulty,
  model: {
    ...model,
    requiredDigest:
      '94aa01513d306ac35ade4f101e2d00a51168bdf1194965f6cc99bf8037d77032',
  },
  decide(input) {
    const difficulty = input.difficulty ?? 'default';
    const view = input.view as RummikubView;
    if (
      !supportsDifficulty(difficulty, view.seatOrder.length, {
        roundCount: view.roundCount,
      })
    )
      throw new Error('当前配置不支持此人机等级。');
    if (difficulty === 'juewu' && input.model === undefined)
      throw new Error('缺少已验收的人机模型。');
    return previous.decide(input);
  },
};
