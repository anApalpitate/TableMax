import assert from 'node:assert/strict';
import { test } from 'vitest';
import type {
  BotStrategy,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import {
  botModelBinding,
  botModelDigest,
} from '../../../packages/platform-core/src/bot-model';
import { rules } from '../../../games/ra/rules';
import { qualifiedModelEnvelope } from '../../../tools/analysis/bots/promote-qualified-bot-model';

const candidate = { weights: [0, 1] };
const mapping = 'a'.repeat(64);
const calibration = 'b'.repeat(64);
const comparison = 'c'.repeat(64);
const runtime = 'd'.repeat(64);
const worker = 'f'.repeat(64);
const bot: BotStrategy = {
  id: 'tested-ra-model',
  gameId: rules.manifest.id,
  version: '1.3.0',
  rulesVersion: rules.manifest.rulesVersion,
  difficulties: ['default', 'juewu'],
  supportsDifficulty: (_level, seats) => seats === 4,
  model: {
    difficulties: ['juewu'],
    requiredDigest: botModelDigest(candidate),
    supportsMatch: (seats, setup) =>
      seats === 4 && JSON.stringify(setup) === '{"publicScoring":false}',
    validate: (model) => model as JsonValue,
  },
  validateMemory: () => null,
  decide: async () => ({ action: null, memory: null }),
};
const game = { rules, bot, releaseRef: 'e'.repeat(64) };
const binding = botModelBinding(game, 'juewu')!;
const proof = {
  type: 'qualified-bot-signed-runtime',
  version: 1,
  result: 'passed',
  binding,
  seatCount: 4,
  setup: { publicScoring: false },
  modelSha256: botModelDigest(candidate),
  workerSha256: worker,
  workerOldGenerationMiB: 32,
  maxDecisionMs: 250,
  preinstalledMappingSha256: mapping,
  comparisonSha256: comparison,
  calibrationSha256: calibration,
  checks: {
    registration: true,
    newMatchBinding: true,
    worker: true,
    rollback: true,
    sqliteRestore: true,
    replay: true,
    deactivation: true,
  },
};
const reports = { proof, comparison, calibration, runtime, worker };

test('retains the exact reviewed model for the selected signed release', () => {
  assert.deepEqual(qualifiedModelEnvelope(game, mapping, candidate, reports), {
    version: 1,
    binding,
    model: candidate,
    reviews: { comparison, calibration, runtime },
  });
});

test('rejects changed signed identities and well-formed weights with the wrong digest', () => {
  assert.throws(
    () => qualifiedModelEnvelope(game, '0'.repeat(64), candidate, reports),
    /current signed release/,
  );
  assert.throws(
    () =>
      qualifiedModelEnvelope(
        { ...game, releaseRef: '0'.repeat(64) },
        mapping,
        candidate,
        reports,
      ),
    /current signed release/,
  );
  const different = { weights: [1, 0] };
  assert.throws(
    () =>
      qualifiedModelEnvelope(game, mapping, different, {
        ...reports,
        proof: { ...proof, modelSha256: botModelDigest(different) },
      }),
    /exact model/,
  );
});

test('rejects an unsupported setup, wrong inputs, or incomplete replay evidence', () => {
  assert.throws(
    () =>
      qualifiedModelEnvelope(game, mapping, candidate, {
        ...reports,
        proof: { ...proof, setup: { publicScoring: true } },
      }),
    /unsupported match configuration/,
  );
  assert.throws(
    () =>
      qualifiedModelEnvelope(game, mapping, candidate, {
        ...reports,
        proof: { ...proof, seatCount: 3 },
      }),
    /unsupported match configuration/,
  );
  assert.throws(
    () =>
      qualifiedModelEnvelope(game, mapping, candidate, {
        ...reports,
        comparison: '0'.repeat(64),
      }),
    /input reports have changed/,
  );
  assert.throws(
    () =>
      qualifiedModelEnvelope(game, mapping, candidate, {
        ...reports,
        worker: '0'.repeat(64),
      }),
    /input reports have changed/,
  );
  assert.throws(() =>
    qualifiedModelEnvelope(game, mapping, candidate, {
      ...reports,
      proof: { ...proof, checks: { ...proof.checks, replay: false } },
    }),
  );
});
