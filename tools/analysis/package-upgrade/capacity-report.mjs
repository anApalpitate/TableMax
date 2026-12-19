// node --import tsx tools/analysis/package-upgrade/capacity-report.mjs
//   --candidate=<candidate.json> --proof=<sealed-proof.json> [--report=<new file>]
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import {
  readAcceptedRuntime,
  readTrusted,
} from '../bots/accepted-bot-runtime.mjs';
import {
  assertWorkspaceRoot,
  isDirectExecution,
  workspaceRoot,
} from '../../shared/workspace-root.mjs';
import {
  digest as hash,
  fileRecord,
  localFile,
} from '../../test/runner/evidence.mjs';
import { MAXIMUM_INSTALLER_BYTES } from '../../release/package-limits.mjs';

const sum = (files, key) => files.reduce((total, file) => total + file[key], 0);
const record = (path) => fileRecord(workspaceRoot, path);
const relativePath = (path) =>
  relative(workspaceRoot, path).replaceAll('\\', '/');

// Only for already verified, fixed-layout ZIPs emitted by the two TableMax
// writers. Attribute member lengths inside ZIPs, before solid compression.
export function accountZip(bytes, members) {
  const end = bytes.length - 22;
  assert.ok(
    end >= 0 && bytes.readUInt32LE(end) === 0x06054b50,
    'Expected uncommented ZIP',
  );
  assert.equal(
    bytes.readUInt16LE(end + 10),
    members.length,
    'ZIP count differs',
  );
  const start = bytes.readUInt32LE(end + 16);
  assert.equal(start + bytes.readUInt32LE(end + 12), end);
  let cursor = start;
  const pending = new Map(members.map((file) => [file.path, file]));
  const files = [];
  while (cursor < end) {
    assert.equal(bytes.readUInt32LE(cursor), 0x02014b50);
    const method = bytes.readUInt16LE(cursor + 10);
    assert.ok(method === 0 || method === 8, 'Unsupported ZIP method');
    const local = bytes.readUInt32LE(cursor + 42);
    assert.ok(
      local + 30 <= start && bytes.readUInt32LE(local) === 0x04034b50,
      'Invalid ZIP local header',
    );
    assert.equal(bytes.readUInt16LE(local + 8), method, 'ZIP method mismatch');
    const nameEnd = cursor + 46 + bytes.readUInt16LE(cursor + 28);
    const path = bytes
      .toString('utf8', cursor + 46, nameEnd)
      .replaceAll('\\', '/');
    const member = pending.get(path);
    assert.ok(member, 'Unexpected or duplicate member: ' + path);
    pending.delete(path);
    const compressed = bytes.readUInt32LE(cursor + 20);
    assert.equal(bytes.readUInt32LE(cursor + 24), member.bytes, path);
    if (method === 0)
      assert.equal(compressed, member.bytes, 'Stored ZIP member size');
    files.push({ ...member, method, compressed });
    cursor =
      nameEnd +
      bytes.readUInt16LE(cursor + 30) +
      bytes.readUInt16LE(cursor + 32);
  }
  assert.equal(cursor, end);
  assert.equal(pending.size, 0, 'Missing ZIP member');
  const compressed = sum(files, 'compressed');
  assert.ok(compressed <= start);
  return {
    bytes: bytes.length,
    raw: sum(files, 'bytes'),
    compressed,
    overhead: bytes.length - compressed,
    files,
  };
}

const media = (path) => {
  if (/\.(mp3|ogg|flac|wav)$/i.test(path)) return 'audio';
  if (/\.(webp|svg|png|ico|jpg|jpeg)$/i.test(path)) return 'images';
};
function payloadOwner(path) {
  if (path === 'node.exe' || path === 'Node-LICENSE.txt') return 'node';
  if (path.startsWith('preinstalled-games/blobs/')) return 'gameArchives';
  if (path.startsWith('preinstalled-games/')) return 'signedCatalogAndMapping';
  if (path.startsWith('web/')) return media(path) ?? 'platformWeb';
  if (path.startsWith('server.cjs') || path === 'package.json')
    return 'service';
  if (path.startsWith('bot-worker.cjs')) return 'worker';
  if (/^(TableMax\.exe|.*WebView2)/.test(path)) return 'desktop';
  return 'other';
}
function gameOwner(path) {
  if (path.startsWith('bots/')) return 'strategy';
  if (path.startsWith('rules/') && path.endsWith('.cjs')) return 'rules';
  if (path.startsWith('web/')) return 'gameWeb';
  return media(path) ?? 'other';
}
function grouped(files, key) {
  const groups = Object.groupBy(files, key);
  return Object.fromEntries(
    Object.entries(groups).map(([name, records]) => [
      name,
      {
        count: records.length,
        raw: sum(records, 'bytes'),
        compressed: sum(records, 'compressed'),
      },
    ]),
  );
}

export function ownersByBlob(releases) {
  const consumers = new Map();
  for (const { gameId, variantId, code, resources } of releases) {
    const key = [gameId, variantId].filter(Boolean).join(':');
    for (const id of [code, ...resources]) {
      if (!consumers.has(id)) consumers.set(id, []);
      consumers.get(id).push(key);
    }
  }
  return consumers;
}

// Keep signed game ZIPs on a separate ledger. Adding the materialized
// contents to the payload would double-count all games and shared variants.
async function gameInventory(root, manifest, runtime) {
  const { readZip, verifyCatalog } =
    await import('../../../apps/server/src/game-packages/verification.ts');
  const { PROJECT_GAME_PUBLIC_KEY } =
    await import('../../../apps/server/src/game-packages/project-public-key.ts');
  const { releases, blobs } = verifyCatalog(
    JSON.parse(await readTrusted(join(root, 'catalog.json'))),
    PROJECT_GAME_PUBLIC_KEY,
  );
  const mapping = await readTrusted(join(root, 'bootstrap.json'));
  assert.equal(hash(mapping), runtime.mappingSha256);
  const ids = JSON.parse(mapping).releaseIds;
  assert.deepEqual(ids, manifest.preinstalled.releaseIds);
  const active = releases.filter((release) => ids.includes(release.releaseId));
  assert.equal(active.length, ids.length);
  const consumers = ownersByBlob(active);
  assert.equal(consumers.size, manifest.preinstalled.blobCount);
  const archives = [];
  for (const blob of blobs.filter((blob) => consumers.has(blob.id))) {
    const zip = await readTrusted(join(root, 'blobs', blob.id + '.zip'));
    assert.equal(hash(zip), blob.archiveSha256);
    const extracted = readZip(zip);
    const files = blob.files.map(({ path, size, sha256: expected }) => {
      const member = extracted.get(path);
      assert.equal(member?.length, size, path);
      assert.equal(hash(member), expected, path);
      return { path, bytes: size, sha256: expected, owner: gameOwner(path) };
    });
    const ledger = accountZip(zip, files);
    assert.equal(ledger.raw, blob.installedBytes);
    archives.push({
      id: blob.id,
      kind: blob.kind,
      consumers: consumers.get(blob.id),
      sha256: blob.archiveSha256,
      ...ledger,
    });
  }
  assert.equal(archives.length, consumers.size);
  assert.equal(sum(archives, 'bytes'), manifest.preinstalled.archiveBytes);
  assert.equal(sum(archives, 'raw'), manifest.preinstalled.installedBlobBytes);
  const files = archives.flatMap((archive) => archive.files);
  const duplicates = Object.values(
    Object.groupBy(files, (file) => file.sha256),
  ).filter((group) => group.length > 1);
  const byGame = Object.groupBy(archives, (archive) =>
    [...new Set(archive.consumers.map((key) => key.split(':')[0]))]
      .sort()
      .join('+'),
  );
  return {
    releases: active.map(({ gameId, variantId, releaseId }) => ({
      gameId,
      variantId,
      releaseId,
    })),
    groups: grouped(files, (file) => file.owner),
    byGame: Object.fromEntries(
      Object.entries(byGame).map(([name, blobs]) => [
        name,
        {
          count: blobs.length,
          raw: sum(blobs, 'raw'),
          compressed: sum(blobs, 'compressed'),
          archiveBytes: sum(blobs, 'bytes'),
          groups: grouped(
            blobs.flatMap((blob) => blob.files),
            (file) => file.owner,
          ),
        },
      ]),
    ),
    identicalFileGroups: duplicates.length,
    duplicateRawBytes: duplicates.reduce(
      (n, group) => n + (group.length - 1) * group[0].bytes,
      0,
    ),
    archives,
  };
}

export async function measureCapacity(candidatePath, proofPath) {
  const root = assertWorkspaceRoot();
  const candidate = localFile(root, candidatePath);
  const proof = localFile(root, proofPath);
  const runtime = await readAcceptedRuntime(candidate, proof);
  const { pointer } = JSON.parse(await readTrusted(candidate));
  const { capacityAccounting, footprint, candidateSha256 } = JSON.parse(
    await readTrusted(proof),
  );
  assert.equal(record(proof).sha256, runtime.installationProofSha256);
  assert.equal(record(candidate).sha256, candidateSha256);
  const [{ executable, manifestPath, archivePath }] = pointer.deliveries;
  const manifest = JSON.parse(await readTrusted(manifestPath));
  const archive = await readTrusted(archivePath);
  assert.equal(manifest.archive.sha256, executable.payloadSha256);
  assert.equal(hash(archive), executable.payloadSha256);
  assert.equal(
    record(manifestPath).sha256,
    executable.installation.payloadManifestSha256,
  );
  assert.equal(archive.length, manifest.archive.bytes);
  const payload = accountZip(
    archive,
    manifest.files.map((file) => ({ ...file, owner: payloadOwner(file.path) })),
  );
  assert.equal(payload.raw, manifest.extractedBytes);
  assert.equal(payload.raw, manifest.unpackedBytes);
  const games = await gameInventory(
    join(runtime.root, 'preinstalled-games'),
    manifest,
    runtime,
  );
  const groups = grouped(payload.files, (file) => file.owner);
  assert.equal(groups.gameArchives.raw, sum(games.archives, 'bytes'));
  const recipe = executable.installation.recipe;
  const script = recipe.inputs.find((input) =>
    input.path.endsWith('/TableMax.iss'),
  );
  const matched = script && record(script.path).sha256 === script.sha256;
  const compression = matched
    ? (await readTrusted(script.path))
        .toString('utf8')
        .split(/\r?\n/)
        .filter((line) =>
          /^(Compression|SolidCompression|LZMANumFastBytes|LZMADictionarySize)=/.test(
            line,
          ),
        )
    : null;
  return {
    schemaVersion: 1,
    buildVersion: pointer.buildVersion,
    snapshot: pointer.snapshot,
    runtime: manifest.runtime,
    basis:
      'Rechecked archived installer, ZIPs, signed releases and preserved runtime. Installed footprint from the sealed historical proof. No new installation. ZIP member lengths (method 0 STORE, 8 DEFLATE) do not allocate solid EXE costs.',
    inputs: [
      record(candidate),
      record(proof),
      record(manifestPath),
      record(executable.installation.manifestPath),
    ],
    installer: {
      path: relativePath(executable.path),
      sha256: runtime.installerSha256,
      bytes: runtime.installerBytes,
      limit: MAXIMUM_INSTALLER_BYTES,
      headroom: MAXIMUM_INSTALLER_BYTES - runtime.installerBytes,
      compiler: recipe.compiler.version,
      script,
      compression,
    },
    installed: {
      capacityAccounting,
      programBytes: footprint.programBytes,
      frameworkBytes: footprint.frameworkBytes,
      identityBytes: footprint.identityBytes,
    },
    payload: {
      path: relativePath(archivePath),
      sha256: manifest.archive.sha256,
      groups,
      ...payload,
    },
    games,
  };
}

if (isDirectExecution(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      candidate: { type: 'string' },
      proof: { type: 'string' },
      report: { type: 'string' },
    },
  });
  assert.ok(values.candidate && values.proof, 'Supply --candidate and --proof');
  const result = await measureCapacity(values.candidate, values.proof);
  if (values.report) {
    const output = localFile(workspaceRoot, values.report);
    assert.match(relativePath(output), /^artifacts\/maintenance\/.+\.json$/);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, JSON.stringify(result, null, 2) + '\n', {
      flag: 'wx',
    });
  }
  console.log(
    JSON.stringify(
      {
        installer: result.installer,
        payload: result.payload.groups,
        games: result.games.groups,
      },
      null,
      2,
    ),
  );
}
