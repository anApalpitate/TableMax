import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { retiredVariant, retiredVariantPolicies } from '../game-variant-policy';
import { preferredCatalogReleases, releaseCompatible } from './catalog';
import { PROJECT_GAME_PUBLIC_KEY } from './project-public-key';
import type { PackageBlob } from './types';
import { sha256, verifyCatalog } from './verification';

// Test inputs come from one frozen full build, including the original mapping.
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
const games = join(unpacked, 'preinstalled-games');
const packages = process.env.TABLEMAX_TEST_GAME_PACKAGES;
const catalogBytes = readFileSync(
  join(
    packages ?? games,
    process.env.TABLEMAX_TEST_GAME_CATALOG ?? 'catalog.json',
  ),
);
const bootstrap = readFileSync(join(games, 'bootstrap.json'));
assert.equal(sha256(bootstrap), installation.currentMappingSha256);
export const catalog = verifyCatalog(
  JSON.parse(catalogBytes.toString()),
  PROJECT_GAME_PUBLIC_KEY,
);
const policies = retiredVariantPolicies();
export const currentReleases = preferredCatalogReleases(
  catalog.releases,
).filter(
  (r) =>
    releaseCompatible(r) && !retiredVariant(r.gameId, r.variantId, policies),
);
const ids = currentReleases.map((r) => r.releaseId).sort();
assert(ids.length > 0);
assert.deepEqual(JSON.parse(bootstrap.toString()).releaseIds.sort(), ids);
assert.deepEqual([...manifest.preinstalled.releaseIds].sort(), ids);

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
  const record = manifest.files.find(
    (f: { path: string }) => f.path === 'bot-worker.cjs',
  );
  assert(record, 'Missing bot-worker.cjs in the frozen manifest');
  const path = join(unpacked, 'bot-worker.cjs');
  assert.equal(sha256(readFileSync(path)), record.sha256);
  return path;
}
