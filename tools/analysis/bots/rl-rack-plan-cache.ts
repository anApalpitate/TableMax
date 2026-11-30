import { createHash } from 'node:crypto';
import {
  planTurn,
  searchRackTurn,
  type TurnPlan,
} from '../../../games/rummikub/bot/planner';
import type { PlayAction } from '../../../games/rummikub/types';

/** One synthetic opening and its counterfactual branches share deterministic search work. */
export function rackBranchPlanner() {
  const entries = new Map<string, { json: string; bytes: number }>();
  const limit = 8 * 1024 * 1024;
  let bytes = 0,
    hits = 0,
    misses = 0,
    peakBytes = 0;
  const search: typeof searchRackTurn = (
    view,
    difficulty,
    signal,
    onImprovement,
  ) => {
    signal?.throwIfAborted();
    const { phase, turnSeat, self, table } = view;
    const key = createHash('sha256')
      .update(JSON.stringify([difficulty, phase, turnSeat, self, table]))
      .digest('hex');
    const saved = entries.get(key);
    if (saved) {
      hits++;
      const { result, improvements } = JSON.parse(saved.json) as {
        result: TurnPlan;
        improvements: PlayAction[];
      };
      if (onImprovement)
        for (const action of improvements) onImprovement(action);
      signal?.throwIfAborted();
      return result;
    }
    misses++;
    const improvements: PlayAction[] = [];
    const result = searchRackTurn(view, difficulty, signal, (action) => {
      improvements.push(action);
      onImprovement?.(action);
    });
    const json = JSON.stringify({ result, improvements });
    const size = Buffer.byteLength(json) + key.length;
    if (size <= limit) {
      while (bytes + size > limit || entries.size >= 1024) {
        const [oldest, entry] = entries.entries().next().value!;
        bytes -= entry.bytes;
        entries.delete(oldest);
      }
      entries.set(key, { json, bytes: size });
      bytes += size;
      peakBytes = Math.max(peakBytes, bytes);
    }
    return result;
  };
  return {
    plan: ((view, difficulty, signal, onImprovement) =>
      planTurn(
        view,
        difficulty,
        signal,
        onImprovement,
        search,
      )) satisfies typeof planTurn,
    stats: () => ({ hits, misses, peakBytes, entries: entries.size }),
  };
}
