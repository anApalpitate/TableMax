import { createInterface } from 'node:readline';
import { episode, MatchStepLimit } from './rl-rollout';
import { rackBranchPlanner } from './rl-rack-plan-cache';
import { originalOpeningSearch } from './rl-original-search-cache';
import { unoOpeningSearch } from './rl-uno-search-cache';
import { expansionReplayMemo } from './rl-expansion-clock';

// A private offline pipe transports authorized feature vectors and terminal rewards.
let opening: number | undefined;
let planner: ReturnType<typeof rackBranchPlanner> | undefined;
const shareComparisonSearch = process.argv.includes(
  '--comparison-search-cache',
);
let comparisonKey: string | undefined;
let comparisonCache: Parameters<typeof episode>[3];
for await (const line of createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
})) {
  try {
    const request = JSON.parse(line);
    if (request.sharedRackPlanning && request.game === 'rummikub') {
      if (opening !== request.seed || !planner) planner = rackBranchPlanner();
      opening = request.seed;
    } else {
      opening = undefined;
      planner = undefined;
    }
    if (shareComparisonSearch) {
      const key = JSON.stringify([
        request.game,
        request.seed,
        request.pool,
        request.block,
      ]);
      if (key !== comparisonKey) {
        if (request.game === 'uno')
          comparisonCache = { uno: unoOpeningSearch() };
        else if (request.game === 'pokemon-original')
          comparisonCache = { original: originalOpeningSearch() };
        else if (
          request.game === 'pokemon-expansion' &&
          request.expansionTiming
        )
          comparisonCache = { expansion: expansionReplayMemo() };
        else throw Error('Unsupported comparison cache game');
        comparisonKey = key;
      }
    }
    console.log(
      JSON.stringify(
        await episode(request, undefined, planner, comparisonCache),
      ),
    );
  } catch (error) {
    console.log(
      JSON.stringify({
        error: String(error),
        stack: (error as Error).stack,
        ...(error instanceof MatchStepLimit
          ? { stepLimit: { seed: error.seed, steps: error.steps } }
          : {}),
      }),
    );
  }
}
