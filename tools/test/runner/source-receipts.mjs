import { execFileSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileRecord, keyOf } from './evidence.mjs';

// An unpublished worktree is still usable for development. It simply cannot
// supply a commit-bound receipt. Ignore repositories above a detached fixture.
export function cleanCommit(root) {
  if (!existsSync(join(root, '.git')) && !process.env.GIT_DIR) return null;
  const git = (...args) =>
    execFileSync(
      'git',
      ['--no-optional-locks', '--no-replace-objects', ...args],
      {
        cwd: root,
        encoding: 'utf8',
        timeout: 30000,
        windowsHide: true,
        env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
  try {
    const top = realpathSync(git('rev-parse', '--show-toplevel').trim());
    if (relative(realpathSync(root), top) !== '') return null;
    const id = git('rev-parse', 'HEAD').trim();
    if (
      !/^[a-f0-9]{40}$/.test(id) ||
      git('status', '--porcelain=v1', '-z', '--untracked-files=all').length
    )
      return null;
    return git('rev-parse', 'HEAD').trim() === id ? id : null;
  } catch {
    return null;
  }
}

export function checkSource(root, expected) {
  if (expected !== undefined && (!expected || cleanCommit(root) !== expected))
    throw Error('The candidate changed during verification');
}

// The runner sees only executable checks. Keep the selection made BEFORE
// filtering by platform and mode, or a passing unit test could hide a manual
// UI inspection still pending on this machine.
export function localCoverage(prepared) {
  const all = prepared.localSelection,
    here = process.platform + '-' + process.arch;
  if (
    all?.target !== here ||
    !Array.isArray(all.blocked) ||
    all.blocked.length ||
    !Array.isArray(all.obligations) ||
    !prepared.tests?.length
  )
    return;
  const required = new Set();
  for (const item of all.obligations) {
    if (!['win32-x64', 'darwin-arm64', 'portable'].includes(item.target))
      return;
    if (item.target !== here && item.target !== 'portable') continue;
    if (item.mode !== 'automatic' || !item.id || required.has(item.id)) return;
    required.add(item.id);
  }
  for (const test of prepared.tests) {
    if (
      test.decision !== 'execute' ||
      !test.binding?.reusable ||
      test.binding.value?.gaps?.length !== 0 ||
      !required.delete(test.id)
    )
      return;
  }
  if (!required.size)
    return keyOf({
      selection: all,
      scope: prepared.scope,
      changes: prepared.changes,
    });
}

// Other machines still need their own checks. The receipt never advances
// a project checkpoint or replaces review of the declared scope.
export function localReceipts(root, prepared, result) {
  const commit = prepared.tests[0]?.sourceCommit;
  const coverage = localCoverage(prepared);
  if (
    !coverage ||
    !commit ||
    !prepared.tests.every((t) => t.sourceCommit === commit) ||
    result.failures ||
    result.unexecuted.length ||
    result.selections.length !== prepared.tests.length ||
    !result.selections.every((t) => t.status === 'passed' && t.complete)
  )
    return;
  checkSource(root, commit);
  return {
    version: 2,
    coverage,
    commit,
    platform: process.platform + '-' + process.arch,
    scope: prepared.scope,
    required: prepared.tests.map((t) => t.id),
    results: result.selections.map(({ id, fingerprint, evidencePath }) => ({
      id,
      fingerprint,
      ...fileRecord(root, evidencePath),
    })),
  };
}
