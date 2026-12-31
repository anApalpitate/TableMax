import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  writeFileSync,
  mkdirSync,
  rmSync,
  renameSync,
  readFileSync,
  readdirSync,
  unlinkSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { createEfficiencyFixture } from '../../build/efficiency-fixture.mjs';
import {
  historyRange,
  catchUp,
  pendingWork,
  compareIncoming,
  deliveryState,
  previousReaders,
  checkPreviousPoint,
} from './catch-up.mjs';
import { fileRecord } from './evidence.mjs';
import {
  cleanCommit,
  checkSource,
  localCoverage,
  localReceipts,
} from './source-receipts.mjs';
import { TestHistory } from './history.mjs';
import { preparePlan } from './plan.mjs';
import { runPlan } from './run-plan.mjs';

async function fixture(t) {
  const root = await createEfficiencyFixture();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  function git(...args) {
    return execFileSync(
      'git',
      [
        '-c',
        'core.autocrlf=false',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'core.hooksPath=' + join(root, 'hooks-disabled'),
        '-c',
        'user.name=Fixture',
        '-c',
        'user.email=fixture@example.invalid',
        ...args,
      ],
      {
        cwd: root,
        windowsHide: true,
        encoding: 'utf8',
        env: {
          ...process.env,
          GIT_DIR: undefined,
          GIT_COMMON_DIR: undefined,
          GIT_WORK_TREE: undefined,
          GIT_INDEX_FILE: undefined,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    ).trim();
  }
  function edit(path, content) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  function save() {
    git('add', '--all', '--', '.');
    git('commit', '-qm', 'fixture');
    return git('rev-parse', 'HEAD');
  }
  git('init', '-q', '--initial-branch=master');
  edit('apps/server/src/entry.ts', 'base\n');
  edit('docs/tasks/README.md', 'base\n');
  edit('docs/tasks/macos-adaptation.md', 'base\n');
  return { root, git, edit, save, base: save() };
}

test('first-parent union includes merge resolution, deleted and renamed inputs and a reverted data change', async (t) => {
  const { root, git, edit, save, base } = await fixture(t);
  git('switch', '-qc', 'mac');
  edit('games/uno/名字 1.ts', 'one\n');
  const mac = save();
  git('switch', '-q', 'master');
  edit('apps/server/src/entry.ts', 'trial\n');
  save();
  edit('apps/server/src/entry.ts', 'base\n');
  save();
  git('merge', '--no-ff', '-qm', 'reviewed', mac);
  renameSync(
    join(root, 'games/uno/名字 1.ts'),
    join(root, 'games/uno/名字 2.ts'),
  );
  const commit = save();
  const r = historyRange(root, base, commit);
  assert.equal(r.commits, 4);
  assert.equal(r.touched, 5);
  assert.deepEqual(r.net, ['games/uno/名字 2.ts']);
  assert.deepEqual(r.reverted, [
    'apps/server/src/entry.ts',
    'games/uno/名字 1.ts',
  ]);
  const { tasks, requiresReview } = pendingWork(r, {
    target: 'darwin-arm64',
    prior: ['unsubscribe', 'unsubscribe'],
  });
  assert(requiresReview);
  assert.deepEqual(tasks.map((p) => p.id).sort(), [
    'contract',
    'game/uno',
    'old-dependencies',
    'unsubscribe',
  ]);
  assert.equal(historyRange(root, mac, commit).mode, 'baseline');
  assert.equal(historyRange(root, '0'.repeat(40), commit).mode, 'baseline');
  assert.equal(historyRange(root, null, commit).mode, 'baseline');
  assert.throws(() => historyRange(root, base, '--help'));
  assert.equal(
    catchUp(root, { base: commit, platform: 'win32-x64' }).status,
    'no-delta',
  );
  assert.equal(
    catchUp(root, {
      base: commit,
      platform: 'win32-x64',
      environmentChanged: true,
    }).status,
    'review',
  );
  assert.equal(
    catchUp(root, { base: commit, platform: 'win32-x64', policyChanged: true })
      .advanceTo,
    null,
  );
  assert.equal(
    catchUp(root, { base, commit: mac, platform: 'win32-x64' }).status,
    'checkout-required',
  );
  edit('games/uno/名字 2.ts', 'uncommitted\n');
  assert.equal(
    catchUp(root, { base, platform: 'darwin-arm64' }).current,
    false,
  );
  assert.equal(git('rev-parse', 'HEAD'), commit);
});

test('unrelated native work is excluded, shared hooks need both, unresolved failures cannot disappear', () => {
  const r = {
    mode: 'delta',
    paths: [
      'apps/desktop/native/NativeWindow.cs',
      'games/uno/web/a.ts',
      'games/uno/web/b.ts',
      'apps/desktop/tauri-prototype/src/service.rs',
    ],
    changes: [],
    reverted: [],
  };
  const mac = pendingWork(r, {
    target: 'darwin-arm64',
    prior: ['missing-proof'],
  });
  assert(!mac.tasks.some((t) => t.paths.some((p) => p.endsWith('.cs'))));
  assert.deepEqual(
    mac.tasks.map((t) => t.id),
    ['missing-proof', 'game/uno', 'contract'],
  );
  assert.equal(mac.tasks[1].paths.length, 2);
  assert(mac.requiresReview);
  assert.throws(() =>
    pendingWork(r, { target: 'win32-x64', prior: [{ command: 'fake' }] }),
  );
});

test('isolated branches integrate reviewed commits only and refuse a stale advance without rewriting history', async (t) => {
  const { root, git, edit, save, base } = await fixture(t);
  git('switch', '-qc', 'mac');
  edit('games/ra/table.ts', 'mac\n');
  edit('tools/test/registry/macos.mjs', 'mac\n');
  const candidate = save();
  git('switch', '-q', 'master');
  edit('games/uno/table.ts', 'win\n');
  edit('tools/test/registry/windows.mjs', 'win\n');
  const win = save();
  assert.deepEqual(compareIncoming(root, candidate).overlap, []);
  assert.equal(
    compareIncoming(root, candidate).status,
    'new-integration-required',
  );
  assert.throws(() => git('merge', '--ff-only', candidate));
  assert.equal(git('rev-parse', 'HEAD'), win);
  git('switch', '-q', 'mac');
  git('merge', '--no-ff', '-qm', 'integrate', win);
  const integrated = git('rev-parse', 'HEAD');
  assert.notEqual(integrated, candidate);
  git('switch', '-q', 'master');
  git('merge', '--ff-only', integrated);
  assert.equal(git('rev-parse', 'HEAD'), integrated);
  const diff = historyRange(root, base, integrated);
  assert.equal(diff.paths.length, 4);
  assert.equal(readFileSync(join(root, 'games/uno/table.ts'), 'utf8'), 'win\n');
  assert.equal(readFileSync(join(root, 'games/ra/table.ts'), 'utf8'), 'mac\n');
});

test('both real documentation conflicts are reported before writing and the editor preserves both intentions', async (t) => {
  const { root, git, edit, save, base } = await fixture(t);
  const paths = ['docs/tasks/README.md', 'docs/tasks/macos-adaptation.md'];
  git('switch', '-qc', 'mac');
  for (const file of paths) edit(file, '开发应用已跑通\n');
  const candidate = save();
  git('switch', '-q', 'master');
  for (const file of paths) edit(file, '正式导出已移出排期\n');
  edit('docs/independent.md', 'keep');
  const status = git('status', '--porcelain');
  const r = compareIncoming(root, candidate);
  assert.deepEqual(r.overlap, paths);
  assert.equal(r.status, 'single-writer-review');
  assert.equal(git('status', '--porcelain'), status);
  assert.equal(git('rev-parse', 'HEAD'), base);
  for (const [i, file] of paths.entries()) {
    const peer = git('show', candidate + ':' + file);
    const local = readFileSync(join(root, file), 'utf8');
    assert.equal(local, '正式导出已移出排期\n');
    edit(
      file,
      local + peer + '\n[互见](' + paths[1 - i].split('/').at(-1) + ')\n',
    );
  }
  for (const [i, file] of paths.entries()) {
    const body = readFileSync(join(root, file), 'utf8');
    assert(
      body.includes('开发应用已跑通') && body.includes('正式导出已移出排期'),
    );
    assert(body.includes(paths[1 - i].split('/').at(-1)));
  }
  assert.equal(readFileSync(join(root, 'docs/independent.md'), 'utf8'), 'keep');
});
test('shared protocol edits require one writer and an integrated candidate, partial checks do not advance', async (t) => {
  const { root, git, save, edit, base } = await fixture(t);
  const file = 'packages/protocol/src/index.ts';
  git('switch', '-qc', 'mac');
  edit(file, 'mac');
  const candidate = save();
  git('switch', '-q', 'master');
  edit(file, 'windows');
  const head = save();
  assert.deepEqual(compareIncoming(root, candidate).overlap, [file]);
  const plan = catchUp(root, {
    platform: 'darwin-arm64',
    base,
    incoming: candidate,
    prior: ['missing-host-proof'],
  });
  assert.equal(plan.status, 'review');
  assert.equal(plan.defaultSwitch, false);
  assert.equal(plan.advanceTo, null);
  assert.equal(plan.verified, false);
  assert.equal(git('rev-parse', 'HEAD'), head);
  assert.equal(git('rev-parse', 'mac'), candidate);
  assert.equal(readFileSync(join(root, file), 'utf8'), 'windows');
});
test('two development checkouts may read the same revision but an existing reservation blocks a coordinator handoff', async (t) => {
  const both = [await fixture(t), await fixture(t)];
  for (const { edit, save } of both) {
    edit('package.json', '{"version":"1.2.3"}');
    edit('build-version.json', '{"releaseVersion":"1.2.3","revision":9}');
    save();
  }
  const [win, mac] = both;
  for (const [index, { root, git }] of both.entries()) {
    const before = readdirSync(root);
    const state = deliveryState(root, index ? 'darwin-arm64' : 'win32-x64');
    assert.equal(state.buildVersion, '1.2.3.9');
    assert(!state.allocation);
    assert.deepEqual(readdirSync(root), before);
    assert.equal(git('status', '--porcelain'), '');
  }
  win.edit('build-version.reservation.json', '{"source":"unconfirmed"}');
  assert.equal(
    deliveryState(win.root, 'win32-x64').coordinatorHandoff,
    'blocked',
  );
  assert.equal(deliveryState(mac.root, 'darwin-arm64').role, 'development');
  assert.equal(
    readFileSync(join(win.root, 'build-version.reservation.json'), 'utf8'),
    '{"source":"unconfirmed"}',
  );
});

test('old readers are identified from Git text without loading removed source and shallow history expands the baseline', async (t) => {
  const { root, edit, save } = await fixture(t);
  const file = 'games/uno/table/target-view.ts';
  edit(file, "throw Error('never execute historical modules');");
  edit('games/uno/table/consumer.ts', "import './target-view';");
  const base = save();
  unlinkSync(join(root, file));
  edit('games/uno/table/consumer.ts', 'export {}');
  const next = save();
  const range = historyRange(root, base, next);
  const readers = previousReaders(root, range);
  assert.equal(readers.mode, 'review-readers');
  assert.deepEqual(readers.references[0].readers, [
    'games/uno/table/consumer.ts',
  ]);
  edit('.git/shallow', next + '\n');
  assert.equal(historyRange(root, base, next).mode, 'baseline');
});
test('staged changes and their unstaged reversal remain visible to integration review', async (t) => {
  const { root, git, save, edit, base } = await fixture(t);
  const path = 'apps/server/src/entry.ts';
  git('switch', '-qc', 'mac');
  edit(path, 'peer');
  const peer = save();
  git('switch', '-q', 'master');
  assert.equal(cleanCommit(root), base);
  edit(path, 'staged');
  git('add', '--', path);
  edit(path, 'base\n');
  assert.equal(cleanCommit(root), null);
  assert.throws(() => checkSource(root, base), /candidate changed/);
  const result = compareIncoming(root, peer);
  assert.deepEqual(result.overlap, [path]);
  assert.equal(result.unsaved, 1);
  assert.equal(git('show', ':' + path), 'staged');
});
test('only the complete original local receipts can identify a previous point, missing files and partial rounds fall back', async (t) => {
  const { root, edit, save } = await fixture(t);
  const output = 'artifacts/maintenance/test-history';
  edit('.gitignore', 'artifacts/\n');
  const script = 'tools/test/runner/evidence.test.mjs';
  edit(script, "console.log('fixture passed')");
  for (const f of [
    'evidence.mjs',
    'plan.mjs',
    'run-plan.mjs',
    'source-receipts.mjs',
  ]) {
    edit('tools/test/runner/' + f, readFileSync(new URL(f, import.meta.url)));
  }
  const commit = save();
  assert.equal(cleanCommit(root), commit);
  const metadata = {
    id: 'local-fixture',
    script,
    sourceCommit: commit,
    args: [],
    runtime: 'node',
    inputs: { complete: true },
  };
  const scope = 'tooling';
  const target = process.platform + '-' + process.arch;
  const localSelection = {
    target,
    blocked: [],
    obligations: [
      { id: metadata.id, mode: 'automatic', target },
      {
        id: 'other-host',
        target: target === 'win32-x64' ? 'darwin-arm64' : 'win32-x64',
        mode: 'manual',
      },
    ],
  };
  const checks = preparePlan(
    root,
    { version: 2, tests: [metadata], localSelection },
    undefined,
    scope,
  );
  const history = new TestHistory(root, output);
  let r;
  try {
    r = await runPlan(checks, history);
  } finally {
    history.close();
  }
  assert.equal(r.run.state, 'passed');
  const point = r.localReceipts;
  assert.equal(point.commit, commit);
  assert.equal(point.coverage, localCoverage(checks));
  for (const change of [
    (x) => delete x.localSelection,
    (x) => x.localSelection.blocked.push('unknown-reader'),
    (x) =>
      x.localSelection.obligations.push({
        id: 'game/uno',
        mode: 'manual',
        target,
      }),
    (x) =>
      x.localSelection.obligations.push({
        id: 'documents',
        mode: 'manual',
        target: 'portable',
      }),
    (x) =>
      x.localSelection.obligations.push({
        id: 'missing',
        mode: 'automatic',
        target,
      }),
    (x) => (x.localSelection.obligations[0].mode = 'outside'),
    (x) => (x.tests[0].binding.reusable = false),
    (x) => x.tests[0].binding.value.gaps.push('runtime declaration missing'),
    (x) => (x.tests[0].decision = 'reuse'),
  ]) {
    const plan = structuredClone(checks);
    change(plan);
    assert.equal(localCoverage(plan), undefined);
    assert.equal(localReceipts(root, plan, r), undefined);
  }
  const current = point.platform;
  assert(checkPreviousPoint(root, point, current, scope).accepted);
  assert.equal(
    catchUp(root, { checkpoint: point, platform: current, scope }).mode,
    'delta',
  );
  assert.equal(
    catchUp(root, {
      checkpoint: point,
      platform: current,
      scope,
      policyChanged: true,
    }).mode,
    'baseline',
  );
  assert.equal(
    catchUp(root, {
      checkpoint: point,
      platform: current,
      scope,
      environmentChanged: true,
    }).mode,
    'baseline',
  );
  for (const invalid of [
    null,
    { ...point, version: 1 },
    { ...point, coverage: 'a'.repeat(64) },
    { ...point, results: [] },
    { ...point, required: ['local-fixture', 'not-complete'] },
    { ...point, commit: '0'.repeat(40) },
    { ...point, platform: 'wrong' },
  ]) {
    assert(!checkPreviousPoint(root, invalid, current, scope).accepted);
  }
  const proof = point.results[0];
  const planPath = join(root, output, 'runs', r.runId, 'prepared.json');
  const initial = readFileSync(planPath);
  const hidden = JSON.parse(initial);
  hidden.localSelection.obligations.push({
    id: 'game/uno',
    target,
    mode: 'manual',
  });
  writeFileSync(planPath, JSON.stringify(hidden));
  assert(!checkPreviousPoint(root, point, current, scope).accepted);
  const changed = JSON.parse(initial);
  changed.tests.push({ ...changed.tests[0], id: 'missing' });
  writeFileSync(planPath, JSON.stringify(changed));
  assert(!checkPreviousPoint(root, point, current, scope).accepted);
  writeFileSync(planPath, initial);
  assert(checkPreviousPoint(root, point, current, scope).accepted);
  assert.equal(fileRecord(root, proof.path).sha256, proof.sha256);
  const receipt = JSON.parse(readFileSync(join(root, proof.path)));
  unlinkSync(join(root, receipt.artifacts[0].path));
  assert(!checkPreviousPoint(root, point, current, scope).accepted);
  const result = catchUp(root, { checkpoint: point, platform: current, scope });
  assert.equal(result.mode, 'baseline');
  assert.equal(result.advanceTo, null);
  assert(!result.defaultSwitch && result.requiresReview);
});
