import type { BotStrategy } from '@tablemax/game-sdk';
import type { View } from '../project';
import type { Action } from '../state';
import { observeMemory, validateMemory } from './memory';
import {
  choose,
  type ExpansionClock,
  type ExpansionWorkProfile,
} from './strategy';

export async function decideExpansion(
  {
    view: raw,
    actions: choices,
    decision,
    memory,
    difficulty = 'default',
    random,
    signal,
  }: Parameters<BotStrategy['decide']>[0],
  fixedWork?: true | ExpansionWorkProfile,
  clock?: ExpansionClock,
  onRanking?: Parameters<typeof choose>[8],
) {
  if (signal.aborted) throw new Error('Aborted');
  const view = raw as View;
  const observed = observeMemory(memory, view, decision.seatId, difficulty);
  const action = choose(
    view,
    choices as readonly Action[],
    observed,
    difficulty,
    random,
    signal,
    fixedWork,
    clock,
    onRanking,
  );
  return { action, memory: observed };
}

export const bot: BotStrategy = {
  id: 'pokemon-encounters/expansion',
  version: '1.1.0',
  gameId: 'pokemon-encounters',
  rulesVersion: 'tablemax-cn-expansion-v1',
  difficulties: ['default', 'doubao', 'juewu', 'mischief'],
  validateMemory,
  observe: ({ view, memory, seatId, difficulty }) =>
    observeMemory(memory, view as View, seatId, difficulty),
  decide: decideExpansion,
};
