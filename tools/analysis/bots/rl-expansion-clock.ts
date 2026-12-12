import { createHash } from 'node:crypto';
import { deserialize, serialize } from 'node:v8';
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

type Ranked = Parameters<NonNullable<Parameters<typeof decideExpansion>[3]>>;
type ReplayedDecision = {
  result: Awaited<ReturnType<typeof decideExpansion>>;
  randomAfter: number;
  ranking?: Ranked;
};

/** Keep only decisions already recomputed under an exact saved clock. */
export function expansionReplayMemo() {
  const decisions = new Map<string, Buffer>();
  const limit = 16 * 1024 * 1024;
  let bytes = 0,
    hits = 0;
  return {
    get(key: string): ReplayedDecision | undefined {
      const entry = decisions.get(key);
      if (!entry) return undefined;
      hits++;
      return deserialize(entry) as ReplayedDecision;
    },
    save(key: string, decision: ReplayedDecision) {
      if (decisions.has(key)) return;
      const entry = serialize(decision);
      const size = entry.length + key.length * 2;
      if (size > limit) return;
      while (bytes + size > limit || decisions.size >= 4096) {
        const [oldest, item] = decisions.entries().next().value!;
        bytes -= item.length + oldest.length * 2;
        decisions.delete(oldest);
      }
      decisions.set(key, entry);
      bytes += size;
    },
    stats: () => ({ hits, bytes, decisions: decisions.size }),
  };
}

/** The replay supplies clock readings only. The strategy recomputes the action and consumes its own RNG. */
export function timedExpansionPolicy(
  config: ExpansionTimingMode,
  onRanking?: Parameters<typeof decideExpansion>[3],
  memo?: ReturnType<typeof expansionReplayMemo>,
) {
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
      input.signal.throwIfAborted();
      const replayKey =
        memo && replay
          ? digest([key, replay.output, replay.ticks, !!onRanking])
          : undefined;
      const cached = replayKey ? memo!.get(replayKey) : undefined;
      if (cached && replay) {
        if (
          digest([
            cached.result.action,
            cached.result.memory,
            cached.randomAfter,
          ]) !== replay.output
        )
          throw Error(
            'Cached expansion replay changed the action, memory or RNG',
          );
        if (cached.ranking) onRanking?.(...cached.ranking);
        random.state = cached.randomAfter;
        reused++;
        decisions.push({
          input: key,
          output: replay.output,
          phase: (input.view as { phase: string }).phase,
          difficulty,
          ticks: replay.ticks,
        });
        return cached.result;
      }
      let ranking: Ranked | undefined;
      const ticks: [Point, number][] = [];
      const result = await decideExpansion(
        input,
        undefined,
        (point) => {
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
        },
        replayKey && onRanking
          ? (...args) => {
              ranking = structuredClone(args);
              onRanking(...args);
            }
          : onRanking,
      );
      const output = digest([result.action, result.memory, random.state]);
      if (
        replay &&
        (replay.ticks.length !== ticks.length || replay.output !== output)
      )
        throw Error(
          'Expansion timing replay changed the action, memory or RNG',
        );
      if (replayKey)
        memo!.save(replayKey, {
          result,
          randomAfter: random.state,
          ...(ranking ? { ranking } : {}),
        });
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
