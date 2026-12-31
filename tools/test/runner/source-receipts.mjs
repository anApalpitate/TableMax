import { execFileSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileRecord } from './evidence.mjs';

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

// This receipt is local to exactly the checks executed in this run. The Mac
// and manual obligations stay open. It never advances a project checkpoint.
export function localReceipts(root, prepared, result) {
  const commit = prepared.tests[0]?.sourceCommit;
  if (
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
    version: 1,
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
