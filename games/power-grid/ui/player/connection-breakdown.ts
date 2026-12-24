import { GERMANY_EDGES } from '../../data/germany';
import type { CityOption } from '../../types';

const edges = new Map(
  GERMANY_EDGES.flatMap(({ from, to, cost }) => [
    [from + ':' + to, cost] as const,
    [to + ':' + from, cost] as const,
  ]),
);

/** Explain the path supplied in the authorized quote. Never choose a route
 * or turn partial edge data into a new price. Free links are valid. */
export function connectionBreakdown(option: CityOption) {
  const segments: { from: string; to: string; cost: number }[] = [];
  if (option.path.at(-1) !== option.cityId) return null;
  let sum = 0;
  for (let i = 1; i < option.path.length; i++) {
    const from = option.path[i - 1]!,
      to = option.path[i]!;
    const cost = edges.get(from + ':' + to);
    if (cost === undefined) return null;
    sum += cost;
    segments.push({ from, to, cost });
  }
  return sum === option.connectionCost ? segments : null;
}
