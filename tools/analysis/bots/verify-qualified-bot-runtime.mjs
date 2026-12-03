import assert from 'node:assert/strict';
import {
  lstat,
  readFile,
  readdir,
  realpath,
  writeFile,
} from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { createGameRegistry } from '../../../apps/server/src/game-registry.ts';
import { PROJECT_GAME_PUBLIC_KEY } from '../../../apps/server/src/game-packages/project-public-key.ts';
import { PackageStore } from '../../../apps/server/src/game-packages/store.ts';
import {
  noLinks,
  verifyPreservedRuntime,
} from '../../release/installation-evidence.mjs';
import {
  loadIsolationEvidence,
  verifyInstallationAcceptance,
} from '../../release/installation-publication.mjs';
import { hash } from '../../release/installation-toolchain.mjs';
import { verifyOriginalExecutableAcceptance } from '../../release/original-executable-acceptance.mjs';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
import { qualifiedModelTarget } from './promote-qualified-bot-model.ts';
import { probeQualifiedBotRuntime } from './qualified-bot-runtime.ts';

async function readTrusted(path) {
  await noLinks(path);
  assert.ok((await lstat(path)).isFile());
  return readFile(path);
}

export async function readAcceptedRuntime(candidatePath, proofPath) {
  const candidateBytes = await readTrusted(candidatePath);
  const candidate = JSON.parse(candidateBytes);
  assert.equal(candidate.schemaVersion, 1);
  assert.equal(candidate.kind, 'installation-candidate');
  const pointer = candidate.pointer;
  assert.equal(pointer.deliveries.length, 1);
  const [delivery] = pointer.deliveries;
  assert.equal(delivery.edition, 'full');
  const proofBytes = await readTrusted(proofPath);
  const proof = JSON.parse(proofBytes);
  assert.equal(proof.candidateSha256, hash(candidateBytes));
  const [executable, archive, payload, installation] = await Promise.all([
    readTrusted(delivery.executable.path),
    readTrusted(delivery.archivePath),
    readTrusted(delivery.manifestPath),
    readTrusted(delivery.executable.installation.manifestPath),
  ]);
  assert.equal(executable.length, delivery.executable.bytes);
  assert.equal(hash(executable), delivery.executable.sha256);
  assert.equal(hash(archive), delivery.executable.payloadSha256);
  const payloadManifest = JSON.parse(payload);
  verifyInstallationAcceptance({
    delivery,
    proof,
    payloadManifest,
    payloadManifestSha256: hash(payload),
    payloadManifestByteLength: payload.length,
    installationManifest: JSON.parse(installation),
    installationManifestSha256: hash(installation),
    snapshot: pointer.snapshot,
    releaseVersion: pointer.version,
    buildVersion: pointer.buildVersion,
    ...(await loadIsolationEvidence(proof)),
  });
  await verifyOriginalExecutableAcceptance({
    delivery,
    evidence: proof.originalExecutableAcceptance,
  });
  await noLinks(proof.verifiedRuntime.path);
  await verifyPreservedRuntime({
    copy: proof.verifiedRuntime,
    delivery,
    payloadBytes: payload,
    sourceRuntimeRoot: proof.runtimeRoot,
    installationId: proof.installationId,
  });
  const worker = payloadManifest.files.find(
    ({ path }) => path === 'bot-worker.cjs',
  );
  assert.ok(worker, 'Installed payload is missing bot-worker.cjs');
  return {
    root: await realpath(proof.verifiedRuntime.path),
    workerSha256: worker.sha256,
    mappingSha256: delivery.executable.installation.currentMappingSha256,
    installerSha256: delivery.executable.sha256,
    installationProofSha256: hash(proofBytes),
  };
}

function contains(parent, child) {
  const ref = relative(parent, child);
  return !isAbsolute(ref) && ref !== '..' && !ref.startsWith('..' + sep);
}

async function main() {
  assertWorkspaceRoot();
  const { values } = parseArgs({
    options: {
      candidate: { type: 'string' },
      'installation-proof': { type: 'string' },
      'verification-dir': { type: 'string' },
      game: { type: 'string' },
      variant: { type: 'string' },
      seats: { type: 'string' },
      setup: { type: 'string' },
      model: { type: 'string' },
      calibration: { type: 'string' },
      comparison: { type: 'string' },
      out: { type: 'string' },
    },
  });
  for (const required of [
    'candidate',
    'installation-proof',
    'verification-dir',
    'game',
    'seats',
    'model',
    'calibration',
    'comparison',
    'out',
  ])
    assert.ok(values[required], `Specify --${required}`);
  const workspace = values['verification-dir'];
  await noLinks(workspace);
  assert.ok((await lstat(workspace)).isDirectory());
  assert.equal(
    (await readdir(workspace)).length,
    0,
    'Verification directory must be empty',
  );
  const runtime = await readAcceptedRuntime(
    values.candidate,
    values['installation-proof'],
  );
  const workRoot = await realpath(workspace);
  const outputParent = dirname(resolve(values.out));
  await noLinks(outputParent);
  assert.ok(
    !contains(runtime.root, await realpath(outputParent)),
    'Write the report outside the preserved runtime',
  );
  assert.ok(
    !contains(runtime.root, workRoot) && !contains(workRoot, runtime.root),
    'Use a verification directory outside the installed runtime',
  );
  const [model, calibration, comparison] = await Promise.all(
    [values.model, values.calibration, values.comparison].map(readTrusted),
  );
  const candidate = JSON.parse(model);
  const requestedSetup =
    values.setup === undefined ? undefined : JSON.parse(values.setup);
  const seatCount = Number(values.seats);
  const store = new PackageStore({
    root: join(workRoot, 'packages'),
    publicKey: PROJECT_GAME_PUBLIC_KEY,
    protectedReleaseIds: () => [],
  });
  await store.importPreinstalled(join(runtime.root, 'preinstalled-games'));
  assert.equal(store.currentMappingSha256, runtime.mappingSha256);
  const registry = createGameRegistry(false, store);
  const game = await registry.load(values.game, values.variant);
  const { binding } = qualifiedModelTarget(
    game,
    candidate,
    seatCount,
    requestedSetup,
  );
  assert.equal(
    store.current(binding.gameId, binding.variantId)?.releaseId,
    binding.releaseRef,
  );
  const module = store.resolveModule(binding.releaseRef);
  assert.ok(module, 'The approved strategy package is missing');
  const worker = join(runtime.root, 'bot-worker.cjs');
  assert.equal(hash(await readTrusted(worker)), runtime.workerSha256);
  const result = await probeQualifiedBotRuntime({
    registry,
    game,
    workspace: workRoot,
    worker,
    botEntry: join(module.root, module.release.module.entries.bot),
    candidate,
    seatCount,
    requestedSetup,
    mappingSha256: runtime.mappingSha256,
    workerSha256: runtime.workerSha256,
    calibrationSha256: hash(calibration),
    comparisonSha256: hash(comparison),
  });
  await writeFile(
    values.out,
    JSON.stringify(
      {
        ...result.proof,
        installerSha256: runtime.installerSha256,
        installationProofSha256: runtime.installationProofSha256,
        actionSha256: result.actionSha256,
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  );
}

if (isDirectExecution(import.meta.url)) await main();
