import { createInterface } from 'node:readline';
import { episode, MatchStepLimit } from './rl-rollout';

// A private offline pipe transports authorized feature vectors and terminal rewards.
for await (const line of createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
})) {
  try {
    console.log(JSON.stringify(await episode(JSON.parse(line))));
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
