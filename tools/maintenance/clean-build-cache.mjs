import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../shared/workspace-root.mjs';
if (isDirectExecution(import.meta.url)) assertWorkspaceRoot();

import {
  readdir,
  readFile,
  writeFile,
  mkdir,
  stat,
  lstat,
  rm,
  appendFile,
} from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { assertIdle } from '../build/assemble.mjs';
import { lock, validateCached } from '../build/module-build.mjs';
import {
  cacheManifestTime,
  retainRecentBuild,
  cachePlanHash,
  consumeCachePlan,
} from './cache-plan.mjs';
import { localFile } from '../test/runner/evidence.mjs';
const base = resolve('.cache/build-modules/v1');
const planArg = process.argv.find((arg) => arg.startsWith('--plan='))?.slice(7);
const planPath = planArg ? localFile(resolve('.'), planArg) : undefined;
const applyingPlan = Boolean(planPath && process.argv.includes('--apply'));
const applying = process.argv.includes('--apply');
const metrics = {
  candidateDiscoveries: applyingPlan ? 0 : 1,
  candidateValidationMs: 0,
  idleCheckMs: 0,
  idleChecks: 0,
  inventoryMs: 0,
};
async function checkIdle() {
  const started = performance.now();
  try {
    await assertIdle();
  } finally {
    metrics.idleChecks++;
    metrics.idleCheckMs += performance.now() - started;
  }
}
async function newestWrite(path) {
  const info = await lstat(path);
  if (info.isSymbolicLink()) throw new Error('Linked cache member rejected');
  let newest = info.mtimeMs;
  if (info.isDirectory()) {
    for (const name of await readdir(path)) {
      if (name === '.git')
        throw new Error('Nested repository in cache rejected');
      newest = Math.max(newest, await newestWrite(join(path, name)));
    }
  }
  return newest;
}
const cachePresent = await lstat(base).catch((error) => {
  if (error.code !== 'ENOENT') throw error;
});
const onlyNonempty = process.argv.includes('--only-nonempty') && !applying;
if (!cachePresent && (!planPath || onlyNonempty)) {
  console.log(
    JSON.stringify({
      mode: applying ? 'apply' : 'preview',
      incomplete: 0,
      candidates: 0,
      bytes: 0,
    }),
  );
} else {
  localFile(resolve('.'), base);
  await lock('build-cache-maintenance', maintainCache);
}

async function maintainCache() {
  await checkIdle();
  const inventoryStarted = performance.now();
  for (const entry of await readdir(base))
    if (entry.endsWith('.lock')) {
      const owner = JSON.parse(await readFile(join(base, entry), 'utf8'));
      if (owner.pid !== process.pid)
        throw new Error('Active or unresolved cache lock: ' + owner.name);
    }
  const retained = new Set();
  const references = [];
  async function reference(path) {
    path = localFile(resolve('.'), path);
    const bytes = await readFile(path);
    references.push({ path, sha256: cachePlanHash(bytes) });
    return JSON.parse(bytes);
  }
  const retain = (units) => {
    for (const unit of units ?? [])
      retained.add(unit.id + '/' + unit.fingerprint);
  };
  const latest = await reference('build/snapshots/latest.json');
  retain((await reference(latest.snapshotPath)).units);
  const project = await reference('package.json');
  const pointer = await reference(
    `artifacts/package-payloads/v${project.version}/current.json`,
  ).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  // The pointer itself may not exist on a new checkout. If present, every
  // referenced manifest must be readable before evaluating spare lifetimes.
  if (pointer)
    for (const delivery of pointer.deliveries)
      retain((await reference(delivery.manifestPath)).units);
  try {
    retain(
      (
        await reference(
          `artifacts/releases/TableMax-${project.version}-win-x64-manifest.json`,
        )
      ).units,
    );
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  let candidates = [];
  const incomplete = [];
  for (const unit of await readdir(base, { withFileTypes: true })) {
    if (!unit.isDirectory() || unit.name === 'work') continue;
    const successes = [];
    for (const key of await readdir(join(base, unit.name), {
      withFileTypes: true,
    }))
      if (key.isDirectory() && /^[a-f0-9]{64}$/.test(key.name)) {
        const path = join(base, unit.name, key.name);
        const id = unit.name + '/' + key.name;
        const mtime = await cacheManifestTime(path, id, retained, incomplete);
        if (mtime !== null) successes.push({ path, key: id, mtime });
      }
    retainRecentBuild(successes, retained);
    for (const item of successes)
      if (
        !applyingPlan &&
        !retained.has(item.key) &&
        Date.now() - item.mtime > 30 * 60000
      ) {
        if ((await lstat(item.path)).isSymbolicLink())
          throw new Error('Linked cache directory rejected');
        const validationStarted = performance.now();
        const manifest = await validateCached(item.path);
        metrics.candidateValidationMs += performance.now() - validationStarted;
        const newest = await newestWrite(item.path);
        if (Date.now() - newest <= 30 * 60000) continue;
        candidates.push({
          ...item,
          files: manifest.files,
          bytes: manifest.files.reduce((sum, file) => sum + file.bytes, 0),
          newest,
        });
      }
  }
  metrics.inventoryMs = performance.now() - inventoryStarted;
  if (applyingPlan)
    candidates = consumeCachePlan(
      await readFile(planPath),
      process.argv.find((arg) => arg.startsWith('--plan-sha256='))?.slice(14),
      { base, retained, references },
    );
  else if (planPath && (!onlyNonempty || candidates.length)) {
    await mkdir(resolve(planPath, '..'), { recursive: true });
    await writeFile(
      planPath,
      JSON.stringify(
        {
          schemaVersion: 1,
          retained: [...retained].sort(),
          references,
          candidates,
        },
        null,
        2,
      ) + '\n',
      { flag: 'wx' },
    );
  }
  const report = {
    metrics,
    incomplete,
    mode: applying ? 'apply' : 'preview',
    retention:
      'Current development snapshot, current release units, active locks/work and latest successful product per unit under seven days old. 30-minute protection.',
    retained: [...retained],
    candidates: [],
  };
  const output = resolve(
    `artifacts/maintenance/v${project.version}/build-cache-cleanup`,
  );
  const runId = Date.now() + '-' + report.mode;
  const auditPath = join(output, runId + '.jsonl');
  if (applying && candidates.length) {
    await mkdir(output, { recursive: true });
    await writeFile(
      auditPath,
      JSON.stringify({
        event: 'started',
        mode: report.mode,
        retention: report.retention,
      }) + '\n',
      { flag: 'wx' },
    );
  }
  for (const item of candidates) {
    let result = 'preview';
    if (applying) {
      await checkIdle();
      for (const reference of references)
        if (cachePlanHash(await readFile(reference.path)) !== reference.sha256)
          throw new Error('Cache retention reference changed before deletion');
      if (
        !item.path.startsWith(base + '\\') &&
        !item.path.startsWith(base + '/')
      )
        throw new Error('Cache path outside root');
      if ((await lstat(item.path)).isSymbolicLink())
        throw new Error('Linked cache directory rejected');
      const current = await validateCached(item.path);
      if (
        JSON.stringify(current.files) !== JSON.stringify(item.files) ||
        (await newestWrite(item.path)) !== item.newest ||
        (await stat(join(item.path, 'manifest.json'))).mtimeMs !== item.mtime ||
        Date.now() - item.newest <= 30 * 60000
      )
        throw new Error('Cache changed during cleanup');
      await appendFile(
        auditPath,
        JSON.stringify({
          event: 'selected',
          key: item.key,
          path: item.path,
          bytes: item.bytes,
          files: item.files,
        }) + '\n',
      );
      await rm(item.path, { recursive: true });
      await appendFile(
        auditPath,
        JSON.stringify({
          event: 'removed',
          key: item.key,
          path: item.path,
          bytes: item.bytes,
        }) + '\n',
      );
      result = 'removed';
    }
    report.candidates.push({ key: item.key, bytes: item.bytes, result });
  }
  if (applying && candidates.length)
    await appendFile(
      auditPath,
      JSON.stringify({
        event: 'completed',
        count: candidates.length,
        metrics,
      }) + '\n',
    );
  console.log(
    JSON.stringify({
      mode: report.mode,
      incomplete: incomplete.length,
      ...(applying && candidates.length && { auditPath }),
      candidates: report.candidates.length,
      bytes: report.candidates.reduce((sum, item) => sum + item.bytes, 0),
    }),
  );
}
