import assert from 'node:assert/strict';
import { existsSync, lstatSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import {
  windowsExecutableName,
  legacyWindowsExecutableName,
} from './windows-executable-name.mjs';
import { isDirectExecution } from '../shared/workspace-root.mjs';

// A retry reuses the existing payload run's snapshot prefix and mkdtemp suffix.
// It never takes an arbitrary directory from an environment variable or CLI.
const attemptPattern = /^[a-f0-9]{12}-[A-Za-z0-9]{6}$/;

function isAttemptDirectory(name) {
  return name.startsWith('attempt-') && attemptPattern.test(name.slice(8));
}

function identity(version, buildVersion, edition) {
  assert.match(version, /^1\.\d+\.\d+$/);
  assert.ok(
    buildVersion === version ||
      new RegExp('^' + version.replaceAll('.', '\\.') + '\\.\\d+$').test(
        buildVersion,
      ),
    'Build must belong to the public version',
  );
  const legacy = legacyWindowsExecutableName(buildVersion, edition);
  return {
    current:
      edition === 'full' ? windowsExecutableName(buildVersion, edition) : null,
    legacy,
  };
}

/** Only exact flat, grouped and per-attempt installer identities are accepted. */
export function assertDeliveryPath({
  root = resolve('.'),
  version,
  buildVersion = version,
  edition = 'full',
  path,
}) {
  const names = identity(version, buildVersion, edition);
  const absolute = resolve(root, path);
  const allowed = [names.current, names.legacy]
    .filter(Boolean)
    .flatMap((name) => [
      resolve(root, 'artifacts/releases', name),
      resolve(root, 'artifacts/releases', 'v' + version, buildVersion, name),
    ]);
  const folder = basename(dirname(absolute));
  if (names.current && buildVersion !== version && isAttemptDirectory(folder))
    allowed.push(
      resolve(
        root,
        'artifacts/releases',
        'v' + version,
        buildVersion,
        folder,
        names.current,
      ),
    );
  assert.ok(allowed.includes(absolute), 'Unexpected EXE path');
  assertNoDeliveryLinks(absolute);
  return absolute;
}

export function assertNoDeliveryLinks(path) {
  const absolute = resolve(path);
  for (let cursor = absolute; ; cursor = dirname(cursor)) {
    // Windows filesystem virtualization can expose a junction as a normal
    // directory through lstat/readlink while its parent Dirent still retains
    // the reparse type. Check both views before accepting an output ancestor.
    if (dirname(cursor) !== cursor) {
      let entry;
      try {
        entry = readdirSync(dirname(cursor), { withFileTypes: true }).find(
          (item) => item.name.toLowerCase() === basename(cursor).toLowerCase(),
        );
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      assert.ok(!entry?.isSymbolicLink(), 'Delivery contains a link');
    }
    try {
      assert.ok(
        !lstatSync(cursor).isSymbolicLink(),
        'Delivery contains a link',
      );
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      // Some Windows reparse targets surface ENOENT even for lstat. An
      // existing directory entry must never be treated as a missing output.
      let names;
      try {
        names = readdirSync(dirname(cursor));
      } catch (parentError) {
        if (parentError.code !== 'ENOENT') throw parentError;
      }
      assert.ok(
        !names?.some(
          (name) => name.toLowerCase() === basename(cursor).toLowerCase(),
        ),
        'Delivery contains an unreadable entry or link',
      );
    }
    if (dirname(cursor) === cursor) break;
  }
  return absolute;
}

/** New builds are grouped. Frozen rewraps explicitly pass their recorded path. */
export function deliveryPaths({
  root = resolve('.'),
  version,
  buildVersion = version,
  edition = 'full',
  existingPath,
  restoreSnapshot = false,
  attemptId,
}) {
  const names = identity(version, buildVersion, edition);
  const grouped = resolve(
    root,
    'artifacts/releases',
    'v' + version,
    buildVersion,
  );
  if (attemptId !== undefined)
    assert.ok(
      typeof attemptId === 'string' &&
        attemptPattern.test(attemptId) &&
        names.current &&
        buildVersion !== version &&
        !existingPath &&
        !restoreSnapshot,
      'Invalid installer attempt identity',
    );
  if (
    restoreSnapshot &&
    !existingPath &&
    names.current &&
    existsSync(grouped)
  ) {
    assertNoDeliveryLinks(grouped);
    assert.ok(
      !readdirSync(grouped).some(isAttemptDirectory),
      'Per-attempt installer requires its recorded existingPath',
    );
  }
  assert.ok(
    names.current || existingPath || restoreSnapshot,
    'Historical box output requires a frozen path or snapshot',
  );
  const frozen =
    restoreSnapshot && !existingPath
      ? [names.legacy, names.current]
          .filter(Boolean)
          .flatMap((name) => [
            resolve(root, 'artifacts/releases', name),
            resolve(
              root,
              'artifacts/releases',
              'v' + version,
              buildVersion,
              name,
            ),
          ])
          .filter(existsSync)
      : [];
  assert.ok(
    frozen.length <= 1,
    'Ambiguous frozen EXE paths; provide the recorded existingPath',
  );
  assert.ok(
    !restoreSnapshot || existingPath || frozen.length === 1,
    'Missing frozen EXE; provide its recorded existingPath before rewrapping',
  );
  assert.ok(
    names.current || existingPath || frozen.length === 1,
    'Historical box output requires an existing frozen EXE',
  );
  const executable = assertDeliveryPath({
    root,
    version,
    buildVersion,
    edition,
    path:
      existingPath ??
      frozen[0] ??
      join(
        grouped,
        attemptId ? 'attempt-' + attemptId : '',
        names.current ?? names.legacy,
      ),
  });
  return {
    directory: dirname(executable),
    executable,
    manifest: executable.replace(/\.exe$/, '-manifest.json'),
  };
}

/** Bind the immutable candidate, payload and EXE to one exact attempt. */
export function assertPreservedAttempt({
  root = resolve('.'),
  pointer,
  candidatePath,
}) {
  const {
    version,
    buildVersion,
    snapshot,
    preservedAttempt: attempt,
    deliveries,
  } = pointer;
  const delivery = deliveries[0];
  if (attempt === undefined) {
    assert.ok(
      !isAttemptDirectory(basename(dirname(delivery.executable.path))),
      'Missing installer attempt binding',
    );
    return false;
  }
  assert.ok(attempt && typeof attempt === 'object' && !Array.isArray(attempt));
  assert.match(attempt.id, attemptPattern);
  assert.match(attempt.reservationSha256, /^[a-f0-9]{64}$/);
  assert.match(snapshot, /^[a-f0-9]{64}$/);
  assert.equal(
    attempt.id.slice(0, 12),
    snapshot.slice(0, 12),
    'Installer attempt snapshot mismatch',
  );
  assert.equal(deliveries.length, 1);
  assert.equal(delivery.edition, 'full');
  assert.equal(delivery.deliveryType, 'installer');
  const expected = deliveryPaths({
    root,
    version,
    buildVersion,
    attemptId: attempt.id,
  });
  assert.equal(
    resolve(root, delivery.executable.path),
    expected.executable,
    'Installer attempt path mismatch',
  );
  const folder = resolve(
    root,
    'artifacts/package-payloads',
    'v' + version,
    attempt.id,
  );
  if (candidatePath !== undefined)
    assert.equal(
      resolve(root, candidatePath),
      join(folder, 'candidate.json'),
      'Installer attempt candidate mismatch',
    );
  for (const [path, name] of [
    [delivery.archivePath, 'payload.zip'],
    [delivery.manifestPath, 'release-manifest.json'],
    [
      delivery.executable.installation.manifestPath,
      'installation-manifest.json',
    ],
  ]) {
    assert.equal(
      resolve(root, path),
      join(folder, 'full', name),
      'Installer attempt payload mismatch',
    );
    assertNoDeliveryLinks(resolve(root, path));
  }
  return true;
}

if (isDirectExecution(import.meta.url)) {
  const args = process.argv.slice(2);
  const keys = ['root', 'version', 'build-version', 'edition', 'path'];
  assert.ok(
    args.length === keys.length &&
      keys.every(
        (key) =>
          args.filter((arg) => arg.startsWith('--' + key + '=')).length === 1,
      ),
    'Expected explicit root/version/build-version/edition/path',
  );
  const value = (key) =>
    args.find((arg) => arg.startsWith('--' + key + '=')).slice(key.length + 3);
  console.log(
    JSON.stringify(
      assertDeliveryPath({
        root: value('root'),
        version: value('version'),
        buildVersion: value('build-version'),
        edition: value('edition'),
        path: value('path'),
      }),
    ),
  );
}
