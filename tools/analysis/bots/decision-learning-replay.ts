import { isDeepStrictEqual } from 'node:util';
import type { JsonValue } from '../../../packages/game-sdk/src/index';
import type { Snapshot } from '../../../packages/platform-core/src/model';
import { learningWin, replaceLearningActor } from './decision-learning';
import {
  learningV2Digest,
  reviewLearningV2,
  type LearningV2Fit,
} from './decision-learning-v2';
import {
  learningV2Candidates,
  type LearningInput,
  type LearningV2Pilot,
} from './decision-learning-v2-pilots';
import {
  evaluateBotMatch,
  type EvaluationCheckpoint,
  type EvaluationMatch,
} from './evaluate';
import { linearPrediction } from './fit';

type Departure = {
  checkpoint: EvaluationCheckpoint;
  id: string;
  base: JsonValue;
  action: JsonValue;
};
type Pick = (
  input: LearningInput,
  baseline: JsonValue,
) => JsonValue | undefined;
const changed = (value: JsonValue | undefined) => value !== undefined;

/** Identical action streams share their prefix. Only the offline evaluator can read a full snapshot. */
export async function replayLearningV2(
  match: EvaluationMatch,
  pilot: LearningV2Pilot,
  actor: string,
  fit: LearningV2Fit,
  maxSteps: number,
  controls: boolean,
) {
  const learnedPick: Pick = (input, baseline) => {
    let highest = fit.threshold;
    let action: JsonValue | undefined;
    for (const candidate of learningV2Candidates(pilot, input, baseline) ??
      []) {
      const score = linearPrediction(candidate.features, fit.coefficients);
      if (score > highest) {
        highest = score;
        action = candidate.action;
      }
    }
    return action;
  };
  const controlPick: Pick = (input, baseline) => {
    let highest = 0;
    let action: JsonValue | undefined;
    for (const candidate of learningV2Candidates(pilot, input, baseline) ??
      []) {
      if (candidate.prior > highest) {
        highest = candidate.prior;
        action = candidate.action;
      }
    }
    return action;
  };
  let snapshot: Snapshot | undefined;
  let pending:
    { base: JsonValue; learned?: JsonValue; control?: JsonValue } | undefined;
  let firstWithoutSnapshot = false;
  let learnedDeparture: Departure | undefined;
  let controlDeparture: Departure | undefined;
  // The trace's initial hash is known only after the baseline returns.
  const events: Parameters<
    NonNullable<Parameters<typeof evaluateBotMatch>[1]['onStep']>
  >[0][] = [];
  const observed = replaceLearningActor(match, actor, (input, baseline) => {
    if (
      firstWithoutSnapshot ||
      (learnedDeparture && (!controls || !pilot.hasPrior || controlDeparture))
    )
      return baseline;
    pending = {
      base: baseline,
      learned: learnedDeparture ? undefined : learnedPick(input, baseline),
      control:
        controls && pilot.hasPrior && !controlDeparture
          ? controlPick(input, baseline)
          : undefined,
    };
    return baseline;
  });
  const reference = await evaluateBotMatch(observed, {
    maxSteps,
    onStep(event, takeSnapshot) {
      events.push(event);
      if (pending && (changed(pending.learned) || changed(pending.control))) {
        if (!snapshot || !event.decision) firstWithoutSnapshot = true;
        else {
          const departure = (action: JsonValue): Departure => ({
            checkpoint: {
              version: 1,
              match: '',
              steps: event.number - 1,
              snapshot: snapshot!,
              traceDigest: '',
            },
            id: event.decision!.id,
            base: pending!.base,
            action,
          });
          if (pending.learned !== undefined && !learnedDeparture)
            learnedDeparture = departure(pending.learned);
          if (pending.control !== undefined && !controlDeparture)
            controlDeparture = departure(pending.control);
        }
      }
      pending = undefined;
      if (
        !learnedDeparture ||
        (controls && pilot.hasPrior && !controlDeparture)
      )
        snapshot = takeSnapshot();
    },
  });
  if (firstWithoutSnapshot)
    return reviewLearningV2(match, pilot, actor, fit, maxSteps, controls);
  const baselineWon = learningWin(pilot, reference, actor);
  const prefix = [reference.checkpoint.match];
  for (const event of events)
    prefix.push(learningV2Digest([prefix.at(-1), event]));
  if (prefix.at(-1) !== reference.checkpoint.traceDigest)
    throw new Error('Prefix trace does not match the baseline');
  async function branch(
    departure: Departure | undefined,
    pick: Pick,
    limit: number,
  ) {
    if (!departure)
      return {
        won: baselineWon,
        changes: 0,
        trace: reference.checkpoint.traceDigest,
      };
    let changes = 0;
    const replacement = replaceLearningActor(
      match,
      actor,
      (input, baseline) => {
        if (changes >= limit) return baseline;
        const candidate = pick(input, baseline);
        if (
          changes === 0 &&
          (input.decision.id !== departure.id ||
            !isDeepStrictEqual(baseline, departure.base) ||
            !isDeepStrictEqual(candidate, departure.action))
        )
          throw new Error('Paired replay changed the first decision');
        if (candidate === undefined) return baseline;
        changes++;
        return candidate;
      },
    );
    const result = await evaluateBotMatch(replacement, {
      maxSteps,
      checkpoint: {
        ...departure.checkpoint,
        match: reference.checkpoint.match,
        traceDigest: prefix[departure.checkpoint.steps]!,
      },
    });
    if (!changes)
      throw new Error('Paired replay did not execute the selected decision');
    return {
      won: learningWin(pilot, result, actor),
      changes,
      trace: result.checkpoint.traceDigest,
    };
  }
  const candidate = await branch(learnedDeparture, learnedPick, fit.limit);
  const control = await branch(controlDeparture, controlPick, fit.limit);
  const first =
    controls && learnedDeparture
      ? candidate.changes === 1
        ? candidate
        : await branch(learnedDeparture, learnedPick, 1)
      : null;
  return {
    baselineWon,
    controlWon: control.won,
    candidateWon: candidate.won,
    interventions: candidate.changes,
    controlInterventions: control.changes,
    firstChangeGain: first ? first.won - baselineWon : null,
    baselineTrace: reference.checkpoint.traceDigest,
    candidateTrace: candidate.trace,
  };
}
