import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import { lstat } from 'node:fs/promises';
import { retention } from './task-outputs.mjs';

// A hot spare is useful only for a recent build. External references, live
// locks and the per-member 30 minute guard remain independent of this limit.
export function retainRecentBuild(successes, retained, now = Date.now()) {
  const latest = successes.reduce(
    (best, item) => (!best || item.mtime > best.mtime ? item : best),
    null,
  );
  if (latest && now - latest.mtime < retention.days * 86400000)
    retained.add(latest.key);
}

// An interrupted cleanup may leave obj/ under a fingerprint. It is neither
// a successful build nor a deletion candidate. Pin it for the whole plan.
export async function cacheManifestTime(
  path,
  key,
  retained,
  incomplete,
  inspect = lstat,
) {
  let info;
  try {
    info = await inspect(resolve(path, 'manifest.json'));
  } catch (error) {
    if (error.code !== 'ENOENT' || retained.has(key)) throw error;
    retained.add(key);
    incomplete.push(key);
    return null;
  }
  if (!info.isFile() || info.isSymbolicLink())
    throw new Error('Expected regular cache manifest: ' + key);
  return info.mtimeMs;
}

export const cachePlanHash = (bytes) =>
  createHash('sha256').update(bytes).digest('hex');
export function consumeCachePlan(
  bytes,
  expectedHash,
  { base, retained, references },
) {
  if (
    !/^[a-f0-9]{64}$/.test(expectedHash ?? '') ||
    cachePlanHash(bytes) !== expectedHash
  )
    throw new Error('Cache preview plan hash mismatch');
  const plan = JSON.parse(bytes);
  if (
    plan.schemaVersion !== 1 ||
    JSON.stringify(plan.retained) !== JSON.stringify([...retained].sort()) ||
    JSON.stringify(plan.references) !== JSON.stringify(references)
  )
    throw new Error('Cache retention inputs changed after preview');
  if (!Array.isArray(plan.candidates))
    throw new Error('Missing cache candidates');
  const seen = new Set();
  for (const candidate of plan.candidates) {
    if (
      !/^[a-z][a-z0-9-]*\/[a-f0-9]{64}$/.test(candidate.key) ||
      resolve(candidate.path) !== resolve(base, candidate.key) ||
      !resolve(candidate.path).startsWith(resolve(base) + sep) ||
      retained.has(candidate.key) ||
      seen.has(candidate.key) ||
      !Array.isArray(candidate.files) ||
      !Number.isFinite(candidate.newest) ||
      !Number.isFinite(candidate.mtime)
    )
      throw new Error('Invalid or protected cache candidate');
    seen.add(candidate.key);
  }
  return plan.candidates;
}
