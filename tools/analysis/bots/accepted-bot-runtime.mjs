import assert from 'node:assert/strict';
import { lstat, readFile, realpath } from 'node:fs/promises';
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

export async function readTrusted(path) {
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
    installerBytes: executable.length,
    installationProofSha256: hash(proofBytes),
  };
}
