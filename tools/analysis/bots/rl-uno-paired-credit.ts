import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type {
  BotStrategy,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { bot, type Memory } from '../../../games/uno/bot';
import { loadUnoLeafScorer } from '../../../games/uno/bot/calibration';
import type { UnoSearchResult } from '../../../games/uno/bot/search';
import type { Action, UnoView } from '../../../games/uno/types';
import { sampleUnoContinuations } from './uno-samples';
import reference from './uno-rl-baseline.json';

const scorer = loadUnoLeafScorer(reference.calibration);

/** Recreate B's actual hidden-world sample from the acting seat's authorized input. */
export function prepareUnoReturnPair(
  input: Parameters<BotStrategy['decide']>[0],
  opening: number,
  strategySeed: number | undefined,
  search: UnoSearchResult | undefined,
  baseline: JsonValue,
  alternative: JsonValue,
) {
  if (
    !search ||
    strategySeed === undefined ||
    search.candidates.some((c) => c.paired?.length !== search.samples)
  )
    throw Error('Missing original UNO paired sample or strategy RNG');
  const baselineIndex = search.candidates.findIndex((c) =>
    isDeepStrictEqual(c.action, baseline),
  );
  const alternativeIndex = search.candidates.findIndex((c) =>
    isDeepStrictEqual(c.action, alternative),
  );
  if (
    alternativeIndex < 0 ||
    baselineIndex < 0 ||
    alternativeIndex === baselineIndex
  )
    throw Error('Unknown pair of UNO search actions');
  return async () => {
    const random = new RandomSource(strategySeed);
    const observed = await bot.decide({ ...input, random });
    // The incumbent may have consumed strategy randomness before the search.
    const seed = random.state;
    const sample = sampleUnoContinuations(
      {
        seed: opening,
        id: input.decision.id,
        view: input.view as UnoView,
        actions: input.actions as Action[],
        memory: observed.memory as Memory,
      },
      {
        hypotheses: 32,
        labelHypotheses: 8,
        continuations: 1,
        maxSteps: 4096,
        seed,
        onlyCandidates: [baselineIndex, alternativeIndex],
        pairedScores: true,
        reference: 'shared-rounds',
      },
      scorer,
      () => input.signal.throwIfAborted(),
    );
    if (
      search.samples !== sample.short.samples ||
      search.ruleSteps !== sample.short.ruleSteps ||
      !isDeepStrictEqual(search.candidates, sample.short.candidates)
    )
      throw Error(
        'UNO continuation worlds did not reproduce the frozen search',
      );
    const pairs = sample.outcomes.map(
      (row) => [row[baselineIndex]!, row[alternativeIndex]!] as const,
    );
    if (!pairs.length || pairs.length !== Math.min(8, search.samples))
      throw Error('Missing paired UNO worlds');
    const gap =
      search.candidates[alternativeIndex]!.winProbability -
      search.candidates[baselineIndex]!.winProbability;
    return {
      seed,
      focus: input.decision.seatId,
      baseline: baselineIndex,
      alternative: alternativeIndex,
      gap,
      pairs,
      shortDigest: createHash('sha256')
        .update(JSON.stringify(search.candidates))
        .digest('hex'),
    };
  };
}
