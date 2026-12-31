import assert from 'node:assert/strict';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { inventory, discover, validateInputs } from '../build/module-build.mjs';
import { createReadPhase } from '../build/read-phase.mjs';
import {
  buildDirectory,
  claimPath,
  verifyFrozenSnapshot,
  verifyOutputParent,
} from '../build/dual-inputs.mjs';
import { hash } from '../maintenance/task-outputs.mjs';

// Compare the whole assembly with disk first. Derive the portable subset
// from the actual platform units, never from a list supplied by a peer.
export function sharedMembers(snapshot, assembly, files) {
  assert.equal(assembly.snapshot, snapshot.id);
  assert.equal(assembly.sha256, hash(JSON.stringify(assembly.files)));
  assert.deepEqual(files, assembly.files, 'Stale development assembly');
  const claims = new Set(),
    actual = new Map();
  for (const entry of files) {
    claimPath(claims, entry.path);
    actual.set(entry.path, entry);
  }
  const local = new Set();
  for (const name of ['platform-native', 'platform-node']) {
    const units = snapshot.units.filter((unit) => unit.id === name);
    assert.equal(
      units.length,
      snapshot.sharedRuntime ? 0 : 1,
      'Wrong set of platform units',
    );
    if (!units.length) continue;
    assert(units[0].files.length);
    for (const entry of units[0].files) {
      assert(
        !local.has(entry.path) && !entry.path.includes('/'),
        'Unexpected platform member',
      );
      assert.deepEqual(actual.get(entry.path), entry, 'Platform file drift');
      local.add(entry.path);
    }
  }
  if (!snapshot.sharedRuntime) {
    for (const name of ['package.json', '.tablemax-development.json']) {
      assert(actual.has(name) && !local.has(name));
      local.add(name);
    }
    assert(local.has('TableMax.exe') && local.has('node.exe'));
  }
  const shared = files.filter((f) => !local.has(f.path));
  for (const path of [
    'modules.json',
    'bot-worker.cjs',
    'server.cjs',
    'server.cjs.br',
    'web/index.html',
    'web/catalog.json',
  ])
    assert(
      shared.some((f) => f.path === path),
      'Required shared member missing: ' + path,
    );
  assert.deepEqual(
    assembly.sharedRuntime.files,
    shared,
    'Unexpected shared member selection',
  );
  assert.equal(
    assembly.sharedRuntime.sha256,
    hash(JSON.stringify(shared)),
    'Shared digest mismatch',
  );
  return shared;
}

async function readMetadata(path) {
  assert.equal(await realpath(path), path, 'Redirected build metadata');
  const stat = await lstat(path);
  assert(
    stat.isFile() && stat.nlink === 1,
    'Expected one regular build manifest',
  );
  return readFile(path);
}

// Only read this checkout's explicitly selected v2 snapshot. A caller about
// to start a host also holds the output lock throughout the session.
export async function inspectAssembly(id, shared) {
  assert.match(id, /^[a-f0-9]{64}$/);
  const snapshotPath = resolve('build/snapshots', id + '.json'),
    assemblyPath = resolve('build/snapshots', id + '-assembly.json');
  const raw = await readMetadata(snapshotPath);
  const snapshot = JSON.parse(raw);
  assert.equal(snapshot.id, id);
  if (shared !== undefined)
    assert.equal(
      snapshot.sharedRuntime,
      shared ? true : undefined,
      shared
        ? 'Requires a shared-only snapshot'
        : 'A shared-only snapshot cannot start a host',
    );
  const output = buildDirectory(!!snapshot.sharedRuntime, true);
  await verifyOutputParent(output);
  await verifyFrozenSnapshot(snapshot, snapshotPath, raw);
  const phase = createReadPhase('development-launch');
  for (const unit of snapshot.units) await validateInputs(unit, phase);
  assert.deepEqual(
    snapshot.modules,
    (await discover()).filter((game) => !game.internal),
    'Changed development catalog',
  );
  const report = await readMetadata(assemblyPath),
    assembly = JSON.parse(report);
  const files = await inventory(output, undefined, true);
  const portable = sharedMembers(snapshot, assembly, files);
  if (!snapshot.sharedRuntime) {
    assert.deepEqual(
      JSON.parse(await readFile(join(output, '.tablemax-development.json'))),
      {
        version: 1,
        repositoryRoot: process.cwd(),
        outputDirectory: output,
      },
    );
  }
  await verifyOutputParent(output);
  await verifyFrozenSnapshot(snapshot, snapshotPath, raw);
  assert(
    (await readMetadata(assemblyPath)).equals(report),
    'Assembly changed during verification',
  );
  return { output, snapshot, assembly, portable };
}
