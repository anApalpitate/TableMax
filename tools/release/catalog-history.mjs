import { canonical } from './game-package-format.mjs';
import { releaseCompatibilityIssue } from '../../packages/game-sdk/src/compatibility.mjs';

// Records written before this policy can include unselected releases, even
// when every game unit in a new snapshot has exactly the same fingerprint.
export const catalogPolicy = 'current-closure-v1';

/** History authenticates reused identities. Only the selected build is signed. */
export function runtimeCatalog(current, histories = []) {
  const releases = new Map(),
    blobs = new Map();
  for (const catalog of [current, ...histories]) {
    for (const release of catalog.releases) {
      const previous = releases.get(release.releaseId);
      if (previous && canonical(previous) !== canonical(release))
        throw new Error('Historical release identity conflict');
      releases.set(release.releaseId, release);
    }
    for (const blob of catalog.blobs) {
      const previous = blobs.get(blob.id);
      if (
        previous &&
        (previous.archiveSha256 !== blob.archiveSha256 ||
          canonical(previous.files) !== canonical(blob.files))
      )
        throw new Error('Historical blob identity conflict');
      blobs.set(blob.id, blob);
    }
  }
  const games = new Set(),
    needed = new Set();
  for (const release of current.releases) {
    const issue = releaseCompatibilityIssue(release);
    if (issue) throw new Error('Incompatible game module: ' + issue);
    const key = release.gameId + ':' + (release.variantId ?? '');
    if (games.has(key)) throw new Error('Ambiguous current release: ' + key);
    games.add(key);
    needed.add(release.code);
    for (const resource of release.resources) needed.add(resource);
  }
  if (
    !games.size ||
    current.blobs.length !== needed.size ||
    current.blobs.some((b) => !needed.delete(b.id)) ||
    needed.size
  )
    throw new Error(
      'Internal catalog must contain exactly the current archive closure',
    );
  return current;
}
