import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { readTrusted } from './accepted-bot-runtime.mjs';
import {
  loadUnoCorrectionRelease,
  reviewUnoCorrection,
} from './uno-correction-release';
import { unoPilotEvidence } from './uno-pilot';
import { verifyUnoWorker } from './uno-worker-verification';

const { values } = parseArgs({
  options: {
    candidate: { type: 'string' },
    'installation-proof': { type: 'string' },
    'verification-dir': { type: 'string' },
    calibration: { type: 'string' },
    correction: { type: 'string' },
    comparison: { type: 'string' },
  },
});

function required(name: keyof typeof values) {
  const path = values[name];
  if (!path) throw new Error('Provide --' + name);
  return path;
}

const review = await reviewUnoCorrection({
  calibration: required('calibration'),
  correction: required('correction'),
  comparison: required('comparison'),
});
const release = await loadUnoCorrectionRelease({
  candidate: required('candidate'),
  installationProof: required('installation-proof'),
  verificationDir: required('verification-dir'),
});
const evidence = await verifyUnoWorker({
  game: release.game,
  workerPath: release.worker,
  botEntry: release.botEntry,
  scratch: release.scratch,
  baseline: review.baseline,
  candidate: { ...review.baseline, correction: review.correction },
  calibrationDigest: review.digests.calibrationDigest,
  comparisonDigest: review.digests.comparisonDigest,
  checkBuiltInBaseline: true,
});
const hashFile = async (path: string) =>
  createHash('sha256')
    .update(await readTrusted(path))
    .digest('hex');
assert.equal(await hashFile(release.worker), release.runtime.workerSha256);
assert.equal(
  await hashFile(
    join(release.runtime.root, 'preinstalled-games', 'bootstrap.json'),
  ),
  release.runtime.mappingSha256,
);

console.log(
  JSON.stringify(
    {
      type: 'uno-model-worker-acceptance',
      pilot: unoPilotEvidence,
      ...evidence,
      ...review.digests,
      installerSha256: release.runtime.installerSha256,
      installationProofSha256: release.runtime.installationProofSha256,
      preinstalledMappingSha256: release.runtime.mappingSha256,
      workerSha256: release.runtime.workerSha256,
      host: {
        node: process.version,
        platform: process.platform,
        arch: process.arch,
      },
    },
    null,
    2,
  ),
);
