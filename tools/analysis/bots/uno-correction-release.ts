import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { createGameRegistry } from '../../../apps/server/src/game-registry';
import { PROJECT_GAME_PUBLIC_KEY } from '../../../apps/server/src/game-packages/project-public-key';
import { PackageStore } from '../../../apps/server/src/game-packages/store';
import { botModelBinding } from '../../../packages/platform-core/src/bot-model';
import { bot as production } from '../../../games/uno/bot/production';
import qualifiedSearch from '../../../games/uno/bot/qualified-search.json';
import { readAcceptedRuntime, readTrusted } from './accepted-bot-runtime.mjs';
import { unoComparisonPasses } from './uno-comparison-plan';
import { matchesUnoCorrectionCalibration } from './uno-correction-provenance';
import { isCurrentUnoPilot, unoPilotEvidence } from './uno-pilot';

const sha = (bytes: Buffer | string) =>
  createHash('sha256').update(bytes).digest('hex');

export async function readUnoReview(path: string) {
  const bytes = await readTrusted(path);
  return { value: JSON.parse(bytes.toString('utf8')), sha256: sha(bytes) };
}

export async function reviewUnoCorrection(paths: {
  calibration: string;
  correction: string;
  comparison: string;
}) {
  const [b, c, paired] = await Promise.all([
    readUnoReview(paths.calibration),
    readUnoReview(paths.correction),
    readUnoReview(paths.comparison),
  ]);
  assert.ok(
    [b, c, paired].every(({ value }) => isCurrentUnoPilot(value?.pilot)) &&
      b.value.type === 'uno-calibration-development' &&
      b.value.evaluation === 'meets-measured-gates' &&
      b.sha256 === qualifiedSearch.reportSha256 &&
      b.value.options?.hypotheses === qualifiedSearch.samples &&
      b.value.calibrationDigest === qualifiedSearch.calibrationDigest &&
      sha(JSON.stringify(b.value.calibration)) ===
        qualifiedSearch.calibrationDigest &&
      matchesUnoCorrectionCalibration(c.value, b.value, b.sha256) &&
      c.value.model?.weight > 0 &&
      paired.value.calibrationDigest === qualifiedSearch.calibrationDigest &&
      paired.value.candidateDigest === sha(JSON.stringify(c.value.model)) &&
      unoComparisonPasses(paired.value, b.sha256, c.sha256),
    'The UNO calibration and paired comparison do not approve this model against the deployed B search',
  );
  return {
    baseline: {
      version: 1,
      samples: qualifiedSearch.samples,
      calibration: b.value.calibration,
      calibrationDigest: qualifiedSearch.calibrationDigest,
    },
    correction: c.value.model,
    digests: {
      calibrationDigest: qualifiedSearch.calibrationDigest,
      calibrationReportSha256: b.sha256,
      candidateDigest: paired.value.candidateDigest as string,
      candidateReportSha256: c.sha256,
      comparisonDigest: paired.sha256,
    },
  };
}

function localDirectory(path: string) {
  const stat = lstatSync(path);
  assert.ok(
    stat.isDirectory() && !stat.isSymbolicLink(),
    'Expected a directory without a link',
  );
  return realpathSync(path);
}

function contains(parent: string, child: string) {
  const path = relative(parent, child);
  return !isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep);
}

export async function loadUnoCorrectionRelease(paths: {
  candidate: string;
  installationProof: string;
  verificationDir: string;
  dataDir?: string;
}) {
  const scratch = localDirectory(paths.verificationDir);
  const data = paths.dataDir && localDirectory(paths.dataDir);
  assert.equal(
    readdirSync(scratch).length,
    0,
    'Use an empty verification directory',
  );
  const runtime = await readAcceptedRuntime(
    paths.candidate,
    paths.installationProof,
  );
  const roots = [scratch, runtime.root, ...(data ? [data] : [])];
  assert.ok(
    !roots.some((parent, i) =>
      roots.some((child, j) => i !== j && contains(parent, child)),
    ),
    'The verification, preserved installation and data directories must be separate',
  );
  const packages = new PackageStore({
    root: join(scratch, 'signed-games'),
    publicKey: PROJECT_GAME_PUBLIC_KEY,
    protectedReleaseIds: () => [],
  });
  await packages.importPreinstalled(join(runtime.root, 'preinstalled-games'));
  assert.equal(packages.currentMappingSha256, runtime.mappingSha256);
  const game = await createGameRegistry(false, packages).load('uno');
  const binding = botModelBinding(game, 'juewu');
  assert.ok(
    binding &&
      binding.strategyId === production.id &&
      binding.strategyVersion === production.version &&
      binding.rulesVersion === unoPilotEvidence.rulesVersion &&
      game.rules.manifest.gameVersion === unoPilotEvidence.gameVersion &&
      game.rules.manifest.stateVersion === unoPilotEvidence.stateVersion &&
      game.bot.model?.supportsMatch?.(
        unoPilotEvidence.seatCount,
        unoPilotEvidence.setup,
      ),
    'The signed UNO release does not contain the current qualified B search',
  );
  const module = packages.resolveModule(binding.releaseRef);
  assert.ok(module, 'Cannot load the verified UNO strategy');
  const worker = join(runtime.root, 'bot-worker.cjs');
  assert.equal(sha(await readTrusted(worker)), runtime.workerSha256);
  return {
    game,
    binding,
    runtime,
    scratch,
    data,
    worker,
    botEntry: join(module.root, module.release.module.entries.bot),
  };
}
