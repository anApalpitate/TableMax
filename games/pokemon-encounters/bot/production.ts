import type { BotDifficulty, BotStrategy } from '@tablemax/game-sdk';
import type { PokemonView } from '../rules/project';
import { bot as previous, botsByVariant as strategies } from './index';
import type { View as ExpansionView } from '../expansion/project';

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

function verifyExpansionView(view: unknown) {
  if ((view as ExpansionView)?.rulesProfile !== 'events-research-v3')
    throw new Error('扩展玩法策略数据不受此构建支持。');
}

export const botsByVariant = {
  original: bot,
  expansion: {
    ...strategies.expansion,
    observe(input) {
      verifyExpansionView(input.view);
      return strategies.expansion.observe!(input);
    },
    decide(input) {
      verifyExpansionView(input.view);
      return strategies.expansion.decide(input);
    },
  } satisfies BotStrategy,
};
