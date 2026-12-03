import type { BotDifficulty, BotStrategy, JsonValue } from '@tablemax/game-sdk';

export function botDifficultiesForMatch(
  strategy: BotStrategy,
  seatCount: number,
  setup: JsonValue | undefined,
): readonly BotDifficulty[] {
  const levels = strategy.difficulties ?? ['default'];
  return levels.filter(
    (level) => strategy.supportsDifficulty?.(level, seatCount, setup) ?? true,
  );
}
