import { searchUnoPlays } from '../../../games/uno/bot/search';
import { RandomSource } from '../../../packages/platform-core/src/random';

/** Share the deterministic bounded search across arms of one synthetic opening. */
export function unoOpeningSearch() {
  const entries = new Map<
    string,
    { result: string; randomAfter: number; bytes: number }
  >();
  const limit = 8 * 1024 * 1024;
  let bytes = 0,
    peakBytes = 0,
    hits = 0,
    misses = 0;
  return {
    forCalibration(digest: string): typeof searchUnoPlays {
      return (view, actions, memory, random, signal, score, options) => {
        if (
          !(random instanceof RandomSource) ||
          options?.onHypothesis ||
          view.phase !== 'playing' ||
          view.stage !== 'turn' ||
          !view.self ||
          view.turnSeat !== view.self.seatId ||
          view.unoWindow ||
          view.drawFour ||
          view.drawPenalty ||
          view.self.hand.length < 2
        )
          return searchUnoPlays(
            view,
            actions,
            memory,
            random,
            signal,
            score,
            options,
          );
        signal.throwIfAborted();
        const key = JSON.stringify([
          digest,
          options?.samples,
          options?.maxRuleSteps,
          !!options?.pairedScores,
          random.state,
          view,
          memory,
          actions,
        ]);
        const cached = entries.get(key);
        if (cached) {
          hits++;
          const result = JSON.parse(cached.result) as ReturnType<
            typeof searchUnoPlays
          >;
          random.state = cached.randomAfter;
          return result;
        }
        misses++;
        const result = searchUnoPlays(
          view,
          actions,
          memory,
          random,
          signal,
          score,
          options,
        );
        signal.throwIfAborted();
        const encoded = JSON.stringify(result);
        const size = 2 * (key.length + encoded.length);
        if (size <= limit) {
          while (size + bytes > limit || entries.size >= 2048) {
            const [oldest, value] = entries.entries().next().value!;
            bytes -= value.bytes;
            entries.delete(oldest);
          }
          entries.set(key, {
            result: encoded,
            randomAfter: random.state,
            bytes: size,
          });
          bytes += size;
          peakBytes = Math.max(peakBytes, bytes);
        }
        return result;
      };
    },
    stats: () => ({ hits, misses, peakBytes, entries: entries.size }),
  };
}
