import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { bot } from '../../../games/power-grid/bot/production';
import { rules } from '../../../games/power-grid/rules';
import type { Action, PowerGridView } from '../../../games/power-grid/types';
import type { BotStrategy } from '../../../packages/game-sdk/src/index';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
import {
  evaluateBotMatch,
  type EvaluationCheckpoint,
  type EvaluationMatch,
  type EvaluationStep,
} from './evaluate';
import { gridSupplyCandidate } from './grid-supply-candidate';

type Input = Parameters<BotStrategy['decide']>[0];
type Difficulty = 'default' | 'doubao';

export async function collectGridSupplyPair({
  seed,
  seat,
  opponents,
}: {
  seed: number;
  seat: number;
  opponents: readonly Difficulty[];
}) {
  if (
    !Number.isInteger(seat) ||
    seat < 0 ||
    seat >= 4 ||
    opponents.length !== 3 ||
    opponents.some((level) => level !== 'default' && level !== 'doubao')
  )
    throw new Error(
      'Expected a zero-based focal seat and three current opponent levels',
    );

  const focalId = `seat-${seat + 1}`;
  const opening = {
    seed,
    seat,
    opponents,
    strategy: `${bot.id}@${bot.version}`,
  };
  const maxSteps = 25_000;
  const originalActions = createHash('sha256');
  let snapshot: (() => EvaluationCheckpoint) | undefined;
  let candidate:
    | {
        decision: string;
        reference: Input['actions'][number];
        choice: NonNullable<ReturnType<typeof gridSupplyCandidate>>;
        checkpoint: EvaluationCheckpoint;
        prefix: ReturnType<typeof createHash>;
      }
    | undefined;
  const match = (decide: BotStrategy['decide']): EvaluationMatch => ({
    rules,
    seed,
    seats: Array.from({ length: 4 }, (_, index) => {
      const offset = (index - seat + 4) % 4;
      return {
        id: `seat-${index + 1}`,
        difficulty: offset === 0 ? 'doubao' : opponents[offset - 1]!,
        strategy: offset === 0 ? { ...bot, decide } : bot,
      };
    }),
  });
  const update = (trace: ReturnType<typeof createHash>, step: EvaluationStep) =>
    trace.update(JSON.stringify(step)).update('\n');
  const settle = (
    result: Awaited<ReturnType<typeof evaluateBotMatch>>,
    trace: ReturnType<typeof createHash>,
  ) => {
    assert.equal(result.outcome, 'ended', 'Supply pair did not settle');
    return {
      trace: trace.digest('hex'),
      digest: result.checkpoint.traceDigest,
      won: (result.publicResult as PowerGridView).winners.includes(focalId),
      steps: result.checkpoint.steps,
    };
  };
  const played = await evaluateBotMatch(
    match(async (input) => {
      const reference = await bot.decide(input);
      if (!candidate) {
        const choice = gridSupplyCandidate(input, reference.action as Action);
        if (choice && snapshot)
          candidate = {
            decision: input.decision.id,
            reference: reference.action,
            choice,
            checkpoint: snapshot(),
            prefix: originalActions.copy(),
          };
      }
      return reference;
    }),
    {
      maxSteps,
      onDecision(decision, checkpoint) {
        if (decision.seatId === focalId) snapshot = checkpoint;
      },
      onStep(step) {
        update(originalActions, step);
      },
    },
  );
  const base = settle(played, originalActions);
  const selected = candidate;
  if (!selected) return { opening, base, pair: null };

  async function replay(point: typeof selected & {}, replace: boolean) {
    const trace = point.prefix.copy();
    let visited = false;
    const result = await evaluateBotMatch(
      match(async (input) => {
        const original = await bot.decide(input);
        if (visited || input.decision.id !== point.decision) return original;
        visited = true;
        assert.deepEqual(original.action, point.reference);
        const authorized = input.actions.find((action) =>
          isDeepStrictEqual(action, point.choice.action),
        );
        assert.ok(
          authorized,
          'Early finish is no longer legal at the saved decision',
        );
        return replace ? { ...original, action: authorized } : original;
      }),
      {
        maxSteps,
        checkpoint: point.checkpoint,
        onStep(step) {
          update(trace, step);
        },
      },
    );
    assert.ok(visited, 'Saved decision was not reached');
    return settle(result, trace);
  }
  assert.deepEqual(
    await replay(selected, false),
    base,
    'Restored reference diverged',
  );
  const branch = await replay(selected, true);
  return {
    opening,
    base,
    pair: {
      decisionId: selected.decision,
      step: selected.checkpoint.steps + 1,
      round: selected.choice.round,
      reference: selected.reference,
      alternative: selected.choice.action,
      obs: selected.choice.obs,
      actions: selected.choice.actions,
      gain: Number(branch.won) - Number(base.won),
      baselineDigest: base.digest,
      branchDigest: branch.digest,
      branch,
    },
  };
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const { values } = parseArgs({
    options: {
      seed: { type: 'string' },
      seat: { type: 'string' },
      opponents: { type: 'string' },
    },
  });
  const sample = await collectGridSupplyPair({
    seed: Number(values.seed),
    seat: Number(values.seat),
    opponents: (values.opponents?.split(',') ?? []) as Difficulty[],
  });
  console.log(JSON.stringify(sample));
}
