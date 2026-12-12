import type { BotDifficulty, BotStrategy } from '@tablemax/game-sdk';
import type { PokemonView } from '../rules/project';
import { bot as previous, botsByVariant as historical } from './index';

const levels: readonly BotDifficulty[] = ['default', 'juewu'];

function supportsDifficulty(difficulty: BotDifficulty, seats: number) {
  return (
    difficulty === 'default' || (seats === 4 && levels.includes(difficulty))
  );
}

export const bot: BotStrategy = {
  ...previous,
  version: '3',
  difficulties: levels,
  supportsDifficulty,
  decide(input) {
    const difficulty = input.difficulty ?? 'default';
    if (
      !supportsDifficulty(
        difficulty,
        (input.view as PokemonView).seatOrder.length,
      )
    )
      throw new Error('当前人数不支持此人机等级。');
    return previous.decide(input);
  },
};

export const botsByVariant = { ...historical, original: bot };
