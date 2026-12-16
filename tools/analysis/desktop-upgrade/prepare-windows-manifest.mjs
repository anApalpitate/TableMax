import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
import { localFile } from '../../test/runner/evidence.mjs';

export const winFormsMembers = Object.freeze([
  'TableMax.exe',
  'TableMax.exe.config',
  'Microsoft.Web.WebView2.Core.dll',
  'Microsoft.Web.WebView2.WinForms.dll',
  'WebView2Loader.dll',
  'WebView2-LICENSE.txt',
  'WebView2-NOTICE.txt',
]);

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Split an authenticated Windows payload without assembling a second app.
// Native startup needs the host-specific files; the prototype keeps its own loader.
export function measurementMembers(members) {
  const paths = new Set(members.map((m) => m.path.toLowerCase()));
  assert.equal(paths.size, members.length, 'Duplicate runtime member');
  const windowsOnly = members.filter((m) => winFormsMembers.includes(m.path));
  assert.equal(
    windowsOnly.length,
    winFormsMembers.length,
    'Incomplete WinForms runtime',
  );
  const metadata = members.find((m) => m.path === 'package.json');
  assert.ok(metadata, 'Missing runtime metadata');
  const files = members.filter(
    (m) => !windowsOnly.includes(m) && m !== metadata,
  );
  for (const path of [
    'node.exe',
    'server.cjs',
    'server.cjs.br',
    'bot-worker.cjs',
    'web/index.html',
    'preinstalled-games/bootstrap.json',
    'preinstalled-games/catalog.json',
  ]) {
    assert.ok(
      files.some((f) => f.path === path),
      'Missing ' + path,
    );
  }
  assert.deepEqual(
    files.filter((f) => /\.(exe|dll)$/i.test(f.path)).map((f) => f.path),
    ['node.exe'],
    'Unclassified native member',
  );
  return { windowsOnly, metadata, files };
}

if (isDirectExecution(import.meta.url)) {
  const root = assertWorkspaceRoot();
  const { values } = parseArgs({
    options: {
      candidate: { type: 'string' },
      'installation-proof': { type: 'string' },
      task: { type: 'string' },
      series: { type: 'string' },
    },
  });
  for (const name of [values.task, values.series])
    assert.match(name, /^[a-z0-9][a-z0-9-]{0,69}$/);
  const output = localFile(
    root,
    'artifacts/maintenance/' +
      values.task +
      '/desktop/' +
      values.series +
      '.json',
  );
  const candidate = localFile(root, values.candidate);
  const proof = localFile(root, values['installation-proof']);
  const { readAcceptedRuntime, readTrusted } =
    await import('../bots/accepted-bot-runtime.mjs');
  const runtime = await readAcceptedRuntime(candidate, proof);
  const proofBytes = await readTrusted(proof);
  assert.equal(digest(proofBytes), runtime.installationProofSha256);
  const accepted = JSON.parse(proofBytes);
  assert.equal(digest(await readTrusted(candidate)), accepted.candidateSha256);
  const payloadBytes = await readTrusted(
    join(runtime.root, '.tablemax-release.json'),
  );
  assert.equal(
    digest(payloadBytes),
    accepted.verifiedRuntime.payloadManifestSha256,
  );
  const payload = JSON.parse(payloadBytes);
  const bootstrap = await readTrusted(
    join(runtime.root, 'preinstalled-games/bootstrap.json'),
  );
  assert.equal(digest(bootstrap), runtime.mappingSha256);
  const { releaseIds } = JSON.parse(bootstrap);
  assert.deepEqual(
    [...releaseIds].sort(),
    [...payload.preinstalled.releaseIds].sort(),
  );
  assert.equal(payload.snapshot, accepted.snapshot);
  assert.equal(payload.buildVersion, accepted.buildVersion);
  const manifest = {
    schemaVersion: 1,
    target: 'windows-x64',
    snapshot: accepted.snapshot,
    sourceRelease: {
      buildVersion: accepted.buildVersion,
      sha256: runtime.installerSha256,
    },
    candidateSha256: accepted.candidateSha256,
    proofSha256: runtime.installationProofSha256,
    releaseIds,
    ...measurementMembers(payload.files),
  };
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(manifest, null, 2) + '\n', {
    flag: 'wx',
  });
  console.log(
    JSON.stringify({
      output,
      buildVersion: accepted.buildVersion,
      files: manifest.files.length,
      releaseCount: releaseIds.length,
    }),
  );
}
