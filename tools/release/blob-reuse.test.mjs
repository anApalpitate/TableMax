import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rename,
  lstat,
} from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  createBlob,
  createSignedCatalog,
  canonical,
  sha256,
  zipFiles,
} from './game-package-format.mjs';
import { loadTrustedBlobReuse } from './blob-reuse.mjs';
import { selectRetainedGameRelease } from './game-packages.mjs';

const keys = generateKeyPairSync('ed25519');
const publicKey = keys.publicKey.export({ type: 'spki', format: 'pem' });
const privateKey = keys.privateKey.export({ type: 'pkcs8', format: 'pem' });
async function fixture() {
  const root = process.env.TABLEMAX_PACKAGE_TASK_ROOT ?? 'tmp';
  assert.match(root, /^tmp(?:\/[a-z0-9][a-z0-9-]{0,95})?$/);
  const stat = await lstat(root);
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink());
  const directory = await mkdtemp(resolve(root, 'efficiency-build-'));
  const before = join(directory, 'before'),
    after = join(directory, 'after');
  await mkdir(before);
  await mkdir(after);
  const records = [
    { path: 'rules/game.cjs', data: Buffer.from('exports.version=1') },
    { path: 'bots/game.cjs', data: Buffer.from('exports.version=1') },
    { path: 'web/entry.js', data: Buffer.from('export default 1') },
  ];
  const resourceRecords = [
    {
      path: 'icon.webp',
      data: Buffer.from('fixed-fixture-resource'.repeat(100)),
    },
  ];
  const code = await createBlob('code', records, before, 'v1.0.6');
  // Old releases DEFLATE every code member. A new recipe must preserve their
  // signed archive bytes verbatim, even though their content IDs stay the same.
  const oldArchive = zipFiles(records);
  assert.equal(oldArchive.readUInt16LE(8), 8);
  code.archiveBytes = oldArchive.length;
  code.archiveSha256 = sha256(oldArchive);
  await writeFile(join(before, code.assetName), oldArchive);
  const resource = await createBlob(
    'resources',
    resourceRecords,
    before,
    'v1.0.6',
  );
  // Valid prior bytes intentionally differ from the current writer's timestamp recipe.
  const archive = await readFile(join(before, resource.assetName));
  archive.writeUInt16LE(1, 10);
  resource.archiveSha256 = sha256(archive);
  await writeFile(join(before, resource.assetName), archive);
  const body = {
    gameId: 'probe',
    module: {
      id: 'probe',
      entries: {
        rules: 'rules/game.cjs',
        bot: 'bots/game.cjs',
        web: 'web/entry.js',
      },
    },
    code: code.id,
    resources: [resource.id],
    resourceMap: {
      'probe/icon.webp': { blobId: resource.id, path: 'icon.webp' },
    },
    releaseTag: 'v1.0.6',
  };
  const catalog = {
    schemaVersion: 1,
    blobs: [code, resource],
    releases: [{ releaseId: sha256(canonical(body)), ...body }],
  };
  const catalogPath = join(before, 'TableMax-game-catalog-v1.0.6.json');
  const sign = async () =>
    writeFile(
      catalogPath,
      JSON.stringify(createSignedCatalog(catalog, privateKey)),
    );
  await sign();
  return {
    directory,
    before,
    after,
    records,
    resourceRecords,
    code,
    resource,
    catalog,
    catalogPath,
    sign,
  };
}

test('new platform catalog retains original signed game records and exact trusted blob bytes', async () => {
  const f = await fixture();
  const reuse = await loadTrustedBlobReuse([f.before], { publicKey });
  const code = await createBlob('code', f.records, f.after, 'v1.0.7', {
    reuse,
  });
  const resource = await createBlob(
    'resources',
    f.resourceRecords,
    f.after,
    'v1.0.7',
    { reuse },
  );
  const { releaseId: originalId, ...body } = f.catalog.releases[0];
  const release = selectRetainedGameRelease(
    { ...body, releaseTag: 'v1.0.7' },
    reuse.histories[0].catalog.releases,
  );
  assert.equal(release.releaseId, originalId);
  assert.deepEqual(release, f.catalog.releases[0]);
  assert.deepEqual([code, resource], f.catalog.blobs);
  for (const blob of [code, resource])
    assert.deepEqual(
      await readFile(join(f.after, blob.assetName)),
      await readFile(join(f.before, blob.assetName)),
    );
  assert.equal(reuse.metrics.compressedBlobs, 0);
  await writeFile(
    join(f.after, 'TableMax-game-catalog-v1.0.7.json'),
    JSON.stringify(
      createSignedCatalog(
        { schemaVersion: 1, releases: [release], blobs: [code, resource] },
        privateKey,
      ),
    ),
    { flag: 'wx' },
  );
  const verified = await loadTrustedBlobReuse([f.after], { publicKey });
  assert.deepEqual(verified.histories[0].catalog, f.catalog);
});

test('single code change preserves exact trusted resource bytes and recompresses only code', async () => {
  const f = await fixture();
  const reuse = await loadTrustedBlobReuse([f.before], { publicKey });
  const changed = f.records.map((item) => ({
    ...item,
    data: Buffer.concat([item.data, Buffer.from(';')]),
  }));
  const code = await createBlob('code', changed, f.after, 'v1.0.6', { reuse });
  const resource = await createBlob(
    'resources',
    f.resourceRecords,
    f.after,
    'v1.0.6',
    { reuse },
  );
  assert.notEqual(code.id, f.code.id);
  assert.deepEqual(resource, f.resource);
  assert.equal(
    sha256(await readFile(join(f.after, resource.assetName))),
    f.resource.archiveSha256,
  );
  assert.deepEqual(
    [reuse.metrics.reusedBlobs, reuse.metrics.compressedBlobs],
    [1, 1],
  );
  assert.equal(reuse.evidence[0].archiveSha256, f.resource.archiveSha256);
});

test('only new code uses STORE and both archive generations verify against the production reader', async () => {
  const f = await fixture();
  const reuse = await loadTrustedBlobReuse([f.before], { publicKey });
  const records = f.records.map(({ path, data }) => ({
    path,
    data: Buffer.concat([data, Buffer.from(';')]),
  }));
  const code = await createBlob('code', records, f.after, 'v1.0.7', { reuse });
  const archive = await readFile(join(f.after, code.assetName));
  assert.deepEqual(archive, zipFiles([...records].reverse(), { store: true }));
  assert.equal(archive.readUInt16LE(8), 0);
  assert.equal(archive.length, code.archiveBytes);
  assert.equal(sha256(archive), code.archiveSha256);
  const resources = await createBlob(
    'resources',
    f.resourceRecords,
    f.after,
    'v1.0.7',
    { reuse },
  );
  const original = await readFile(join(f.after, resources.assetName));
  assert.equal(original.readUInt16LE(8), 8);
  assert.equal(sha256(original), f.resource.archiveSha256);
  const { releaseId: previous, ...body } = f.catalog.releases[0];
  body.releaseTag = 'v1.0.7';
  body.code = code.id;
  const release = { releaseId: sha256(canonical(body)), ...body };
  assert.notEqual(release.releaseId, previous);
  const next = {
    schemaVersion: 1,
    blobs: [code, resources],
    releases: [release],
  };
  await writeFile(
    join(f.after, 'TableMax-game-catalog-v1.0.7.json'),
    JSON.stringify(createSignedCatalog(next, privateKey)),
    { flag: 'wx' },
  );
  const verified = await loadTrustedBlobReuse([f.before, f.after], {
    publicKey,
  });
  assert.deepEqual(verified.histories[1].catalog, next);
  // Even a matching signed ZIP digest must not conceal a damaged stored member.
  archive[30 + archive.readUInt16LE(26)] ^= 1;
  code.archiveSha256 = sha256(archive);
  await writeFile(join(f.after, code.assetName), archive);
  await writeFile(
    join(f.after, 'TableMax-game-catalog-v1.0.7.json'),
    JSON.stringify(createSignedCatalog(next, privateKey)),
  );
  await assert.rejects(
    loadTrustedBlobReuse([f.after], { publicKey }),
    /invalid-zip-content/,
  );
});

test('untrusted directory signature and archive corruption fail closed', async () => {
  const f = await fixture();
  const wrong = generateKeyPairSync('ed25519').publicKey.export({
    type: 'spki',
    format: 'pem',
  });
  await assert.rejects(
    loadTrustedBlobReuse([f.before], { publicKey: wrong }),
    /signature/,
  );
  await writeFile(join(f.before, f.code.assetName), Buffer.from('corrupt'));
  await assert.rejects(
    loadTrustedBlobReuse([f.before], { publicKey }),
    /archive integrity/,
  );
});

test('signed incorrect member hashes and missing dependencies cannot become trusted reuse', async () => {
  const f = await fixture();
  f.catalog.blobs[0].files[0].sha256 = '0'.repeat(64);
  f.catalog.blobs[0].id = sha256(
    canonical({
      kind: f.catalog.blobs[0].kind,
      files: f.catalog.blobs[0].files,
    }),
  );
  f.catalog.releases[0].code = f.catalog.blobs[0].id;
  const body = { ...f.catalog.releases[0] };
  delete body.releaseId;
  f.catalog.releases[0].releaseId = sha256(canonical(body));
  await f.sign();
  await assert.rejects(
    loadTrustedBlobReuse([f.before], { publicKey }),
    /member integrity/,
  );
  const second = await fixture();
  second.catalog.blobs = [second.catalog.blobs[0]];
  await second.sign();
  await assert.rejects(
    loadTrustedBlobReuse([second.before], { publicKey }),
    /missing-package-dependency/,
  );
  const collision = await fixture();
  collision.resource.assetName = collision.code.assetName;
  await collision.sign();
  await assert.rejects(
    loadTrustedBlobReuse([collision.before], { publicKey }),
    /asset whitelist/,
  );
});

test('signed unsupported ZIP metadata and missing archive reject reuse', async () => {
  const f = await fixture();
  const archive = await readFile(join(f.before, f.resource.assetName));
  const central = archive.readUInt32LE(archive.length - 6);
  archive.writeUInt32LE(0xa0000000, central + 38);
  f.resource.archiveSha256 = sha256(archive);
  await writeFile(join(f.before, f.resource.assetName), archive);
  await f.sign();
  await assert.rejects(
    loadTrustedBlobReuse([f.before], { publicKey }),
    /unsafe-zip-member/,
  );
  const second = await fixture();
  await rename(
    join(second.before, second.resource.assetName),
    join(second.before, 'missing.zip'),
  );
  await assert.rejects(loadTrustedBlobReuse([second.before], { publicKey }), {
    code: 'ENOENT',
  });
});
