import test from 'node:test';
import assert from 'node:assert/strict';
import { runtimeCatalog } from './catalog-history.mjs';

const compatibility = { sdk: 1, protocol: 8, webHost: 1 };
function release(releaseId, protocol = 8, variantId = 'configured') {
  return {
    releaseId,
    gameId: 'avalon',
    variantId,
    module: {
      compatibility: { ...compatibility, protocol },
      variants: [{ id: variantId, compatibility }],
    },
    code: 'blob',
    resources: [],
  };
}
const blob = {
  id: 'blob',
  archiveSha256: 'same-bytes',
  files: [],
  releaseTag: 'v1.0.6',
};
const current = {
  schemaVersion: 1,
  releases: [release('new')],
  blobs: [{ ...blob, releaseTag: 'v1.0.9' }],
};
const old = {
  releases: [
    release('prior', 7),
    release('retired', 7, 'classic'),
    release('previous-compatible'),
  ],
  blobs: [blob, { ...blob, id: 'unused' }],
};
test('history cannot supply recommendations, retired releases or unrelated archives to the signed internal catalog', () => {
  const original = structuredClone(old);
  const result = runtimeCatalog(current, [old]);
  assert.deepEqual(
    result.releases.map((r) => r.releaseId),
    ['new'],
  );
  assert.deepEqual(result.blobs, [{ ...blob, releaseTag: 'v1.0.9' }]);
  assert.deepEqual(old, original);
});
test('trusted history still detects tampering even if no historical record is signed again', () => {
  assert.throws(
    () =>
      runtimeCatalog(current, [
        { ...old, blobs: [{ ...blob, archiveSha256: 'tampered' }] },
      ]),
    /conflict/,
  );
  assert.throws(
    () =>
      runtimeCatalog(current, [
        { ...old, releases: [{ ...current.releases[0], code: 'tampered' }] },
      ]),
    /conflict/,
  );
});
test('rejects obsolete module or variant, ambiguity, and references outside the selected closure', () => {
  const oldVariant = structuredClone(release('incompatible'));
  oldVariant.module.variants[0].compatibility.protocol = 7;
  for (const item of [release('obsolete', 7), oldVariant])
    assert.throws(
      () => runtimeCatalog({ ...current, releases: [item] }),
      /Incompatible/,
    );
  assert.throws(
    () =>
      runtimeCatalog({
        ...current,
        releases: [release('one'), release('two')],
      }),
    /Ambiguous/,
  );
  for (const blobs of [[], old.blobs, [blob, blob]])
    assert.throws(
      () => runtimeCatalog({ ...current, blobs }, [old]),
      /closure/,
    );
  assert.throws(
    () =>
      runtimeCatalog({
        ...current,
        releases: [{ ...release('a'), resources: ['missing'] }],
        blobs: [blob, blob],
      }),
    /closure/,
  );
});
