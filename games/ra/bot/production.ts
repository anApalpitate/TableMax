import type { BotDifficulty, BotStrategy, JsonValue } from '@tablemax/game-sdk';
import type { RaView } from '../rules';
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
    ((difficulty === 'doubao' || difficulty === 'juewu') &&
      model.supportsMatch?.(seats, setup) === true)
  );
}

export const bot: BotStrategy = {
  ...previous,
  version: '1.3.0',
  supportsDifficulty,
  model: {
    ...model,
    requiredDigest:
      '8064cb80f3c6249cb51182c6aa0ceaf48ea28e28e72f5d0ab7c72a287ab08e37',
  },
  decide(input) {
    const difficulty = input.difficulty ?? 'default';
    const view = input.view as RaView;
    if (
      !supportsDifficulty(difficulty, view.players.length, {
        publicScoring: view.publicScoring,
      })
    )
      throw new Error('当前配置不支持此人机等级。');
    if (difficulty === 'juewu' && input.model === undefined)
      throw new Error('缺少已验收的人机模型。');
    return previous.decide(input);
  },
};
