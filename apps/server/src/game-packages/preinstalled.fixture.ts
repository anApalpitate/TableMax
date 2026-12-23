import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { releaseCompatible } from './catalog';
import { PROJECT_GAME_PUBLIC_KEY } from './project-public-key';
import type { PackageBlob } from './types';
import { sha256, verifyCatalog } from './verification';

const sourceDirectory = process.env.TABLEMAX_TEST_SOURCE_PACKAGES;

// Either a freshly rebuilt source payload or a hash-bound frozen delivery.
// Source payload tests establish module/Worker behavior, not installer evidence.
function frozenDelivery() {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  const pointerPath =
    process.env.TABLEMAX_TEST_APPLICATION_POINTER ??
    `artifacts/package-payloads/v${version}/current.json`;
  const source = JSON.parse(readFileSync(pointerPath, 'utf8'));
  if (source.pointer) {
    assert.equal(source.schemaVersion, 1);
    assert.equal(source.kind, 'installation-candidate');
  }
  const pointer = source.pointer ?? source;
  if (!process.env.TABLEMAX_TEST_APPLICATION_POINTER)
    assert.equal(pointer.version, version);
  const full = pointer.deliveries.find(
    (item: { edition: string }) => item.edition === 'full',
  );
  assert(full, `Missing full delivery in ${pointerPath}`);
  const manifestBytes = readFileSync(full.manifestPath);
  const installation = full.executable.installation;
  assert.equal(sha256(manifestBytes), installation.payloadManifestSha256);
  const manifest = JSON.parse(manifestBytes.toString());
  assert.equal(manifest.version, pointer.version);
  assert.equal(manifest.buildVersion, pointer.buildVersion);
  assert.equal(manifest.snapshot, pointer.snapshot);
  assert.equal(manifest.edition, 'full');
  const unpacked = join(dirname(full.manifestPath), 'win-unpacked');
  return { manifest, installation, unpacked };
}

const frozen = sourceDirectory ? undefined : frozenDelivery();
const games = sourceDirectory ?? join(frozen!.unpacked, 'preinstalled-games');
const packages = sourceDirectory
  ? undefined
  : process.env.TABLEMAX_TEST_GAME_PACKAGES;
const catalogBytes = readFileSync(
  join(
    packages ?? games,
    sourceDirectory
      ? 'catalog.json'
      : (process.env.TABLEMAX_TEST_GAME_CATALOG ?? 'catalog.json'),
  ),
);
const bootstrap = readFileSync(join(games, 'bootstrap.json'));
if (frozen)
  assert.equal(sha256(bootstrap), frozen.installation.currentMappingSha256);

export const catalog = verifyCatalog(
  JSON.parse(catalogBytes.toString()),
  PROJECT_GAME_PUBLIC_KEY,
);
const ids = JSON.parse(bootstrap.toString()).releaseIds as string[];
export const currentReleases = ids.map((id) => {
  const release = catalog.releases.find((item) => item.releaseId === id);
  assert(release);
  return release;
});
// The sealed 1.0.9.3 delivery predates the original-only change. Never
// infer the expected lineup from the catalog that this test is checking.
const expected = [
  'pokemon-encounters:original',
  'modern-art:',
  'power-grid:',
  'rummikub:',
  'uno:',
  'avalon:configured',
  'manila:',
  'ra:',
];
if (frozen && /^1\.0\.9\.[0-3]$/.test(frozen.manifest.buildVersion))
  expected.push('pokemon-encounters:expansion');
assert.deepEqual(
  currentReleases
    .map((release) => release.gameId + ':' + (release.variantId ?? ''))
    .sort(),
  expected.sort(),
);
if (frozen)
  assert.deepEqual(
    [...frozen.manifest.preinstalled.releaseIds].sort(),
    [...ids].sort(),
  );
export const currentFixtureCompatible =
  currentReleases.every(releaseCompatible);
if (sourceDirectory)
  assert(
    currentFixtureCompatible,
    'Current source fixture contains unsupported releases',
  );

export function archivePath(blob: PackageBlob) {
  return packages
    ? join(packages, blob.assetName)
    : join(games, 'blobs', blob.id + '.zip');
}

export function copyPreinstalled(destination: string) {
  mkdirSync(join(destination, 'blobs'), { recursive: true });
  writeFileSync(join(destination, 'catalog.json'), catalogBytes);
  writeFileSync(join(destination, 'bootstrap.json'), bootstrap);
  const closure = new Set(
    currentReleases.flatMap((r) => [r.code, ...r.resources]),
  );
  for (const blob of catalog.blobs.filter((b) => closure.has(b.id)))
    copyFileSync(
      archivePath(blob),
      join(destination, 'blobs', blob.id + '.zip'),
    );
}

export function packagedWorkerPath() {
  if (sourceDirectory) {
    assert(
      process.env.TABLEMAX_TEST_SOURCE_WORKER,
      'Current source Worker fixture required',
    );
    return resolve(process.env.TABLEMAX_TEST_SOURCE_WORKER);
  }
  const record = frozen!.manifest.files.find(
    (f: { path: string }) => f.path === 'bot-worker.cjs',
  );
  assert(record, 'Missing bot-worker.cjs in the frozen manifest');
  const path = join(frozen!.unpacked, 'bot-worker.cjs');
  assert.equal(sha256(readFileSync(path)), record.sha256);
  return path;
}
