import { createHash } from 'node:crypto';
import type { BotDifficulty, BotStrategy, JsonValue } from '@tablemax/game-sdk';
import type { LoadedGame } from './game-registry';
import type { BotData } from './model';
import { requireThat } from './errors';
import { botDifficultiesForMatch } from './bot-difficulty';

export interface BotModelBinding {
  gameId: string;
  variantId?: string;
  releaseRef: string;
  rulesVersion: string;
  strategyId: string;
  strategyVersion: string;
  difficulty: BotDifficulty;
}

export interface BotModelProvider {
  active(binding: BotModelBinding): string | undefined;
  load(binding: BotModelBinding, ref: string): JsonValue;
}

function canonicalJson(value: JsonValue): string {
  if (Array.isArray(value))
    return '[' + value.map(canonicalJson).join(',') + ']';
  if (value && typeof value === 'object') {
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((key) => JSON.stringify(key) + ':' + canonicalJson(value[key]!))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value);
}

export function botModelDigest(model: JsonValue): string {
  return createHash('sha256').update(canonicalJson(model)).digest('hex');
}

export function requiredBotModelDigest(
  strategy: BotStrategy,
  difficulty: BotDifficulty,
): string | undefined {
  return strategy.model?.difficulties.includes(difficulty)
    ? strategy.model.requiredDigest
    : undefined;
}

export function botModelBinding(
  game: LoadedGame | null,
  difficulty: BotDifficulty,
): BotModelBinding | undefined {
  if (!game?.releaseRef || !game.bot.model?.difficulties.includes(difficulty))
    return undefined;
  return {
    gameId: game.rules.manifest.id,
    ...(game.variantId === undefined ? {} : { variantId: game.variantId }),
    releaseRef: game.releaseRef,
    rulesVersion: game.rules.manifest.rulesVersion,
    strategyId: game.bot.id,
    strategyVersion: game.bot.version,
    difficulty,
  };
}

export function resolveBotModel(
  provider: BotModelProvider | undefined,
  game: LoadedGame | null,
  data: BotData,
): JsonValue | undefined {
  const difficulty = data.difficulty ?? 'default';
  if (game && requiredBotModelDigest(game.bot, difficulty))
    requireThat(data.modelRef !== undefined, 'missing-bot-model');
  if (data.modelRef === undefined) return undefined;
  const binding = botModelBinding(game, difficulty);
  requireThat(provider && binding && game?.bot.model, 'missing-bot-model');
  requireThat(
    data.id === binding.strategyId && data.version === binding.strategyVersion,
    'incompatible-bot-model',
  );
  return loadValidatedModel(provider, binding, game.bot.model, data.modelRef);
}

function loadValidatedModel(
  provider: BotModelProvider,
  binding: BotModelBinding,
  strategyModel: NonNullable<BotStrategy['model']>,
  ref: string,
): JsonValue {
  const model = provider.load(binding, ref);
  try {
    if (
      strategyModel.requiredDigest &&
      botModelDigest(model) !== strategyModel.requiredDigest
    )
      throw new Error('Model differs from its qualified digest');
    return strategyModel.validate(model);
  } catch {
    throw new Error('incompatible-bot-model');
  }
}

export function botOptionsForNewMatch(
  game: LoadedGame,
  provider: BotModelProvider | undefined,
  seatCount: number,
  setup: JsonValue | undefined,
) {
  const requiredRefs = new Map<BotDifficulty, string>();
  const model = game.bot.model;
  const levels = botDifficultiesForMatch(game.bot, seatCount, setup).filter(
    (level) => {
      if (!model || !requiredBotModelDigest(game.bot, level)) return true;
      if (!provider || model.supportsMatch?.(seatCount, setup) === false)
        return false;
      const binding = botModelBinding(game, level);
      if (!binding) return false;
      try {
        const ref = provider.active(binding);
        if (!ref) return false;
        loadValidatedModel(provider, binding, model, ref);
        requiredRefs.set(level, ref);
        return true;
      } catch {
        return false;
      }
    },
  );
  return { levels, requiredRefs };
}
