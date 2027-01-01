import type { BotStrategy, JsonValue } from '@tablemax/game-sdk';
import { RULES_VERSION } from '../data/catalog';
import type { Action, UnoView } from '../types';
import { unoPilotMatch, type UnoSetup } from '../config';
import { searchUnoPlays } from './search';
import { unoSearchRuleSteps } from './search-budget';
import { unoCorrectedBest, unoSearchBest } from './correction';
import { readUnoRuntimeModel, validateUnoRuntimeModel } from './runtime-model';
import { observe, validMemory } from './memory';
import { chooseAction } from './policy';
export { observe, observeOwnedRolloutMemory, type Memory } from './memory';
export { chooseAction } from './policy';

export const bot: BotStrategy = {
  id: 'uno-local',
  version: '1.1.0',
  gameId: 'uno',
  rulesVersion: RULES_VERSION,
  difficulties: ['default', 'doubao', 'juewu', 'mischief'],
  model: {
    difficulties: ['juewu'],
    supportsMatch(seatCount, setup) {
      const options = setup as UnoSetup | undefined;
      return (
        seatCount === unoPilotMatch.seatCount &&
        options?.drawPenaltyStacking ===
          unoPilotMatch.setup.drawPenaltyStacking &&
        options?.catchUnoDelayMs === unoPilotMatch.setup.catchUnoDelayMs
      );
    },
    validate: validateUnoRuntimeModel,
  },
  validateMemory: (input) => validMemory(input) as JsonValue,
  observe({ view, memory, seatId, difficulty }) {
    const projection = view as UnoView;
    if (projection.self?.seatId !== seatId)
      throw new Error('UNO 策略观察座位不一致。');
    return observe(projection, memory, difficulty) as JsonValue;
  },
  async decide({
    view: inputView,
    actions,
    decision,
    memory,
    difficulty = 'default',
    model,
    random,
    signal,
  }) {
    const view = inputView as UnoView;
    if (view.self?.seatId !== decision.seatId)
      throw new Error('UNO 策略决策身份不一致。');
    const m = observe(view, memory, difficulty);
    const authorized = actions as Action[];
    const baseline = chooseAction(
      view,
      authorized,
      m,
      difficulty,
      signal,
      random,
    );
    if (model === undefined)
      return { action: baseline, memory: m as JsonValue };
    if (difficulty !== 'juewu')
      throw new Error('UNO learning model requires the Juewu seat');
    const learned = readUnoRuntimeModel(model);
    const search = searchUnoPlays(
      view,
      authorized,
      m,
      random,
      signal,
      learned.scoring,
      {
        samples: learned.samples,
        maxRuleSteps: unoSearchRuleSteps(learned.samples),
      },
    );
    const chosen = learned.correction
      ? unoCorrectedBest(search, view, m, learned.correction, learned.samples)
      : unoSearchBest(search.candidates);
    return { action: chosen?.action ?? baseline, memory: m as JsonValue };
  },
};
