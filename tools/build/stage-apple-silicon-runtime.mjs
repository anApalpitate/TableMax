import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import {
  readFile,
  lstat,
  realpath,
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, resolve, relative, isAbsolute } from 'node:path';
import { promisify } from 'node:util';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../shared/workspace-root.mjs';
import { sha256 } from '../release/game-package-format.mjs';
import { verifyGameReleaseCatalog } from '../release/game-release-assets.mjs';
import { json, lock, inventory } from './module-build.mjs';
import { nodeVersion } from './setup-desktop.mjs';
import { sharedRuntimeOutput } from './assemble.mjs';

const run = promisify(execFile);
const nodeArchiveSha256 =
  '4e845cb71b4e897289312743b2e31c405a8a48720655404d82a4dce23fc43527';
const memberPrefix = 'node-v' + nodeVersion + '-darwin-arm64/';
const requiredServiceFiles = [
  'server.cjs',
  'server.cjs.br',
  'bot-worker.cjs',
  'web/index.html',
  'web/catalog.json',
];
const signedFile =
  /^preinstalled-games\/(?:bootstrap\.json|catalog\.json|blobs\/[a-f0-9]{64}\.zip)$/;

function paths(records) {
  const seen = new Set();
  for (const { path, bytes, sha256 } of records) {
    assert.match(path, /^[^\\:<>|?*"]+$/u);
    assert.ok([...path].every((character) => character.charCodeAt(0) >= 32));
    assert.ok(
      path
        .split('/')
        .every(
          (part) =>
            part && part !== '.' && part !== '..' && !/[. ]$/.test(part),
        ),
    );
    assert.ok(!seen.has(path.toLowerCase()), 'Duplicate payload path');
    seen.add(path.toLowerCase());
    assert.ok(Number.isSafeInteger(bytes) && bytes > 0);
    assert.match(sha256, /^[a-f0-9]{64}$/);
  }
  return seen;
}

async function verifiedBytes(root, entry) {
  const path = join(root, entry.path);
  const actual = relative(root, await realpath(path));
  assert.ok(
    actual &&
      !isAbsolute(actual) &&
      actual.replaceAll('\\', '/') === entry.path,
    'Linked payload path',
  );
  assert.ok((await lstat(path)).isFile(), 'Non-file payload entry');
  const data = await readFile(path);
  assert.equal(data.length, entry.bytes, entry.path);
  assert.equal(sha256(data), entry.sha256, entry.path);
  return data;
}

async function stageAppleSiliconRuntime(releaseManifestPath, archivePath) {
  assertWorkspaceRoot();
  const nodeArchive = resolve(archivePath);
  assert.equal(
    sha256(await readFile(nodeArchive)),
    nodeArchiveSha256,
    'Official Darwin arm64 Node archive mismatch',
  );
  const releaseManifest = resolve(releaseManifestPath);
  const releaseBytes = await readFile(releaseManifest);
  const release = JSON.parse(releaseBytes);
  assert.equal(release.edition, 'full');
  const signed = release.files.filter((item) =>
    item.path.startsWith('preinstalled-games/'),
  );
  const signedPaths = paths(signed);
  assert.ok(
    signedPaths.has('preinstalled-games/catalog.json') &&
      signedPaths.has('preinstalled-games/bootstrap.json'),
  );
  assert.ok(signed.every(({ path }) => signedFile.test(path)));
  assert.ok(signed.length > 2);
  const source = sharedRuntimeOutput();
  return lock('assemble-' + source, async () => {
    const snapshot = await json('build/snapshots/latest-shared-runtime.json');
    assert.match(snapshot.id, /^[a-f0-9]{64}$/);
    const assembly = await json(
      'build/snapshots/' + snapshot.id + '-assembly.json',
    );
    assert.equal(assembly.snapshot, snapshot.id);
    assert.deepEqual(assembly.files, assembly.sharedRuntime.files);
    assert.equal(
      sha256(JSON.stringify(assembly.files)),
      assembly.sharedRuntime.sha256,
    );
    const core = assembly.files.filter(
      ({ path }) =>
        requiredServiceFiles.includes(path) ||
        (path.startsWith('web/') &&
          !/^web\/games\/[^/]+\/(?:web|resources)\//.test(path)),
    );
    const corePaths = paths(core);
    assert.ok(requiredServiceFiles.every((file) => corePaths.has(file)));
    const build = await json('build/snapshots/' + snapshot.id + '.json');
    assert.equal(build.id, snapshot.id);
    assert.equal(build.sharedRuntime, true);
    assert.equal(build.version, release.version);
    assert.ok(
      build.modules.length && build.modules.every(({ internal }) => !internal),
      'Build the complete production shared runtime first',
    );
    const signedRoot = await realpath(
      join(dirname(releaseManifest), 'win-unpacked'),
    );
    const bootstrap = JSON.parse(
      await verifiedBytes(
        signedRoot,
        signed.find(({ path }) => path.endsWith('/bootstrap.json')),
      ),
    );
    assert.deepEqual(bootstrap.releaseIds, release.preinstalled.releaseIds);
    const keySource = await readFile(
      'apps/server/src/game-packages/project-public-key.ts',
      'utf8',
    );
    const publicKey = keySource.match(/'([^']+)'/)[1].replaceAll('\\n', '\n');
    const catalog = verifyGameReleaseCatalog(
      await verifiedBytes(
        signedRoot,
        signed.find(({ path }) => path.endsWith('/catalog.json')),
      ),
      publicKey,
    );
    const variantKey = (game, variant) => game + ':' + (variant ?? '');
    const expected = build.modules
      .flatMap((game) =>
        (game.variants?.length ? game.variants : [{}]).map((variant) =>
          variantKey(game.id, variant.id),
        ),
      )
      .sort();
    const selected = catalog.releases.filter(({ releaseId }) =>
      bootstrap.releaseIds.includes(releaseId),
    );
    assert.equal(selected.length, bootstrap.releaseIds.length);
    assert.deepEqual(
      selected
        .map(({ gameId, variantId }) => variantKey(gameId, variantId))
        .sort(),
      expected,
    );
    const blobs = new Set(
      selected.flatMap(({ code, resources }) => [code, ...resources]),
    );
    assert.deepEqual(
      [...signedPaths].filter((path) => path.endsWith('.zip')).sort(),
      [...blobs]
        .map((blob) => 'preinstalled-games/blobs/' + blob + '.zip')
        .sort(),
    );
    const signedRecords = new Map(
      signed.map((record) => [record.path, record]),
    );
    const catalogBlobs = new Map(catalog.blobs.map((blob) => [blob.id, blob]));
    for (const id of blobs) {
      const record = signedRecords.get(
        'preinstalled-games/blobs/' + id + '.zip',
      );
      assert.equal(record.sha256, catalogBlobs.get(id)?.archiveSha256);
      assert.equal(record.bytes, catalogBlobs.get(id)?.archiveBytes);
    }

    const readMember = async (member) =>
      (
        await run('tar', ['-xOf', nodeArchive, memberPrefix + member], {
          encoding: 'buffer',
          maxBuffer: 128 * 1024 * 1024,
          windowsHide: true,
          timeout: 60_000,
        })
      ).stdout;
    const node = await readMember('bin/node');
    assert.equal(
      node.readUInt32LE(0),
      0xfeedfacf,
      'Expected a 64-bit Mach-O Node binary',
    );
    assert.equal(node.readUInt32LE(4), 0x0100000c, 'Expected ARM64 Node');
    const license = await readMember('LICENSE');
    assert.ok(license.length > 0);
    // Bind the extracted members to the previously verified archive as well.
    assert.equal(
      sha256(await readFile(nodeArchive)),
      nodeArchiveSha256,
      'Node archive changed during extraction',
    );

    const root = resolve('build/apple-silicon-runtime');
    await mkdir(root, { recursive: true });
    const parent = await realpath(root);
    assert.equal(parent, root, 'Linked staging parent');
    const output = await mkdtemp(join(parent, 'runtime-'));
    try {
      for (const [input, records] of [
        [source, core],
        [signedRoot, signed],
      ]) {
        for (const record of records) {
          const target = join(output, record.path);
          const data = await verifiedBytes(input, record);
          await mkdir(dirname(target), { recursive: true });
          await writeFile(target, data, { flag: 'wx' });
        }
      }
      await writeFile(join(output, 'node'), node, { flag: 'wx', mode: 0o755 });
      await writeFile(join(output, 'Node-LICENSE.txt'), license, {
        flag: 'wx',
      });
      const files = await inventory(output);
      const report = {
        schemaVersion: 1,
        target: 'darwin-arm64',
        snapshot: snapshot.id,
        sourceRelease: {
          buildVersion: release.buildVersion,
          sha256: sha256(releaseBytes),
        },
        releaseIds: bootstrap.releaseIds,
        node: { version: nodeVersion, archiveSha256: nodeArchiveSha256 },
        files,
        bytes: files.reduce((sum, file) => sum + file.bytes, 0),
      };
      await writeFile(
        join(output, 'runtime-manifest.json'),
        JSON.stringify(report, null, 2) + '\n',
        { flag: 'wx' },
      );
      return {
        output,
        files: files.length,
        bytes: report.bytes,
        variants: expected.length,
      };
    } catch (error) {
      if (dirname(await realpath(output)) === parent)
        await rm(output, { recursive: true });
      throw error;
    }
  });
}

if (isDirectExecution(import.meta.url)) {
  const args = process.argv.slice(2);
  const manifest = args
    .find((arg) => arg.startsWith('--release-manifest='))
    ?.slice(19);
  const archive = args
    .find((arg) => arg.startsWith('--node-archive='))
    ?.slice(15);
  if (args.length !== 2 || !manifest || !archive)
    throw new Error(
      'Use --release-manifest=<frozen full manifest> --node-archive=<official Darwin arm64 tar.xz>',
    );
  console.log(
    JSON.stringify(await stageAppleSiliconRuntime(manifest, archive)),
  );
}
