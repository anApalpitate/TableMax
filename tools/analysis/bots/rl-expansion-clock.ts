import { createHash } from 'node:crypto';
import type { BotStrategy } from '../../../packages/game-sdk/src/index';
import { RandomSource } from '../../../packages/platform-core/src/random';
import {
  bot,
  decideExpansion,
} from '../../../games/pokemon-encounters/expansion/bot';
import type { ExpansionClock } from '../../../games/pokemon-encounters/expansion/bot/strategy';

type Point = Parameters<ExpansionClock>[0];
export interface ExpansionTiming {
  input: string;
  output: string;
  difficulty: string;
  phase: string;
  ticks: [Point, number][];
}
export type ExpansionTimingMode =
  | { mode: 'record' }
  | { mode: 'replay' | 'paired'; decisions: readonly ExpansionTiming[] };

const digest = (values: unknown) =>
  createHash('sha256').update(JSON.stringify(values)).digest('hex');

/** The replay supplies clock readings only. The strategy recomputes the action and consumes its own RNG. */
export function timedExpansionPolicy(config: ExpansionTimingMode) {
  const decisions: ExpansionTiming[] = [];
  let reused = 0;
  const strategy: BotStrategy = {
    ...bot,
    async decide(input) {
      const { random, difficulty = 'default' } = input;
      if (!(random instanceof RandomSource))
        throw Error('Expected the evaluator strategy RNG');
      const key = digest([
        bot.id,
        bot.version,
        input.decision,
        input.view,
        input.actions,
        input.memory,
        difficulty,
        random.state,
      ]);
      const saved =
        config.mode === 'record'
          ? undefined
          : config.decisions[decisions.length];
      const replay = saved?.input === key ? saved : undefined;
      if (config.mode === 'replay' && !replay)
        throw Error('Expansion replay input mismatch');
      const ticks: [Point, number][] = [];
      const result = await decideExpansion(input, undefined, (point) => {
        const entry = replay?.ticks[ticks.length];
        if (
          replay &&
          (!entry || entry[0] !== point || !Number.isFinite(entry[1]))
        )
          throw Error(
            'Expansion replay reached a different search budget check',
          );
        const time = entry?.[1] ?? performance.now();
        ticks.push([point, time]);
        return time;
      });
      const output = digest([result.action, result.memory, random.state]);
      if (
        replay &&
        (replay.ticks.length !== ticks.length || replay.output !== output)
      )
        throw Error(
          'Expansion timing replay changed the action, memory or RNG',
        );
      if (replay) reused++;
      decisions.push({
        input: key,
        output,
        phase: (input.view as { phase: string }).phase,
        difficulty,
        ticks,
      });
      return result;
    },
  };
  return {
    strategy,
    finish() {
      if (
        config.mode === 'replay' &&
        decisions.length !== config.decisions.length
      )
        throw Error('Expansion replay did not consume the complete match');
      return { decisions, reused };
    },
  };
}
