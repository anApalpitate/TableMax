import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import {
  readFile,
  readdir,
  lstat,
  access,
  constants,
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
import { json, lock, inventory, discover } from './module-build.mjs';
import { nodeVersion, nodeTarget } from './node-targets.mjs';
import { sharedRuntimeOutput } from './assemble.mjs';
import { verifyFrozenSnapshot, verifyOutputParent } from './dual-inputs.mjs';
import { applicationVersion } from '../shared/application-version.mjs';

const run = promisify(execFile);
const target = nodeTarget('darwin-arm64');
export const nodeArchiveSha256 = target.sha256;
const nodeBinarySha256 = target.executableSha256;
const memberPrefix = target.prefix;
const requiredServiceFiles = [
  'server.cjs',
  'server.cjs.br',
  'bot-worker.cjs',
  'web/index.html',
  'web/catalog.json',
];
const signedFile =
  /^preinstalled-games\/(?:bootstrap\.json|catalog\.json|blobs\/[a-f0-9]{64}\.zip)$/;

export function paths(records) {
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
    const key = path.normalize('NFC').toLowerCase();
    assert.ok(!seen.has(key), 'Duplicate payload path');
    assert.ok(
      !/\.(?:exe|dll|pem|pfx|key)$/i.test(path),
      'Unexpected private or Windows file',
    );
    seen.add(key);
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
  const stat = await lstat(path);
  assert.ok(stat.isFile(), 'Non-file payload entry');
  assert.equal(stat.nlink, 1, 'Hard-linked payload');
  const data = await readFile(path);
  assert.equal(data.length, entry.bytes, entry.path);
  assert.equal(sha256(data), entry.sha256, entry.path);
  return data;
}

const variantKey = (game, variant) => game + ':' + (variant ?? '');
function variants(modules) {
  const expected = modules
    .flatMap((game) =>
      (game.variants?.length ? game.variants : [{}]).map((variant) =>
        variantKey(game.id, variant.id),
      ),
    )
    .sort();

  return expected;
}

async function signedFiles(signedRoot, files, expected, releaseIds) {
  const signed = files.filter((item) =>
    item.path.startsWith('preinstalled-games/'),
  );
  const signedPaths = paths(signed);
  assert.ok(
    signedPaths.has('preinstalled-games/catalog.json') &&
      signedPaths.has('preinstalled-games/bootstrap.json'),
  );
  assert.ok(signed.every(({ path }) => signedFile.test(path)));
  assert.ok(signed.length > 2);

  const bootstrap = JSON.parse(
    await verifiedBytes(
      signedRoot,
      signed.find(({ path }) => path.endsWith('/bootstrap.json')),
    ),
  );
  assert.ok(Array.isArray(bootstrap.releaseIds));
  if (releaseIds !== undefined)
    assert.deepEqual(bootstrap.releaseIds, releaseIds);
  assert.equal(bootstrap.schemaVersion, 1);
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
  const signedRecords = new Map(signed.map((record) => [record.path, record]));
  const catalogBlobs = new Map(catalog.blobs.map((blob) => [blob.id, blob]));
  for (const id of blobs) {
    const record = signedRecords.get('preinstalled-games/blobs/' + id + '.zip');
    assert.equal(record.sha256, catalogBlobs.get(id)?.archiveSha256);
    assert.equal(record.bytes, catalogBlobs.get(id)?.archiveBytes);
  }

  return { signed, releaseIds: bootstrap.releaseIds };
}

const marker = '.tablemax-development.json';
const receipt = 'runtime-manifest.json';
const hashPattern = /^[a-f0-9]{64}$/;

// Reject special files before opening any member, including the receipt.
// Do not use a Windows collation order as a property of a Mac filesystem.
async function verifyMembers(root, files) {
  const pending = new Map(files.map((file) => [file.path, file]));
  async function walk(relativeDir = '') {
    for (const name of await readdir(join(root, relativeDir))) {
      const path = relativeDir + name;
      const stat = await lstat(join(root, path));
      if (stat.isDirectory()) {
        assert(
          [...pending.keys()].some((key) => key.startsWith(path + '/')),
          'Unexpected runtime directory: ' + path,
        );
        await walk(path + '/');
      } else {
        const file = pending.get(path);
        assert(file, 'Unexpected runtime member: ' + path);
        await verifiedBytes(root, file);
        pending.delete(path);
      }
    }
  }
  await walk();
  assert.equal(
    pending.size,
    0,
    'Missing runtime member: ' + pending.keys().next().value,
  );
}

function requireDevelopmentFiles(files, modules) {
  const names = paths(files);
  assert(names.has('modules.json'));
  for (const game of modules) {
    for (const entry of [
      'games/' + game.id + '.cjs',
      'bots/' + game.id + '.cjs',
      'web/games/' + game.id + '/web/entry.js',
    ])
      assert(names.has(entry), 'Missing development module ' + entry);
  }
  assert(
    !files.some((f) => f.path.startsWith('preinstalled-games/')),
    'Signed content in development directory',
  );
}

export async function verifyAppleRuntime(
  directory,
  digest,
  { executable = process.platform === 'darwin' } = {},
) {
  const root = resolve(directory);
  assert.equal(await realpath(root), root, 'Linked runtime');
  assert.match(
    digest,
    hashPattern,
    'Supply the trusted runtime manifest SHA-256',
  );
  const info = await lstat(join(root, receipt));
  assert(
    info.isFile() && info.nlink === 1 && info.size <= 8 * 1024 * 1024,
    'Invalid runtime receipt',
  );
  const raw = await readFile(join(root, receipt));
  assert.equal(sha256(raw), digest, 'Runtime manifest changed');
  const report = JSON.parse(raw);
  assert.equal(report.schemaVersion, 2);
  assert.equal(report.target, 'darwin-arm64');
  assert.equal(
    report.buildVersion,
    (await applicationVersion()).buildVersion,
    'Runtime build mismatch',
  );
  assert.match(report.snapshot, hashPattern);
  assert.equal(report.node.version, nodeVersion);
  assert.equal(report.node.archiveSha256, nodeArchiveSha256);
  const names = paths(report.files);
  assert(requiredServiceFiles.every((path) => names.has(path)));
  assert(names.has('node-license.txt') && names.has('node'));
  assert(!names.has(receipt), 'Self-referencing receipt');
  await verifyMembers(root, [
    ...report.files,
    { path: receipt, bytes: raw.length, sha256: digest },
  ]);
  assert.equal(
    report.bytes,
    report.files.reduce((n, f) => n + f.bytes, 0),
  );
  assert.equal(
    report.files.find((x) => x.path === 'node')?.sha256,
    nodeBinarySha256,
    'Wrong Node binary',
  );
  if (executable) await access(join(root, 'node'), constants.X_OK);
  const modules = (await discover()).filter((game) => !game.internal);
  assert.deepEqual(variants(modules), report.variants);
  if (report.mode === 'development') {
    requireDevelopmentFiles(report.files, modules);
    assert.deepEqual(report.releaseIds, []);
    assert.deepEqual(
      variants(await json(join(root, 'modules.json'))),
      report.variants,
    );
    assert.deepEqual(await json(join(root, marker)), {
      version: 1,
      target: report.target,
      snapshot: report.snapshot,
    });
    assert.equal(report.sourceRelease, null);
  } else {
    assert.equal(report.mode, 'signed');
    assert(
      !names.has(marker) &&
        !names.has('modules.json') &&
        !report.files.some((f) => /^(?:games|bots)\//.test(f.path)),
      'Mixed development and signed content',
    );
    assert.match(report.sourceRelease.sha256, hashPattern);
    assert.equal(report.sourceRelease.buildVersion, report.buildVersion);
    assert(
      Array.isArray(report.releaseIds) &&
        report.releaseIds.length === report.variants.length,
    );
    await signedFiles(root, report.files, report.variants, report.releaseIds);
  }
  return report;
}

export async function stageAppleSiliconRuntime(
  releaseManifestPath,
  archivePath,
  {
    snapshotId,
    sourceProof,
    development = false,
    dual = false,
    outputRoot = 'build/apple-silicon-runtime',
  } = {},
) {
  assert(
    [!!releaseManifestPath, !!sourceProof, development].filter(Boolean)
      .length === 1,
    'Choose one runtime source',
  );
  if (!releaseManifestPath)
    assert.match(snapshotId, hashPattern, 'Pin the complete shared snapshot');

  assertWorkspaceRoot();
  const nodeArchive = resolve(archivePath);
  assert.equal(
    sha256(await readFile(nodeArchive)),
    nodeArchiveSha256,
    'Official Darwin arm64 Node archive mismatch',
  );

  const releaseManifest = development
    ? null
    : resolve(sourceProof ?? releaseManifestPath);
  const releaseBytes = releaseManifest ? await readFile(releaseManifest) : null;
  const release = releaseBytes ? JSON.parse(releaseBytes) : null;
  if (dual)
    assert(
      development && snapshotId,
      'Dual staging requires a frozen development snapshot',
    );
  const source = sharedRuntimeOutput(dual);
  return lock('assemble-' + source, async () => {
    const snapshot = snapshotId
      ? { id: snapshotId }
      : await json('build/snapshots/latest-shared-runtime.json');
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
    const selected = 'build/snapshots/' + snapshot.id + '.json';
    const frozenBytes = await readFile(selected);
    const build = JSON.parse(frozenBytes);
    assert.equal(build.schemaVersion, dual ? 2 : 1, 'Wrong build profile');
    assert.equal(build.id, snapshot.id);
    assert.equal(build.sharedRuntime, true);
    if (dual) {
      await verifyOutputParent(source);
      await verifyFrozenSnapshot(build, selected, frozenBytes);
    }
    assert.deepEqual(
      build.modules,
      (await discover()).filter((m) => !m.internal),
    );
    assert.deepEqual(
      await inventory(source),
      assembly.files,
      'Stale shared assembly',
    );
    assert.ok(
      build.modules.length && build.modules.every(({ internal }) => !internal),
      'Build the complete production shared runtime first',
    );
    const expected = variants(build.modules);
    const inputs = [];
    let releaseIds = [];
    if (development) {
      requireDevelopmentFiles(assembly.files, build.modules);
      inputs.push([source, assembly.files]);
    } else {
      assert.equal(build.version, release.version);
      assert.equal(build.buildVersion, release.buildVersion);
      let signedRoot;
      if (sourceProof) {
        assert.equal(release.kind, 'isolated-source-test');
        assert.equal(release.verification.passed, true);
        signedRoot = join(dirname(releaseManifest), 'app');
        assert.equal(release.app, signedRoot);
        assert.deepEqual(await inventory(signedRoot), release.files);
        const units = new Map(release.units.map((u) => [u.id, u.fingerprint]));
        assert(
          build.units.every((u) => units.get(u.id) === u.fingerprint),
          'Signed test input belongs to a different build',
        );
      } else {
        assert.equal(release.edition, 'full');
        signedRoot = join(dirname(releaseManifest), 'win-unpacked');
      }
      assert.equal(await realpath(signedRoot), signedRoot);
      for (const file of core)
        assert.equal(
          release.files.find((entry) => entry.path === file.path)?.sha256,
          file.sha256,
          'Mixed source: ' + file.path,
        );
      const selection = await signedFiles(
        signedRoot,
        release.files,
        expected,
        sourceProof ? undefined : release.preinstalled.releaseIds,
      );
      releaseIds = selection.releaseIds;
      inputs.push([source, core], [signedRoot, selection.signed]);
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
    assert.equal(sha256(node), nodeBinarySha256);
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

    const root = resolve(outputRoot);
    await mkdir(root, { recursive: true });
    const parent = await realpath(root);
    assert.equal(parent, root, 'Linked staging parent');
    const output = await mkdtemp(join(parent, 'runtime-'));
    try {
      for (const [input, records] of inputs) {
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
      if (development)
        await writeFile(
          join(output, marker),
          JSON.stringify({
            version: 1,
            target: 'darwin-arm64',
            snapshot: snapshot.id,
          }) + '\n',
          { flag: 'wx' },
        );
      const files = await inventory(output);
      paths(files);
      const report = {
        schemaVersion: 2,
        mode: development ? 'development' : 'signed',
        buildVersion: build.buildVersion,
        variants: expected,
        target: 'darwin-arm64',
        snapshot: snapshot.id,
        sourceRelease: release
          ? {
              buildVersion: release.buildVersion,
              sha256: sha256(releaseBytes),
            }
          : null,
        releaseIds,
        node: { version: nodeVersion, archiveSha256: nodeArchiveSha256 },
        files,
        bytes: files.reduce((sum, file) => sum + file.bytes, 0),
      };
      await writeFile(
        join(output, 'runtime-manifest.json'),
        JSON.stringify(report, null, 2) + '\n',
        { flag: 'wx' },
      );
      const manifestSha256 = sha256(JSON.stringify(report, null, 2) + '\n');
      await verifyAppleRuntime(output, manifestSha256);
      if (dual) await verifyFrozenSnapshot(build, selected, frozenBytes);
      return {
        output,
        manifestSha256,
        mode: report.mode,
        snapshot: snapshot.id,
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
