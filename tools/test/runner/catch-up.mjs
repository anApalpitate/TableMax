import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { basename, extname } from 'node:path';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
import {
  keyOf,
  localFile,
  fileRecord,
  validNativeReport,
  matchesLocalEnvironment,
} from './evidence.mjs';
import { parseScope } from './scopes.mjs';
import { localCoverage } from './source-receipts.mjs';
import { platformPlan, routePath, targets } from './platform-plan.mjs';
import { versionIdentity } from '../../shared/application-version.mjs';

const fullSha = /^[a-f0-9]{40}$/;
const lines = (s) => s.split('\n').filter(Boolean);
const fields = (s) => s.split('\0').filter(Boolean);
const comparable = (p) => p.normalize('NFC').toLowerCase();
function git(root, ...args) {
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

// Read both committed and unsaved paths without touching the index. A rename
// contributes both ends. A recommendation never performs a merge or a push.
export function compareIncoming(root, candidate) {
  if (
    !fullSha.test(candidate) ||
    git(root, 'rev-parse', '--verify', candidate + '^{commit}').trim() !==
      candidate
  )
    throw Error('The incoming commit must be local and fully specified');
  const head = git(root, 'rev-parse', 'HEAD').trim();
  const bases = lines(git(root, 'merge-base', '--all', head, candidate));
  if (bases.length !== 1) throw Error('A unique merge base is required');
  const changed = (...args) =>
    fields(
      git(
        root,
        'diff',
        '--no-ext-diff',
        '--no-textconv',
        '--no-renames',
        '--name-only',
        '-z',
        ...args,
      ),
    );
  const unsaved = new Set([
    ...changed('--cached', head),
    ...changed(),
    ...fields(git(root, 'ls-files', '--others', '--exclude-standard', '-z')),
  ]);
  const local = new Set(
    [...changed(bases[0], head), ...unsaved].map(comparable),
  );
  const incoming = changed(bases[0], candidate);
  const overlap = incoming.filter((p) => local.has(comparable(p))).sort();
  return {
    head,
    candidate,
    base: bases[0],
    overlap,
    unsaved: unsaved.size,
    status: overlap.length
      ? 'single-writer-review'
      : unsaved.size
        ? 'dirty'
        : head !== bases[0]
          ? 'new-integration-required'
          : 'fast-forward-possible',
  };
}

// Read paths from old Git trees, never run old code. This is a shortlist for
// review: path mentions cannot prove a complete dependency closure.
export function previousReaders(root, range) {
  const removals = new Map();
  for (const c of range.changes)
    if (['D', 'T'].includes(c.status) && !removals.has(c.path))
      removals.set(c.path, c.commit);
  if (removals.size > 24)
    return {
      mode: 'review-module',
      reason: 'many removed inputs',
      count: removals.size,
    };
  const references = [];
  for (const [path, commit] of removals) {
    if (!fullSha.test(commit)) throw Error('Invalid removal commit');
    const tree = commit + '^1',
      stem = basename(path, extname(path));
    const patterns = [path, basename(path)];
    if (stem.length >= 4 && !['index', 'main', 'test'].includes(stem))
      patterns.push(stem);
    let readers = [];
    try {
      const result = git(
        root,
        'grep',
        '-I',
        '-z',
        '-l',
        '--no-textconv',
        '-F',
        ...patterns.flatMap((p) => ['-e', p]),
        tree,
        '--',
        'apps',
        'packages',
        'games',
        'tools',
      );
      readers = fields(result)
        .map((p) => p.slice(p.indexOf(':') + 1))
        .filter((p) => p !== path)
        .sort();
    } catch (e) {
      if (e.status !== 1) throw e;
    }
    references.push({
      path,
      before: tree,
      readers: readers.slice(0, 32),
      count: readers.length,
    });
  }
  return { mode: 'review-readers', references };
}

// A reviewed checkpoint references original local run receipts, not a
// boolean from another machine. It is a starting point, never an authorization
// to run a command or to mark this candidate complete.
export function checkPreviousPoint(root, point, platform, scope) {
  const reject = (reason) => ({ accepted: false, reason });
  if (
    !scope ||
    point?.version !== 2 ||
    !/^[a-f0-9]{64}$/.test(point.coverage) ||
    !fullSha.test(point.commit) ||
    point.platform !== platform ||
    point.scope !== scope ||
    !Array.isArray(point.required) ||
    !point.required.length ||
    new Set(point.required).size !== point.required.length ||
    !Array.isArray(point.results) ||
    point.results.length !== point.required.length
  )
    return reject('Missing or partial checkpoint');
  if (platform !== process.platform + '-' + process.arch)
    return reject('Evidence must be reviewed on the receiving machine');
  const remaining = new Set(point.required);
  const read = (path) => JSON.parse(readFileSync(localFile(root, path)));
  try {
    const run = point.results[0].path.match(
      /^(artifacts\/maintenance\/test-history\/runs\/([0-9a-f-]{36})\/)\d+\/execution\.json$/,
    );
    if (!run) return reject('Expected a local verification run');
    const summary = read(run[1] + 'results.json');
    const original = read(run[1] + 'prepared.json');
    if (
      summary.run?.id !== run[2] ||
      summary.run.state !== 'passed' ||
      summary.failures !== 0 ||
      summary.unexecuted?.length !== 0 ||
      summary.executed !== point.required.length ||
      keyOf(summary.localReceipts ?? null) !== keyOf(point) ||
      original.scope !== scope ||
      localCoverage(original) !== point.coverage ||
      keyOf(original.tests.map((t) => t.id)) !== keyOf(point.required) ||
      original.tests.some(
        (t) => t.sourceCommit !== point.commit || t.decision !== 'execute',
      )
    )
      return reject('Missing, partial or altered original plan');
    for (const result of point.results) {
      if (
        !remaining.delete(result.id) ||
        !result.path.startsWith(run[1]) ||
        !original.tests.some(
          (t) => t.id === result.id && t.binding.key === result.fingerprint,
        ) ||
        !/^artifacts\/maintenance\/test-history\/runs\/[0-9a-f-]{36}\/\d+\/execution\.json$/.test(
          result.path,
        ) ||
        fileRecord(root, result.path).sha256 !== result.sha256
      )
        return reject('Missing or changed original receipt');
      const actual = read(result.path);
      if (
        actual.code !== 0 ||
        actual.signal ||
        actual.status !== 'passed' ||
        !actual.complete ||
        actual.sourceCommit !== point.commit ||
        actual.checkId !== result.id ||
        actual.scope !== scope ||
        keyOf(actual.binding) !== result.fingerprint ||
        !actual.artifacts?.length
      )
        return reject('Unbound previous execution');
      const env = actual.binding.environment;
      if (!matchesLocalEnvironment(env)) return reject('Environment changed');
      if (
        !actual.binding.method?.length ||
        ![
          'evidence.mjs',
          'run-plan.mjs',
          'plan.mjs',
          'source-receipts.mjs',
        ].every((n) => actual.binding.method.some((m) => m.name === n))
      )
        return reject('Unknown verification method');
      for (const method of actual.binding.method) {
        if (
          !/^(?:[a-z-]+\.mjs|\.\.\/registry\/[a-z-]+\.mjs)$/.test(
            method.name,
          ) ||
          fileRecord(root, 'tools/test/runner/' + method.name).sha256 !==
            method.sha256
        )
          return reject('Verification method changed');
      }
      for (const artifact of actual.artifacts) {
        if (
          artifact.path.split('/').some((p) => !p || p === '.' || p === '..') ||
          artifact.path.includes('\\') ||
          !artifact.path.startsWith(
            result.path.slice(0, -'execution.json'.length),
          ) ||
          fileRecord(root, artifact.path).sha256 !== artifact.sha256
        )
          return reject('Previous evidence changed');
      }
      if (env.nativeHost) {
        const report =
          result.path.slice(0, -'execution.json'.length) +
          actual.binding.evidenceRequirements.resultFile;
        if (
          !actual.artifacts.some((f) => f.path === report) ||
          !validNativeReport({ value: actual.binding }, read(report))
        )
          return reject('Native proof missing');
      }
    }
  } catch {
    return reject('Original evidence unavailable');
  }
  return { accepted: !remaining.size, commit: point.commit };
}

// A development report only reads the local revision. Even the coordinator
// must use the separate, explicitly authorized release workflow.
export function deliveryState(root, target) {
  if (!targets.includes(target)) throw Error('Unsupported delivery target');
  const file = (path) => localFile(root, path);
  const version = JSON.parse(readFileSync(file('package.json'))).version;
  const state = JSON.parse(readFileSync(file('build-version.json')));
  versionIdentity(state.releaseVersion, state.revision);
  const current = versionIdentity(
    version,
    version === state.releaseVersion ? state.revision : 0,
  );
  const pending = [
    'build-version.reservation.json',
    'build-version.lock',
    'build-version.json.next',
  ].filter((name) => existsSync(file(name)));
  return {
    buildVersion: current.buildVersion,
    pending,
    role: target === 'win32-x64' ? 'coordinator' : 'development',
    allocation: false,
    coordinatorHandoff: pending.length ? 'blocked' : 'manual-review',
  };
}

// Never check out or import the previous revision. Validate the range before
// accepting an empty diff; a side parent does not describe a mainline segment.
export function historyRange(root, base, target) {
  if (
    !fullSha.test(target) ||
    git(root, 'rev-parse', '--verify', target + '^{commit}').trim() !== target
  )
    throw Error('Provide the complete locally available target commit');
  const fallback = (reason) => ({
    mode: 'baseline',
    reason,
    base: null,
    target,
    commits: 0,
    touched: 0,
    changes: [],
    paths: fields(git(root, 'ls-tree', '-rz', '--name-only', target)),
    net: [],
    reverted: [],
  });
  if (!base) return fallback('No verified base');
  if (!fullSha.test(base)) throw Error('Expected a full base SHA');
  const parents = lines(git(root, 'rev-list', '--first-parent', target));
  if (git(root, 'rev-parse', '--is-shallow-repository').trim() === 'true')
    return fallback('Shallow history requires a complete baseline');
  if (!parents.includes(base))
    return fallback('Base unavailable or outside the first-parent chain');
  const range = base + '..' + target;
  const raw = git(
    root,
    'log',
    '--first-parent',
    '--diff-merges=first-parent',
    '--no-renames',
    '--no-ext-diff',
    '--no-textconv',
    '--name-status',
    '-z',
    '--format=%x00%H',
    range,
  );
  const changes = [],
    paths = new Set();
  const parts = raw.split('\0');
  let commit,
    commits = 0;
  for (let n = 0; n < parts.length;) {
    const part = parts[n++];
    if (!part) continue;
    if (fullSha.test(part)) {
      commit = part;
      commits++;
      continue;
    }
    const status = part.trim(),
      path = parts[n++];
    if (
      !commit ||
      !path ||
      !/^(A|D|M|T)$/.test(status) ||
      path.includes('\uFFFD')
    )
      throw Error('Cannot classify Git path or status');
    changes.push({ commit, status, path });
    paths.add(path);
  }
  if (commits !== parents.indexOf(base))
    throw Error('Incomplete first-parent history');
  const net = new Set(
    fields(
      git(
        root,
        'diff',
        '--no-renames',
        '--no-ext-diff',
        '--no-textconv',
        '--name-only',
        '-z',
        base,
        target,
      ),
    ),
  );
  for (const file of net)
    if (!paths.has(file)) throw Error('Incomplete Git change union');
  return {
    mode: 'delta',
    base,
    target,
    commits,
    touched: changes.length,
    changes,
    paths: [...paths].sort(),
    net: [...net].sort(),
    reverted: [...paths].filter((p) => !net.has(p)).sort(),
  };
}

export function pendingWork(
  range,
  { target, prior = [], environmentChanged = false, policyChanged = false },
) {
  if (!targets.includes(target)) throw Error('Invalid receiving platform');
  if (
    !Array.isArray(prior) ||
    !prior.every(
      (id) => typeof id === 'string' && id.length > 0 && id.length <= 256,
    )
  )
    throw Error('Invalid unresolved IDs');
  const items = new Map();
  function add(id, path, reason, blocking = false) {
    const item = items.get(id) ?? {
      id,
      blocking: false,
      reasons: new Set(),
      paths: new Set(),
    };
    item.blocking ||= blocking;
    item.reasons.add(reason);
    if (path) item.paths.add(path);
    items.set(id, item);
  }
  if (range.mode === 'baseline' || policyChanged || environmentChanged)
    add(
      'baseline',
      null,
      range.reason ??
        (policyChanged ? 'verification-method-changed' : 'environment-changed'),
      true,
    );
  for (const id of prior) add(id, null, 'unresolved', true);
  const reverted = new Set(range.reverted);
  const removed = new Set(
    range.changes
      .filter((c) => c.status === 'D' || c.status === 'T')
      .map((c) => c.path),
  );
  for (const path of range.paths) {
    const { risk, targets: platforms } = routePath(path);
    if (risk === 'docs') {
      add('documents', path, 'documentation');
      continue;
    }
    if (!platforms.includes(target)) continue;
    const reason = reverted.has(path) ? 'touched-then-reverted' : 'changed';
    if (removed.has(path))
      add('old-dependencies', path, 'removed-or-replaced', true);
    if (risk === 'unknown')
      add('old-dependencies', path, 'reader-review', true);
    const match = /^(?:assets\/)?games\/([^/]+)\//.exec(path);
    if (match) add('game/' + match[1], path, reason);
    else
      add(risk, path, reason, ['unknown', 'contract', 'host'].includes(risk));
    if (
      /^(?:pnpm-lock.yaml|\.node-version|tools\/build\/|tools\/test\/(?:registry|runner)\/)/.test(
        path,
      )
    )
      add('build-and-selection', path, 'shared-method', true);
  }
  const tasks = [...items.values()].map((t) => ({
    ...t,
    paths: [...t.paths].sort(),
    reasons: [...t.reasons].sort(),
  }));
  return {
    platform: target,
    requiresReview: tasks.some((t) => t.blocking),
    tasks,
  };
}

export function catchUp(
  root,
  {
    base,
    commit,
    platform = process.platform + '-' + process.arch,
    scope,
    prior = [],
    environmentChanged,
    policyChanged,
    detail = false,
    incoming,
    checkpoint,
  } = {},
) {
  if (scope !== undefined) parseScope(scope);
  if (checkpoint !== undefined && base !== undefined)
    throw Error('Choose a reviewed base or a local checkpoint, not both');
  const anchor =
    checkpoint === undefined
      ? undefined
      : checkPreviousPoint(root, checkpoint, platform, scope);
  const head = git(root, 'rev-parse', 'HEAD').trim();
  const range = historyRange(
    root,
    policyChanged || environmentChanged
      ? null
      : anchor?.accepted
        ? anchor.commit
        : base,
    commit ?? head,
  );
  if (anchor && !anchor.accepted) range.reason = anchor.reason;
  if (policyChanged || environmentChanged)
    range.reason = policyChanged
      ? 'Verification policy changed'
      : 'Environment changed';
  const work = pendingWork(range, {
    target: platform,
    prior,
    environmentChanged,
    policyChanged,
  });
  const dirty =
    git(root, 'status', '--porcelain=v1', '-z', '--untracked-files=all')
      .length !== 0;
  const current = head === range.target && !dirty;
  const comparison = incoming ? compareIncoming(root, incoming) : undefined;
  const version = existsSync(localFile(root, 'build-version.json'))
    ? deliveryState(root, platform)
    : undefined;
  let routing;
  // Only the actual clean checkout can be fingerprinted. Removed edges still
  // require a human to compare the old reader with today's registry.
  if (current && scope && range.paths.length && range.mode === 'delta') {
    const changes = {
      version: 1,
      files: range.paths.map((path) =>
        existsSync(localFile(root, path))
          ? fileRecord(root, path)
          : { path, sha256: null },
      ),
    };
    const plan = platformPlan(root, { scope, changes, target: platform });
    routing = {
      scope,
      blocked: plan.blocked,
      obligations: plan.obligations,
      inputs: keyOf(changes.files),
    };
  }
  const old =
    detail && range.changes.some((c) => c.status === 'D' || c.status === 'T')
      ? previousReaders(root, range)
      : undefined;
  const { changes, paths, net, reverted, ...summary } = range;
  if (
    git(root, 'rev-parse', 'HEAD').trim() !== head ||
    (current &&
      git(root, 'status', '--porcelain=v1', '-z', '--untracked-files=all')
        .length)
  )
    throw Error('Checkout changed while computing the handoff');
  return {
    version: 1,
    ...summary,
    ...work,
    checkout: head,
    dirty,
    current,
    anchor: anchor ?? { kind: base ? 'manual-range' : 'none', accepted: false },
    previousReaders: old,
    comparison,
    versionState: version,
    paths: paths.length,
    net: net.length,
    reverted: reverted.length,
    ...(detail ? { changes, revertedPaths: reverted } : {}),
    routing,
    status: !current
      ? 'checkout-required'
      : work.requiresReview ||
          routing?.blocked.length ||
          (comparison && comparison.status !== 'fast-forward-possible')
        ? 'review'
        : work.tasks.length ||
            routing?.obligations.some(
              ({ target }) => target === platform || target === 'portable',
            )
          ? 'pending'
          : 'no-delta',
    verified: false,
    defaultSwitch: false,
    advanceTo: null,
  };
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const { values, tokens } = parseArgs({
    options: {
      base: { type: 'string' },
      checkpoint: { type: 'string' },
      commit: { type: 'string' },
      platform: { type: 'string' },
      scope: { type: 'string' },
      pending: { type: 'string' },
      incoming: { type: 'string' },
      'environment-changed': { type: 'boolean' },
      'method-changed': { type: 'boolean' },
      detail: { type: 'boolean' },
    },
    tokens: true,
  });
  const seen = new Set();
  for (const t of tokens)
    if (t.kind === 'option') {
      if (seen.has(t.name) || !values[t.name])
        throw Error('Missing or repeated option');
      seen.add(t.name);
    }
  const root = process.cwd();
  const prior = values.pending
    ? JSON.parse(readFileSync(localFile(root, values.pending)))
    : [];
  let checkpoint;
  if (values.checkpoint) {
    const path = localFile(root, values.checkpoint);
    if (existsSync(path)) {
      const report = JSON.parse(readFileSync(path));
      checkpoint = report.localReceipts ?? report;
    } else checkpoint = null;
  }
  console.log(
    JSON.stringify(
      catchUp(root, {
        ...values,
        checkpoint,
        prior,
        environmentChanged: values['environment-changed'],
        policyChanged: values['method-changed'],
      }),
      null,
      2,
    ),
  );
}
