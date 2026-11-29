import type { BotStrategy } from '@tablemax/game-sdk';
import { CONFIGURED_RULES_VERSION } from '../config';
import { chooseAction, goodRole } from './reasoning';
import { avalonResidualAction, validateAvalonResidual } from './rl-model';
export { chooseAction, hypotheses, cleanProbability } from './reasoning';
import {
  COURT_RULES_VERSION,
  RULES_VERSION,
  type Action,
  type AvalonView,
} from '../types';
function createBot(rulesVersion: string): BotStrategy {
  const configured = rulesVersion === CONFIGURED_RULES_VERSION;
  return {
    id: 'avalon-local',
    version: configured ? '1.2.0' : '1.0.0',
    gameId: 'avalon',
    rulesVersion,
    difficulties: configured
      ? ['default', 'doubao', 'juewu', 'mischief']
      : ['default', 'doubao', 'juewu'],
    immediateActions: ['finish-discussion'],
    ...(configured
      ? {
          testImmediateActions: ['vote-team', 'quest-card'],
          concurrentActions: ['vote-team', 'quest-card'],
          model: {
            difficulties: ['juewu'] as const,
            supportsMatch: (seats: number) => seats === 6,
            validate: validateAvalonResidual,
          },
        }
      : {}),
    validateMemory(input) {
      if (input !== null) throw new Error('阿瓦隆策略记忆格式无效。');
      return null;
    },
    async decide(input) {
      const {
        view: raw,
        actions,
        decision,
        memory,
        difficulty = 'default',
        random,
        signal,
      } = input;
      if (memory !== null) throw new Error('阿瓦隆策略记忆格式无效。');
      const view = raw as AvalonView;
      if (
        view.gameId !== 'avalon' ||
        view.rulesVersion !== rulesVersion ||
        view.self?.seatId !== decision.seatId ||
        !goodRole(view.self.role) !== (view.self.alignment === 'evil')
      )
        throw new Error('阿瓦隆策略授权身份不一致。');
      const reference = chooseAction(
        view,
        actions as Action[],
        difficulty,
        random,
        signal,
      );
      if (input.model !== undefined && !configured)
        throw Error('Historical Avalon strategy has no model');
      return {
        action:
          input.model === undefined
            ? reference
            : avalonResidualAction(input, reference),
        memory: null,
      };
    },
  };
}
export const bot = createBot(CONFIGURED_RULES_VERSION);
export const botsByVariant = {
  configured: bot,
  classic: createBot(RULES_VERSION),
  court: createBot(COURT_RULES_VERSION),
};
