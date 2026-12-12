import { createHash } from 'node:crypto';
import { bot, decideOriginal } from '../../../games/pokemon-encounters/bot';
import { RandomSource } from '../../../packages/platform-core/src/random';
import type { BotStrategy } from '../../../packages/game-sdk/src/index';
import { originalScoredChoice } from './rl-original-horizon';

type Input = Parameters<BotStrategy['decide']>[0];
type Choice = Awaited<ReturnType<typeof originalScoredChoice>>;

/** Cache only original Pokémon's deterministic teacher inside one offline comparison. */
export function originalOpeningSearch() {
  const entries = new Map<
    string,
    { payload: string; randomAfter: number; bytes: number }
  >();
  const bytesLimit = 16 * 1024 * 1024;
  let bytes = 0,
    hits = 0,
    misses = 0,
    peakBytes = 0;
  async function choose(input: Input, ranked: boolean): Promise<Choice> {
    input.signal.throwIfAborted();
    const phase = (input.view as { phase: string }).phase;
    const needsRanking = ranked && (phase === 'draw' || phase === 'place');
    const evaluate = async () =>
      needsRanking
        ? originalScoredChoice(input)
        : { reference: await decideOriginal(input), roots: [] };
    const { random } = input;
    if (!(random instanceof RandomSource)) return evaluate();
    const key = createHash('sha256')
      .update(
        JSON.stringify([
          bot.id,
          bot.version,
          needsRanking,
          input.difficulty,
          random.state,
          input.decision,
          input.view,
          input.actions,
          input.memory,
        ]),
      )
      .digest('hex');
    const saved = entries.get(key);
    if (saved) {
      const result = JSON.parse(saved.payload) as Choice;
      random.state = saved.randomAfter;
      hits++;
      return result;
    }
    misses++;
    const result = await evaluate();
    input.signal.throwIfAborted();
    const payload = JSON.stringify(result);
    const size = 2 * (payload.length + key.length);
    if (size <= bytesLimit) {
      while (bytes + size > bytesLimit || entries.size >= 4096) {
        const [oldest, item] = entries.entries().next().value!;
        bytes -= item.bytes;
        entries.delete(oldest);
      }
      entries.set(key, { payload, randomAfter: random.state, bytes: size });
      bytes += size;
      peakBytes = Math.max(bytes, peakBytes);
    }
    return result;
  }
  const strategy: BotStrategy = {
    ...bot,
    async decide(input) {
      return (await choose(input, false)).reference;
    },
  };
  return {
    strategy,
    ranked: (input: Input) => choose(input, true),
    stats: () => ({ hits, misses, bytes, peakBytes }),
  };
}
