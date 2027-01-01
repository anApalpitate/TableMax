import { execFileSync } from 'node:child_process';
export function git(root, ...args) {
  return execFileSync(
    'git',
    ['--no-optional-locks', '--no-replace-objects', ...args],
    {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
      env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
      maxBuffer: 32 * 1024 * 1024,
      timeout: 60000,
    },
  );
}

const paths = (s) => s.split('\0').filter(Boolean);

// Disable rename detection so both old and new readers remain visible.
export function changedPaths(root, ...revisions) {
  return paths(
    git(
      root,
      'diff',
      '--no-ext-diff',
      '--no-textconv',
      '--no-renames',
      '--name-only',
      '-z',
      ...revisions,
      '--',
    ),
  );
}

export function unsavedPaths(root, head) {
  return new Set([
    ...changedPaths(root, '--cached', head),
    ...changedPaths(root),
    ...paths(git(root, 'ls-files', '--others', '--exclude-standard', '-z')),
  ]);
}

export function workingChanges(root, since) {
  const head = git(root, 'rev-parse', '--verify', 'HEAD').trim();
  if (
    since !== undefined &&
    (!/^[0-9a-f]{40}$/.test(since) ||
      git(root, 'merge-base', head, since).trim() !== since)
  )
    throw Error('Use a full local ancestor commit for --since');
  if (git(root, 'ls-files', '--unmerged', '-z'))
    throw Error('Resolve unmerged files before selecting checks');
  const files = unsavedPaths(root, head);
  if (since)
    for (const file of changedPaths(root, since, head)) files.add(file);
  for (const file of files)
    if (/[\uFFFD\\\r\n]/.test(file))
      throw Error('Cannot classify ambiguous Git path');
  return { head, since: since ?? null, paths: [...files].sort() };
}
