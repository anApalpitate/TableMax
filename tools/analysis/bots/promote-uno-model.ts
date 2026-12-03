import { parseArgs, isDeepStrictEqual } from 'node:util';
import { LocalBotModels } from '../../../apps/server/src/local-bot-models';
import {
  loadUnoCorrectionRelease,
  readUnoReview,
  reviewUnoCorrection,
} from './uno-correction-release';
import { isCurrentUnoPilot } from './uno-pilot';

const { values } = parseArgs({
  options: {
    'data-dir': { type: 'string' },
    candidate: { type: 'string' },
    'installation-proof': { type: 'string' },
    'verification-dir': { type: 'string' },
    calibration: { type: 'string' },
    correction: { type: 'string' },
    comparison: { type: 'string' },
    'runtime-proof': { type: 'string' },
    deactivate: { type: 'string' },
  },
});

function required(name: keyof typeof values) {
  const path = values[name];
  if (!path) throw new Error('Provide --' + name);
  return path;
}

if (values.deactivate) {
  new LocalBotModels(required('data-dir')).deactivate(values.deactivate);
  console.log(JSON.stringify({ deactivated: values.deactivate }));
} else {
  const review = await reviewUnoCorrection({
    calibration: required('calibration'),
    correction: required('correction'),
    comparison: required('comparison'),
  });
  const { value: proof, sha256 } = await readUnoReview(
    required('runtime-proof'),
  );
  if (
    proof?.type !== 'uno-model-worker-acceptance' ||
    proof.result !== 'passed' ||
    !isCurrentUnoPilot(proof.pilot) ||
    Object.entries(review.digests).some(
      ([key, digest]) => proof[key] !== digest,
    ) ||
    [
      'installerSha256',
      'installationProofSha256',
      'workerSha256',
      'preinstalledMappingSha256',
    ].some(
      (key) =>
        typeof proof[key] !== 'string' || !/^[a-f0-9]{64}$/.test(proof[key]),
    ) ||
    proof.workerOldGenerationMiB !== 32 ||
    !Number.isFinite(proof.maxDecisionMs) ||
    proof.maxDecisionMs <= 0 ||
    proof.maxDecisionMs >= 2000 ||
    proof.failures !== 0 ||
    [
      'restart',
      'rollback',
      'persistence',
      'cancellation',
      'tamper',
      'keyPositions',
      'builtInBaseline',
    ].some((key) => proof[key] !== 'passed')
  ) {
    throw new Error(
      'The signed Worker, recovery and built-in B evidence did not pass',
    );
  }
  const release = await loadUnoCorrectionRelease({
    candidate: required('candidate'),
    installationProof: required('installation-proof'),
    verificationDir: required('verification-dir'),
    dataDir: required('data-dir'),
  });
  if (
    !isDeepStrictEqual(proof.binding, release.binding) ||
    proof.preinstalledMappingSha256 !== release.runtime.mappingSha256 ||
    proof.installerSha256 !== release.runtime.installerSha256 ||
    proof.installationProofSha256 !== release.runtime.installationProofSha256 ||
    proof.workerSha256 !== release.runtime.workerSha256
  ) {
    throw new Error(
      'The UNO Worker review does not match the accepted installer and strategy',
    );
  }
  const model = release.game.bot.model!.validate({
    ...review.baseline,
    correction: review.correction,
  });
  const modelRef = new LocalBotModels(release.data!).promote({
    version: 1,
    binding: release.binding,
    reviews: {
      calibration: review.digests.calibrationReportSha256,
      comparison: review.digests.comparisonDigest,
      runtime: sha256,
    },
    model,
  });
  console.log(
    JSON.stringify({
      modelRef,
      binding: release.binding,
      installerSha256: release.runtime.installerSha256,
      installerBytes: release.runtime.installerBytes,
    }),
  );
}
