import { createInterface } from 'node:readline';
import { episode, MatchStepLimit } from './rl-rollout';
import { rackBranchPlanner } from './rl-rack-plan-cache';

// A private offline pipe transports authorized feature vectors and terminal rewards.
let opening: number | undefined;
let planner: ReturnType<typeof rackBranchPlanner> | undefined;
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
    console.log(JSON.stringify(await episode(request, undefined, planner)));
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
