import { testDirectory } from '../test/fixtures/owned-directory.mjs';
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import test from 'node:test';
import { createInstallationLifecycleProof } from '../test/support/installation-fixture.mjs';
import { hash } from './installation-toolchain.mjs';
import { INSTALLATION_PRODUCT_ID } from './installation-package.mjs';
import {
  verifyCandidatePromotion,
  verifyPromotionAttempt,
} from './installation-promote.mjs';

test('attempt promotion checks exact payload, current pending session and unchanged reservation before writing', async (t) => {
  const temp =
    process.env.TABLEMAX_PACKAGE_TASK_ROOT ??
    process.env.TABLEMAX_TASK_TMP ??
    'tmp';
  assert.match(temp, /^tmp(?:\/[a-z0-9][a-z0-9-]{0,95})?$/);
  const root = testDirectory(t, 'installer-reservation-', temp);
  const id = 'a'.repeat(12) + '-a0B1c2';
  const candidatePath = join(
    root,
    'artifacts/package-payloads/v1.0.9',
    id,
    'candidate.json',
  );
  const full = join(dirname(candidatePath), 'full');
  const statePath = join(root, 'build-version.json');
  const reservedPath = join(root, 'build-version.reservation.json');
  const sessionId = 'explicit-continuation';
  const state = JSON.stringify({ releaseVersion: '1.0.9', revision: 3 });
  const raw = JSON.stringify({
    sessionId,
    baseRevision: 2,
    releaseVersion: '1.0.9',
    revision: 3,
    stateSha256: hash(state),
  });
  const pointer = {
    version: '1.0.9',
    buildVersion: '1.0.9.3',
    snapshot: 'a'.repeat(64),
    preservedAttempt: { id, reservationSha256: hash(raw) },
    deliveries: [
      {
        edition: 'full',
        deliveryType: 'installer',
        archivePath: join(full, 'payload.zip'),
        manifestPath: join(full, 'release-manifest.json'),
        executable: {
          path: join(
            root,
            'artifacts/releases/v1.0.9/1.0.9.3',
            'attempt-' + id,
            'TableMax-1.0.9.3-installer-win-x64.exe',
          ),
          installation: {
            manifestPath: join(full, 'installation-manifest.json'),
          },
        },
      },
    ],
  };
  await mkdir(full, { recursive: true });
  await writeFile(statePath, state, { flag: 'wx' });
  const args = { root, pointer, candidatePath, sessionId };
  await assert.rejects(verifyPromotionAttempt(args), { code: 'ENOENT' });
  await writeFile(reservedPath, raw, { flag: 'wx' });
  await verifyPromotionAttempt(args);
  assert.equal(await readFile(reservedPath, 'utf8'), raw);
  await assert.rejects(
    verifyPromotionAttempt({ ...args, sessionId: 'not-this-session' }),
    /another session/,
  );
  await assert.rejects(
    verifyPromotionAttempt({
      ...args,
      candidatePath: join(root, 'another', 'candidate.json'),
    }),
    /candidate mismatch/,
  );
  for (const change of [
    (p) => {
      delete p.preservedAttempt;
    },
    (p) => {
      p.snapshot = 'b'.repeat(64);
    },
    (p) => {
      p.deliveries[0].manifestPath = join(
        root,
        'another',
        'release-manifest.json',
      );
    },
    (p) => {
      p.deliveries[0].executable.path = join(
        root,
        'another',
        'TableMax-1.0.9.3-installer-win-x64.exe',
      );
    },
  ]) {
    const changed = structuredClone(pointer);
    change(changed);
    await assert.rejects(verifyPromotionAttempt({ ...args, pointer: changed }));
  }
  await writeFile(reservedPath, raw + '\n');
  await assert.rejects(verifyPromotionAttempt(args), /reservation changed/);
  await writeFile(reservedPath, raw);
  await writeFile(statePath, state + '\n');
  await assert.rejects(verifyPromotionAttempt(args), /version state changed/);
});

function fixture() {
  const member = { path: 'TableMax.exe', bytes: 1, sha256: 'a'.repeat(64) };
  const payloadMember = { path: 'node.exe', bytes: 1, sha256: 'a'.repeat(64) };
  const delivery = {
    edition: 'full',
    deliveryType: 'installer',
    executable: {
      type: 'installer',
      bytes: 100,
      sha256: 'b'.repeat(64),
      installation: {
        productId: INSTALLATION_PRODUCT_ID,
        installProtocol: 1,
        manifestSha256: 'c'.repeat(64),
        payloadManifestSha256: 'd'.repeat(64),
        currentMappingSha256: 'e'.repeat(64),
      },
    },
  };
  const snapshot = 'f'.repeat(64);
  const candidate = {
    schemaVersion: 1,
    kind: 'installation-candidate',
    baseCurrentSha256: '1'.repeat(64),
    pointer: {
      version: '1.0.6',
      buildVersion: '1.0.6.11',
      snapshot,
      deliveries: [delivery],
    },
  };
  const candidateSha256 = hash(Buffer.from(JSON.stringify(candidate)));
  const sid = 'S-1-5-21-1-2-3-1001';
  const copy = {
    path: 'verified-runtime',
    sourceRuntimeRoot: 'I/TableMax/app',
    installationId: 'install',
    executableSha256: delivery.executable.sha256,
    payloadSha256: '2'.repeat(64),
    payloadManifestSha256: 'd'.repeat(64),
    fileCount: 2,
    files: [
      { path: '.tablemax-release.json', bytes: 123, sha256: 'd'.repeat(64) },
      payloadMember,
    ],
  };
  const proof = {
    result: 'passed',
    deliveryType: 'installer',
    fixture: false,
    isolatedWindows: true,
    productId: INSTALLATION_PRODUCT_ID,
    snapshot,
    candidateSha256,
    executableSha256: delivery.executable.sha256,
    installerSha256: delivery.executable.sha256,
    executableBytes: delivery.executable.bytes,
    installationManifestSha256: 'c'.repeat(64),
    payloadSha256: '2'.repeat(64),
    buildVersion: '1.0.6.11',
    version: '1.0.6',
    firstStartupBytes: 104,
    footprint: {
      programBytes: 1,
      frameworkBytes: 1,
      identityBytes: 1,
      currentGamesBytes: 101,
      total: 104,
    },
    installRoot: 'I',
    boxRoot: 'I/TableMax',
    runtimeRoot: 'I/TableMax/app',
    extracted: 'I/TableMax/app',
    uninstalled: true,
    installationId: 'install',
    ownerSid: sid,
    verifiedRuntimeRoot: copy.path,
    verifiedRuntime: copy,
    environment: {
      ownerSid: sid,
      elevated: false,
      profile: 'C:/Users/TMVerify_01234567',
    },
    isolationEvidencePath:
      'artifacts/maintenance/v1.0.6/isolation/isolated-account.json',
    isolationEvidenceSha256: '3'.repeat(64),
  };
  Object.assign(proof, createInstallationLifecycleProof(proof));
  const acceptance = {
    delivery,
    proof,
    payloadManifest: {
      archive: { bytes: 100, sha256: '2'.repeat(64) },
      files: [payloadMember],
    },
    payloadManifestSha256: 'd'.repeat(64),
    payloadManifestByteLength: 123,
    installationManifest: {
      schemaVersion: 1,
      productId: INSTALLATION_PRODUCT_ID,
      arch: 'x64',
      installProtocol: 1,
      releaseVersion: '1.0.6',
      buildVersion: '1.0.6.11',
      payloadManifestSha256: 'd'.repeat(64),
      currentMappingSha256: 'e'.repeat(64),
      files: [member],
    },
    installationManifestSha256: 'c'.repeat(64),
    snapshot,
    releaseVersion: '1.0.6',
    buildVersion: '1.0.6.11',
    isolationEvidenceSha256: '3'.repeat(64),
    isolationEvidence: {
      schemaVersion: 1,
      kind: 'temporary-standard-user',
      result: 'passed',
      account: 'TMVerify_01234567',
      ownerSid: sid,
      accountSid: sid,
      installerSha256: delivery.executable.sha256,
      freshAccount: true,
      standardAccount: true,
      profileLoaded: true,
      accountRemoved: true,
      profileRemoved: true,
      exitCode: 0,
      errors: [],
    },
  };
  return {
    candidate,
    candidateSha256,
    currentSha256: candidate.baseCurrentSha256,
    acceptance,
  };
}

test('exact accepted candidate promotes without allocating another revision', () => {
  const input = fixture();
  assert.equal(verifyCandidatePromotion(input), input.candidate.pointer);
  assert.equal(input.candidate.pointer.buildVersion, '1.0.6.11');
});

test('tampered candidate bytes, proof identity and stale current cannot promote', () => {
  for (const mutate of [
    (input) => {
      input.candidateSha256 = '4'.repeat(64);
    },
    (input) => {
      input.currentSha256 = '4'.repeat(64);
    },
    (input) => {
      input.acceptance.proof.installerSha256 = '4'.repeat(64);
    },
    (input) => {
      input.candidate.pointer.buildVersion = '1.0.6.12';
    },
    (input) => {
      input.candidate.pointer.snapshot = '../unsafe';
    },
  ]) {
    const input = fixture();
    mutate(input);
    assert.throws(() => verifyCandidatePromotion(input));
  }
});

test('capacity, fixture identity, diagnostics and incomplete isolation reject promotion', () => {
  for (const mutate of [
    (input) => {
      input.acceptance.proof.firstStartupBytes++;
    },
    (input) => {
      input.acceptance.proof.fixture = true;
    },
    (input) => {
      input.acceptance.proof.isolatedWindows = false;
    },
    (input) => {
      input.acceptance.proof.uninstalled = false;
    },
    (input) => {
      input.acceptance.isolationEvidence.profileRemoved = false;
    },
    (input) => {
      input.acceptance.proof.verifiedRuntime.files.pop();
    },
    (input) => {
      input.acceptance.isolationEvidence.ownerSid = 'another-user';
    },
  ]) {
    const input = fixture();
    mutate(input);
    assert.throws(() => verifyCandidatePromotion(input));
  }
});

test('missing actual post-uninstall reinstall evidence rejects promotion', () => {
  const input = fixture();
  delete input.acceptance.proof.postUninstallReinstall;
  assert.throws(() => verifyCandidatePromotion(input));
});

test('capacity subtotals cannot claim a pre-start sample or absolute peak', () => {
  for (const mutate of [
    (proof) => {
      proof.capacityAccounting.firstInstallationProgramBytes++;
    },
    (proof) => {
      proof.capacityAccounting.preStartupSampled = true;
    },
    (proof) => {
      proof.observedStorage.isAbsolutePeak = true;
    },
  ]) {
    const input = fixture();
    mutate(input.acceptance.proof);
    assert.throws(() => verifyCandidatePromotion(input));
  }
});
