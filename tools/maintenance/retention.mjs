import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  readFileSync,
  readdirSync,
  rmdirSync,
  unlinkSync,
  lstatSync,
  realpathSync,
} from 'node:fs';
import {
  hash,
  retention,
  retiredIds,
  safe,
  snapshot,
  taskPaths,
} from './task-outputs.mjs';

const day = 86_400_000;
const base = 'artifacts/maintenance/task-records';
const names = ['consumed.json', 'owner.json', 'summary.json'];
const digest = (value) => hash(JSON.stringify(value));

// A report can contain thousands of individual cases. The database owns counts,
// and unresolved failures keep their original report, not another copy of it.
export function compactRuns(runs) {
  const totals = { passed: 0, failed: 0, unexecuted: 0, scenes: 0, rounds: 0 };
  const details = runs.map((r) => {
    if (r.plan) return { plan: r.plan, scope: r.scope, tests: r.tests.length };
    if (r.state) {
      totals.rounds++;
      totals.passed += r.passed || 0;
      totals.failed += r.failures || 0;
      totals.unexecuted += r.unexecuted?.length || 0;
      const { run, state, scope, passed, failures, command } = r;
      return {
        run,
        state,
        scope,
        passed,
        failures,
        command,
        unexecuted: r.unexecuted?.length || 0,
      };
    }
    totals.scenes++;
    const { run, game, status, head, input, captures, browser, node } = r;
    return { run, game, status, head, input, captures, browser, node };
  });
  const bytes = Buffer.byteLength(JSON.stringify(details));
  return {
    totals,
    runs: bytes <= retention.detailBytes ? details : [],
    ...(bytes > retention.detailBytes && {
      omittedRuns: runs.length,
      runDigest: digest(details),
    }),
  };
}

export function retentionClass({
  runs,
  unknown,
  protectedFiles,
  task,
  reason,
  keep,
  now,
  outside,
}) {
  const failed = runs.some(
    (r) =>
      (r.state && r.state !== 'passed') || (r.status && r.status !== 'passed'),
  );
  const delivery = protectedFiles.some((f) =>
    f.path.startsWith(task.output + '/delivery/'),
  );
  const kind =
    unknown.length || failed || outside.length
      ? 'review'
      : delivery
        ? 'delivery'
        : protectedFiles.length
          ? 'retained'
          : 'success';
  const due = kind === 'review' ? retention.reviewDays : retention.days;
  return {
    kind,
    reviewAt: new Date(now + day * due).toISOString(),
    ...(keep.length && { reason: reason || 'Explicit retention requested' }),
  };
}

function sourceReferences(root) {
  if (!existsSync(root + '/.git')) return '';
  const git = (args) =>
    execFileSync('git', ['--no-optional-locks', ...args], {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
      maxBuffer: 16 * 1024 * 1024,
    });
  const tracked = git(['ls-files', '--', base]);
  try {
    return (
      tracked +
      '\n' +
      git([
        'grep',
        '--untracked',
        '-I',
        '-h',
        '-i',
        '-F',
        'task-records',
        '--',
        '*.md',
        '*.html',
        '*.json',
        '*.ts',
        '*.mjs',
        '*.ps1',
      ])
    );
  } catch (e) {
    if (e.status !== 1) throw e;
    return tracked;
  }
}

function inspect(root, id) {
  const task = taskPaths(id);
  const { control } = task;
  const read = (name) =>
    JSON.parse(readFileSync(safe(root, control + '/' + name)));
  const receipt = read('summary.json');
  const marker = read('consumed.json');
  const owner = read('owner.json');
  assert(
    receipt.taskId === id &&
      owner.id === id &&
      owner.root === realpathSync(root) &&
      receipt.digest === marker.digest,
    'Mismatched task',
  );
  if (!marker.summaryHash) return { legacy: true };
  assert(
    digest(receipt) === marker.summaryHash &&
      digest(owner) === marker.ownerHash,
    'Changed task receipt',
  );
  const date = Date.parse(receipt.finished);
  const due = Date.parse(receipt.retention.reviewAt);
  assert(Number.isFinite(date) && Number.isFinite(due), 'Invalid receipt date');
  const eligible =
    receipt.retention.kind === 'success' &&
    receipt.status === 'closed' &&
    !receipt.unknown.length &&
    !receipt.retained.length &&
    !existsSync(safe(root, task.work)) &&
    !existsSync(safe(root, task.output)) &&
    JSON.stringify(readdirSync(safe(root, control)).sort()) ===
      JSON.stringify(names);
  return {
    id,
    date,
    due,
    kind: receipt.retention.kind,
    eligible,
    files: eligible ? names.map((n) => snapshot(root, control + '/' + n)) : [],
  };
}

// Only new, sealed, empty successes can expire. No directory, evidence, historical
// legacy receipt or bare filename constitutes permission to delete its contents.
export function reviewRetention(
  root,
  { now = Date.now(), apply = false, beforeApply = () => {} } = {},
) {
  const expired = [],
    review = [],
    success = [];
  const result = { expired, review, bytes: 0, applied: false };
  if (!existsSync(safe(root, base))) return result;
  const ledger = safe(root, retiredIds);
  const initialLedger = existsSync(ledger) ? snapshot(root, retiredIds) : null;
  const seen = new Set(
    existsSync(ledger) ? readFileSync(ledger, 'utf8').split('\n') : [],
  );
  for (const id of readdirSync(safe(root, base))) {
    if (base + '/' + id === retiredIds) continue;
    try {
      const { control } = taskPaths(id);
      if (!existsSync(safe(root, control + '/summary.json'))) {
        const owner = JSON.parse(
          readFileSync(safe(root, control + '/owner.json')),
        );
        if (Date.parse(owner.reviewAt) <= now)
          review.push({ id, reason: 'open' });
        continue;
      }
      const item = inspect(root, id);
      if (item.legacy) continue;
      if (seen.has(hash(id))) throw Error('Retirement already attempted');
      if (item.eligible) success.push(item);
      else if (item.due <= now)
        review.push({
          id,
          reason: item.kind === 'success' ? 'extra files' : item.kind,
        });
    } catch (error) {
      review.push({ id, reason: error.message });
    }
  }
  const candidates = success
    .sort((a, b) => b.date - a.date || b.id.localeCompare(a.id))
    .filter((v, i) => v.due <= now || i >= retention.recent);
  if (!candidates.length) return result;
  const refs = sourceReferences(root).replaceAll('\\', '/').toLowerCase();
  const selected = [];
  for (const item of candidates) {
    if (
      refs.includes('task-records/' + item.id + '/') ||
      item.files.some((f) => Number(BigInt(f.mtime) / 1000000n) > now - 1800000)
    ) {
      review.push({ id: item.id, reason: 'referenced or recent' });
      continue;
    }
    selected.push(item);
    expired.push(item.id);
    result.bytes += item.files.reduce((n, f) => n + f.bytes, 0);
  }
  if (!apply || !selected.length) return result;
  beforeApply();
  assert.equal(
    sourceReferences(root).replaceAll('\\', '/').toLowerCase(),
    refs,
    'Task references changed',
  );
  for (const item of selected)
    assert.deepEqual(
      inspect(root, item.id),
      item,
      'Receipt changed after preview',
    );
  assert.deepEqual(
    existsSync(ledger) ? snapshot(root, retiredIds) : null,
    initialLedger,
    'Retirement ledger changed',
  );
  for (const { id, files } of selected) {
    appendFileSync(safe(root, retiredIds), hash(id) + '\n');
    for (const f of files) {
      assert.deepEqual(snapshot(root, f.path), f);
      unlinkSync(safe(root, f.path));
    }
    rmdirSync(safe(root, taskPaths(id).control));
  }
  result.applied = true;
  return result;
}

// A quiet directory is not proof of abandonment. Only flag unowned work and
// stalled coordinators for a human, without opening their files or following links.
export function unownedReview(root, now = Date.now()) {
  const stale = [];
  function dirs(folder) {
    const target = safe(root, folder);
    return existsSync(target)
      ? readdirSync(target, { withFileTypes: true })
      : [];
  }
  const check = (folder, item) => {
    const path = folder + '/' + item.name;
    try {
      const stat = lstatSync(safe(root, path));
      if (now - stat.mtimeMs >= retention.reviewDays * day) stale.push(path);
    } catch {
      stale.push(path);
    }
  };
  for (const item of dirs('tmp')) {
    if (
      /^[a-z][a-z0-9-]{0,69}$/.test(item.name) &&
      existsSync(safe(root, base + '/' + item.name + '/owner.json'))
    )
      continue;
    check('tmp', item);
  }
  for (const entry of dirs('artifacts/maintenance')) {
    if (!/^v\d+\.\d+\.\d+$/.test(entry.name) || !entry.isDirectory()) continue;
    const folder =
      'artifacts/maintenance/' + entry.name + '/automatic-maintenance';
    for (const item of dirs(folder)) check(folder, item);
  }
  return { count: stale.length, paths: stale.slice(0, 32) };
}
