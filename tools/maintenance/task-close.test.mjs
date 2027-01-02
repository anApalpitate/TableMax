import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { resolve, dirname, relative } from 'node:path';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  utimesSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs';
import {
  beginTask,
  checkRoundBudget,
  retention,
  activeTask,
  recordOutputs,
  recordRuntime,
  restartAssemblyKey,
  recordPilotEntry,
  recordTestWebCopy,
  recordTestShell,
  recordServerTest,
  recordFixtureProgram,
  recordSignedCheck,
  recordWizardChecks,
  recordScene,
  hash,
  taskPaths,
  safe,
  snapshot,
} from './task-outputs.mjs';
import { closeTask, recoverTasks } from './task-close.mjs';
import { reviewRetention, compactRuns } from './retention.mjs';
import { finishCoordinator } from './lifecycle.mjs';
import { auditTaskDelivery } from './task-delivery.mjs';
import { EvidenceIndex, keyOf } from '../test/runner/evidence.mjs';
import { captureReportScreenshot } from '../test/support/report-screenshots.mjs';

function fixture(t, id = 'alpha') {
  const relativeBase = relative(
    process.cwd(),
    resolve(process.env.TABLEMAX_TASK_TMP ?? 'tmp'),
  ).replaceAll('\\', '/');
  assert.match(relativeBase, /^tmp(?:\/[a-z][a-z0-9-]{0,69})?$/);
  const base = safe(process.cwd(), relativeBase);
  mkdirSync(base, { recursive: true });
  const root = mkdtempSync(base + '/task-close-test-');
  t.after(() => {
    assert.equal(dirname(root), base);
    rmSync(root, { recursive: true, force: true });
  });
  beginTask(root, id);
  const { work, output, control } = taskPaths(id);
  const put = (p, text = 'ok') => {
    const file = resolve(root, p);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text));
  };
  function passedRun(owner = id) {
    const run = '11111111-1111-1111-1111-111111111111';
    const base = 'artifacts/maintenance/test-history/runs/' + run + '/';
    const report = base + 'results.json';
    put(report, { run: { id: run, state: 'passed' } });
    recordOutputs(root, owner, 'verification', [report], {
      run,
      state: 'passed',
    });
    return { run, base };
  }
  function runInTask(source, run = '') {
    const env = {
      ...process.env,
      TABLEMAX_TASK_ID: id,
      TABLEMAX_TEST_HISTORY_RUN_ID: run,
    };
    delete env.TABLEMAX_TEST_HISTORY_DIR;
    execFileSync(process.execPath, ['--input-type=module', '-e', source], {
      cwd: root,
      env,
      windowsHide: true,
    });
  }
  const has = (p) => existsSync(resolve(root, p));
  const close = (args = {}) => closeTask(root, id, { apply: true, ...args });
  const delivery = {
    version: 1,
    taskId: id,
    type: 'change',
    temporary: { summary: control + '/summary.json' },
  };
  const path = work + '/scratch/report.log';
  put(path);
  const register = (disposable = false) =>
    recordOutputs(root, id, 'scratch', [path], { disposable });
  return {
    root,
    id,
    work,
    output,
    control,
    put,
    passedRun,
    runInTask,
    has,
    close,
    delivery,
    path,
    register,
  };
}

test('task-scoped restart copies bind the complete input list, never adjacent profiles', (t) => {
  const { root, id, work, close, put, has } = fixture(t);
  const records = ['web/index.html', 'package.json'].map((path) => ({
    path,
    bytes: 2,
    sha256: hash('ok'),
  }));
  const dir = 'desktop/.assemblies/tauri-' + restartAssemblyKey(records);
  const prefix = work + '/' + dir + '/';
  for (const r of records) put(prefix + r.path);
  put(prefix + 'profile');
  assert.throws(
    () => recordRuntime(root, id, dir, records.slice(0, 1)),
    /fingerprint/,
  );
  assert.throws(() =>
    recordRuntime(
      root,
      id,
      dir,
      records.map((r) => ({ ...r, bytes: 3 })),
    ),
  );
  const profile = [{ path: 'profile', bytes: 2, sha256: hash('ok') }];
  assert.throws(
    () =>
      recordRuntime(
        root,
        id,
        'desktop/.assemblies/tauri-' + restartAssemblyKey(profile),
        profile,
      ),
    /Unrecognized/,
  );
  recordRuntime(root, id, dir, records.reverse());
  close();
  assert(has(prefix + 'profile'));
  assert(!has(prefix + 'web/index.html'));
  assert(!has(prefix + 'package.json'));
});
test('scene tool ownership cannot include a different archive, editor, cache or neighbour', (t) => {
  const { root, id, work, put, close, has } = fixture(t);
  for (const name of [
    'godot.zip',
    'editor/Godot_v4.8-stable_win64.exe',
    'editor/Godot_v4.8-stable_win64_console.exe',
    'editor/other.exe',
    'other.zip',
    'editor/_sc_',
  ]) {
    const path = work + '/' + name;
    put(path, 'not the official compiler');
    assert.throws(
      () => recordOutputs(root, id, 'scene-tool', [path]),
      /Unverified scene compiler|Unrecognized scene-tool/,
    );
  }
  assert.throws(
    () =>
      recordOutputs(root, id, 'scene-tool', [
        '.cache/godot-web/4.8-stable/Godot_v4.8-stable_win64.exe',
      ]),
    /Unrecognized/,
  );
  close();
  assert(has(work + '/godot.zip'));
  assert(has(work + '/editor/other.exe'));
});
test('touched scratch tools require explicit protection, never retirement', (t) => {
  const { root, path, close, register, has } = fixture(t);
  register();
  utimesSync(resolve(root, path), 1000, 1000);
  assert.throws(() => close(), /Task output changed/);
  assert(has(path));
  const receipt = close({
    keep: [path],
    reason: 'author review until next verification',
  });
  assert(has(path));
  assert.equal(
    receipt.retained.find((f) => f.path === path).mtime,
    snapshot(root, path).mtime,
  );
  const other = fixture(t);
  other.register();
  other.put(other.path, 'no');
  assert.throws(
    () => other.close({ keep: [other.path], reason: 'review' }),
    /Retained tool changed/,
  );
  assert(other.has(other.path));
});

test('fixture program disposal enforces identity, path and all member digests', (t) => {
  const { root, id, work, output, put, close, has } = fixture(
    t,
    'installation-user-' + 'a'.repeat(32),
  );
  const folder = 'installation-verify-x6kbYH',
    base = work + '/' + folder + '/',
    target = base + '程序 目录/',
    proof = output + '/standard/';
  const app = proof + 'verified-runtime/';
  const fixtureId = '{ABFDE9A8-48D2-48D5-BC51-2A2D03F0D4F5}';
  const path = 'web/index.html',
    marker = target + 'data/.uninstalled.json';
  const record = { path, bytes: 2, sha256: hash('ok') };
  const manifest = {
    root: resolve(root, target),
    boxRoot: resolve(root, target + 'data'),
    installationId: 'new',
    payloadManifestSha256: hash('payload'),
    files: [{ ...record, path: 'data/app/' + path }],
  };
  put(base + 'install.log');
  put(target + '朋友资料.txt', 'Preserved unrelated original\n');
  put(target + 'data/.installer-receipt.json', {
    productId: fixtureId,
    installationId: 'new',
    sha256: hash('installer'),
  });
  put(proof + 'installer-logs/index.json', {
    installerSha256: hash('installer'),
    logs: {
      install: {
        sourcePath: resolve(root, base + 'install.log'),
        sha256: hash('ok'),
      },
    },
  });
  put(proof + 'proof.json', {
    result: 'passed',
    fixture: true,
    isolatedWindows: false,
    productId: fixtureId,
    uninstalled: true,
    postUninstallReinstall: {
      result: 'passed',
      installationId: 'new',
      finalUninstalled: true,
    },
    installerSha256: hash('installer'),
    installRoot: manifest.root,
    verifiedRuntime: {
      executableSha256: hash('installer'),
      path: resolve(root, app),
      files: [record],
      payloadManifestSha256: hash('payload'),
    },
  });
  const bind = () => recordFixtureProgram(root, id, folder, 'standard');
  put(app + path);
  put(marker, {
    ...manifest,
    productId: '{DB749B9D-7D43-4F50-9FBD-551C9E8EF48D}',
  });
  assert.throws(bind);
  put(marker, { ...manifest, productId: fixtureId });
  put(app + path, 'changed');
  assert.throws(bind);
  assert.throws(() => recordOutputs(root, id, 'fixture-program', [app + path]));
  assert.throws(() =>
    recordFixtureProgram(root, id, '../untrusted', 'standard'),
  );
  put(app + path);
  put(target + 'unins000.exe');
  assert.throws(bind);
  unlinkSync(resolve(root, target + 'unins000.exe'));
  put(app + 'additional.txt');
  bind();
  close();
  assert(!has(app + path) && has(app + 'additional.txt') && has(marker));
});

for (const code of [4, 7])
  test(
    'failed test install requires one matching transaction, code ' + code,
    (t) => {
      const { root, id, work, output, put, close, has } = fixture(
        t,
        'installation-user-' + 'b'.repeat(32),
      );
      const folder = 'installation-verify-E3gyuP';
      const base = work + '/' + folder + '/';
      const install = base + '程序 目录/';
      const transaction =
        install +
        'data/.installation-transactions/11111111-1111-1111-1111-111111111111/';
      const wizard = work + '/wizard-fixture-g1hBjT/';
      const productId = '{ABFDE9A8-48D2-48D5-BC51-2A2D03F0D4F5}';
      const path = 'data/app/web/index.html';
      const manifest = {
        root: resolve(root, install),
        boxRoot: resolve(root, install + 'data'),
        productId,
        installationId: 'x',
        payloadManifestSha256: hash('payload'),
        files: [{ path, bytes: 2, sha256: hash('ok') }],
      };
      const receipt = {
        productId,
        installationId: 'x',
        sha256: hash('fixture'),
      };
      const executable = wizard + 'TableMax-installation-fixture.exe';
      put(wizard + 'installation-fixture-manifest.json', manifest);
      put(base + 'install.log');
      put(install + '朋友资料.txt', 'Preserved unrelated original\n');
      put(install + 'data/.install.json', manifest);
      put(install + 'data/.installer-receipt.json', receipt);
      put(install + path);
      put(output + '/failed/installer-logs/index.json', {
        sourceExecutable: resolve(root, executable),
        installerSha256: receipt.sha256,
        logs: {
          install: {
            sourcePath: resolve(root, base + 'install.log'),
            sha256: hash('ok'),
            process: { result: 'failed', code },
          },
        },
      });
      const bind = () => recordFixtureProgram(root, id, folder, 'failed');
      const state = {
        root: manifest.root,
        dataDirectory: manifest.boxRoot,
        phase: code === 7 ? 'health-failed' : 'completed',
      };
      put(transaction + 'state.json', { ...state, phase: 'installing' });
      put(transaction + 'target.json', manifest);
      put(transaction + 'target-receipt.json', receipt);
      if (code === 7) put(transaction + 'next-files/' + path);
      put(executable, 'fixture');
      assert.throws(bind);
      put(transaction + 'state.json', state);
      put(executable, 'other installer');
      assert.throws(bind);
      put(executable, 'fixture');
      put(transaction + 'target-receipt.json', {
        ...receipt,
        installationId: 'other',
      });
      assert.throws(bind);
      put(transaction + 'target-receipt.json', receipt);
      bind();
      close();
      assert(!has(install + path) && !has(transaction + 'next-files/' + path));
      assert(
        has(executable) &&
          has(install + 'data/.install.json') &&
          has(install + '朋友资料.txt'),
      );
    },
  );
test('avatar upload fixtures keep neighbouring files and reject an edited entry page', (t) => {
  const { root, id, work, put, close, has } = fixture(t);
  const page = work + '/scratch/tablemax-avatar-page-u12Hv3/index.html';
  const base = work + '/scratch/tablemax-avatar-upload-h6ak3x/';
  const data = base + 'room.sqlite';
  const unknown = base + 'another.sqlite';
  put(page, '<html>not the fixture</html>');
  assert.throws(() => recordTestShell(root, id, page));
  put(page, '<html>avatar upload</html>');
  recordTestShell(root, id, page);
  put(data);
  put(unknown);
  assert.throws(() => recordOutputs(root, id, 'service', [unknown]));
  recordOutputs(root, id, 'service', [data]);
  close();
  assert(!has(page) && !has(data) && has(unknown));
});

test('only the verified server fixture pair in a passing local test run is retired', (t) => {
  const { root, id, work, put, has, close } = fixture(t);
  const run = '12345678-1111-1111-1111-111111111111';
  const report =
    'artifacts/maintenance/test-history/runs/' + run + '/results.json';
  const started = new Date(Date.now() - 2000).toISOString();
  const data = 'tablemax-avatar-data-test00',
    web = 'tablemax-avatar-web-test01';
  const base = work + '/scratch/' + data + '/',
    page = work + '/scratch/' + web + '/index.html';
  put(page, '<html>local avatar fixture</html>');
  put(base + '.tablemax-data.json', {
    schemaVersion: 1,
    foundationFormat: 2,
    roomFormat: 3,
    buildSha256: '1'.repeat(64),
  });
  const log = base + 'logs/service.log';
  put(log, { event: 'service-stopped', at: new Date().toISOString() });
  for (const file of ['room.sqlite', 'foundation.sqlite'])
    put(base + file, 'SQLite format 3\0');
  put(report, {
    run: {
      id: run,
      state: 'passed',
      started,
      finished: new Date(Date.now() + 2000).toISOString(),
    },
    cases: [{ file: 'apps/server/src/avatar.test.ts', status: 'passed' }],
  });
  const claim = () => recordServerTest(root, id, run, data, web);
  assert.throws(claim, /Unregistered/);
  recordOutputs(root, id, 'verification', [report], { run, state: 'passed' });
  assert.throws(() =>
    recordServerTest(root, id, run, data, 'tablemax-web-test00'),
  );
  assert.throws(() =>
    recordOutputs(root, id, 'server-test', [base + 'room.sqlite']),
  );
  put(log, { event: 'service-ready', at: started });
  assert.throws(claim);
  put(log, { event: 'service-stopped', at: started });
  put(page, '<html>review</html>');
  assert.throws(claim);
  put(page, '<html>local avatar fixture</html>');
  const wal = base + 'room.sqlite-wal';
  put(wal, 'not empty');
  put(base + 'room.sqlite-shm', '0'.repeat(32768));
  assert.throws(claim);
  put(wal, '');
  claim();
  close();
  assert(!has(page) && !has(log) && !has(wal) && !has(base + 'room.sqlite'));
});

test('only inert server shells and exact registered staging copies may be retired', (t) => {
  const { root, id, work, put, close, has } = fixture(t);
  const path = work + '/scratch/room-sync-web-ABC123/index.html';
  put(path, '<html>review</html>');
  assert.throws(() => recordTestShell(root, id, path));
  assert.throws(() => recordOutputs(root, id, 'test-shell', [path]));
  put(path, '<html>room sync fixture</html>');
  recordTestShell(root, id, path);
  const names = ['assets/a.js', 'index.html'];
  const sig = hash(JSON.stringify(names.map((f) => [f, hash(f)])));
  const stage = work + '/pending-web-ABC123/',
    original = work + '/web-' + sig + '/';
  for (const name of names) {
    put(stage + name, name);
    put(original + name, name);
  }
  const bind = () => recordTestWebCopy(root, id, 'pending-web-ABC123');
  assert.throws(bind);
  recordOutputs(
    root,
    id,
    'bundle',
    names.map((f) => original + f),
  );
  put(stage + names[0], 'unexpected');
  assert.throws(bind);
  put(stage + names[0], names[0]);
  bind();
  close();
  assert(!has(path) && !has(stage + names[0]) && !has(stage + names[1]));
});

test('only exact signed test plans owned by this task can be retired', (t) => {
  const { root, id, work, close, has, put } = fixture(t);
  const plan = (folder, args) => ({
    version: 2,
    tests: [
      {
        id: 'seats-a',
        runtime: 'node',
        nodeArgs: ['--import=tsx'],
        script: 'tools/test/platform/verify-save-storage-games.mjs',
        args: [folder + '/source-runtime-AB1234/app', ...args],
      },
    ],
  });
  const file = work + '/seats-a.json';
  put(file, plan(work, ['--seated=seats-a']));
  recordOutputs(root, id, 'plan', [file]);
  close();
  assert(!has(file));
  for (const [folder, args] of [
    ['tmp/beta', []],
    [work, ['--seated=wrong']],
    [work, ['--seated=seats-a', 'more']],
  ]) {
    const bad = fixture(t);
    bad.put(file, plan(folder, args));
    recordOutputs(bad.root, bad.id, 'plan', [file]);
    assert.throws(() => bad.close(), /Unexpected scene plan/);
    assert(bad.has(file));
  }
});

test('direct scenes without a selection require matching scope, round, arguments and owned evidence', (t) => {
  for (const variant of [
    'exact',
    'other-task',
    'other-round',
    'other-evidence',
    'wrong-scope',
    'changed-args',
    'missing-receipt',
    'failed',
  ]) {
    const { root, id, work, output, put, close, has } = fixture(t);
    const file = work + '/direct.json';
    const report = output + '/ui/first/report.json';
    const item = {
      id: 'lobby',
      runtime: 'node',
      nodeArgs: ['--import=tsx'],
      script: 'tools/test/box/verify-lobby-details.mjs',
      args: [
        variant === 'other-task' ? 'beta' : id,
        variant === 'other-round' ? 'second' : 'first',
      ],
      evidence: [
        report,
        (variant === 'other-evidence'
          ? 'artifacts/maintenance/other'
          : output) + '/ui/first/inputs.json',
      ],
    };
    put(file, { version: 2, tests: [item] });
    put(report, { result: 'passed' });
    const run = '11111111-1111-1111-1111-111111111111';
    const base = 'artifacts/maintenance/test-history/runs/' + run + '/';
    const scope = 'full';
    const state = variant === 'failed' ? 'failed' : 'passed';
    put(base + 'prepared.json', {
      scope,
      tests: [
        {
          ...item,
          args: variant === 'changed-args' ? [id, 'alien'] : item.args,
        },
      ],
    });
    put(base + 'results.json', { run: { id: run, state }, scope });
    if (variant !== 'missing-receipt')
      recordOutputs(
        root,
        id,
        'verification',
        [base + 'prepared.json', base + 'results.json'],
        {
          run,
          state,
          command: [variant === 'wrong-scope' ? '--scope=box' : '--scope=full'],
        },
      );
    // Register after the producer. Validation must not depend on journal order.
    recordOutputs(root, id, 'plan', [file]);
    if (variant === 'exact') close();
    else assert.throws(() => close(), /Unexpected scene plan/);
    assert.equal(has(file), variant !== 'exact');
    assert(has(report));
  }
});

test('migration checks retire only an exact, verified environment-bound plan', (t) => {
  for (const variant of ['passed', 'extra-arg', 'foreign', 'missing-receipt']) {
    const { root, id, work, put, close, has } = fixture(t);
    const file = work + '/gate.json';
    const tests = [
      'tools/release/installation-package.test.mjs',
      'tools/test/installation/native-migration-lease-harness.mjs',
    ].map((script, i) => ({
      id: i ? 'helper' : 'package',
      runtime: 'node',
      nodeArgs: i ? [] : ['--test'],
      args: variant === 'extra-arg' ? ['--other'] : [],
      script:
        variant === 'foreign' ? 'tools/test/installation/other.mjs' : script,
      envKeys: ['DOTNET_ROOT', 'TABLEMAX_PACKAGE_TASK_ROOT'],
    }));
    const run = '11111111-1111-1111-1111-111111111111';
    const base = 'artifacts/maintenance/test-history/runs/' + run + '/';
    put(base + 'prepared.json', { tests, scope: 'full' });
    put(base + 'results.json', {
      run: { id: run, state: 'passed' },
      scope: 'full',
    });
    if (variant !== 'missing-receipt')
      recordOutputs(
        root,
        id,
        'verification',
        [base + 'prepared.json', base + 'results.json'],
        { run, state: 'passed', command: ['--scope=full'] },
      );
    put(file, { version: 2, tests });
    recordOutputs(root, id, 'plan', [file]);
    const other = work + '/native-migration-lease-abcd12/unknown';
    put(other);
    if (variant === 'passed') close();
    else assert.throws(() => close(), /Unexpected scene plan/);
    assert.equal(has(file), variant !== 'passed');
    assert(has(other));
  }
});

test('a failed direct run can only keep its exact plan, never dispose of it or its receipts', (t) => {
  const { root, id, work, output, put, close, has } = fixture(t);
  const file = work + '/direct.json';
  const item = {
    id: 'lobby',
    runtime: 'node',
    nodeArgs: ['--import=tsx'],
    script: 'tools/test/box/verify-lobby-details.mjs',
    args: [id, 'first'],
    evidence: ['report.json', 'inputs.json'].map(
      (n) => output + '/ui/first/' + n,
    ),
  };
  put(file, { version: 2, tests: [item] });
  recordOutputs(root, id, 'plan', [file]);
  const run = '11111111-1111-1111-1111-111111111111';
  const base = 'artifacts/maintenance/test-history/runs/' + run + '/';
  const scope = 'box,shared,game:pokemon-encounters';
  put(base + 'results.json', { scope, run: { id: run, state: 'failed' } });
  recordOutputs(root, id, 'verification', [], {
    run,
    state: 'failed',
    command: ['--scope=' + scope],
  });
  const keep = {
    keep: [file],
    reason: 'Review with failed record until triage',
  };
  put(base + 'prepared.json', {
    scope,
    tests: [{ ...item, args: [id, 'other'] }],
  });
  assert.throws(() => close(keep), /Unexpected scene plan/);
  put(base + 'prepared.json', { scope, tests: [item] });
  assert.throws(() => close(), /Unexpected scene plan/);
  close(keep);
  assert(
    has(file) && has(base + 'results.json') && has(base + 'prepared.json'),
  );
});

test('component plan retirement requires an owned run and never claims its output', (t) => {
  for (const variant of [
    'exact',
    'other-root',
    'other-report',
    'arguments',
    'wrong-scope',
    'missing-run',
  ]) {
    const { root, id, work, output, put, close, has } = fixture(t);
    const file = work + '/layout.json';
    const report = output + '/layout/report.json';
    const item = {
      id: 'layout',
      script: 'tools/test/platform/verify-public-screen-retirement-ui.mjs',
      runtime: 'node',
      args: [
        '--task=' + (variant === 'other-root' ? work + '-foreign' : work),
        '--phase=layout-baseline',
      ],
      evidence: [
        variant === 'other-report' ? output + '/../other/report.json' : report,
      ],
    };
    put(file, { version: 2, tests: [item] });
    put(report, { result: 'failed' });
    recordOutputs(root, id, 'plan', [file]);
    const run = '11111111-1111-1111-1111-111111111111';
    const base = 'artifacts/maintenance/test-history/runs/' + run + '/';
    const scope = 'full';
    put(base + 'prepared.json', {
      scope,
      tests: [
        {
          ...item,
          args: variant === 'arguments' ? [...item.args, '--extra'] : item.args,
          decision: 'execute',
        },
      ],
    });
    put(base + 'results.json', { run: { id: run, state: 'failed' }, scope });
    if (variant !== 'missing-run')
      recordOutputs(root, id, 'verification', [], {
        run,
        state: 'failed',
        command: [variant === 'wrong-scope' ? '--scope=box' : '--scope=full'],
      });
    if (variant === 'exact') close();
    else assert.throws(() => close(), /Unexpected scene plan/);
    assert.equal(has(file), variant !== 'exact');
    assert(has(report) && has(base + 'results.json'));
  }
});

test('pilot registration rejects reviews, arbitrary paths and changed launch pages', (t) => {
  const { root, id, work, put, close, has } = fixture(t);
  const file = work + '/pilot-transport-a12BC3/web/index.html';
  const unexpected = work + '/scratch/other/index.html';
  put(file, '<p>Review</p>');
  assert.throws(() => recordPilotEntry(root, id, file));
  assert.throws(() => recordPilotEntry(root, id, unexpected));
  assert.throws(() => recordOutputs(root, id, 'pilot-entry', [file]));
  put(file, '<!doctype html><p>Pilot</p>');
  recordPilotEntry(root, id, file);
  put(file, '<html>Changed</html>');
  assert.throws(() => close(), /changed/i);
  assert(has(file));
});

for (const [game, style] of [
  ['manila', 'web/official-Dvv-9xUo.css'],
  ['modern-art', 'web/AuctionSpotlight-C1FoopSM.css'],
])
  test(
    'a successful synthetic save is bound to the isolated app and its build identity for ' +
      game,
    (t) => {
      const { root, id, work, close, has, put } = fixture(t);
      const directory = 'save-verification-AS3456',
        runtime = 'source-runtime-Z7gH12';
      const app = work + '/' + runtime + '/app';
      const path = work + '/' + directory;
      const dataIdentity = { buildSha256: hash('[]'), buildVersion: '1.0.9.4' };
      const code = 'c'.repeat(64);
      const releases = [{ gameId: game, code, releaseId: 'a'.repeat(64) }];
      const chunks = [
        'web/assets/table-Abc_9.js',
        'web/assets/guide-G0.js',
        'web/table-def.css',
        style,
      ];
      const blobs = [
        {
          id: code,
          kind: 'code',
          files: chunks.map((path) => ({ path, sha256: hash('ok') })),
        },
      ];
      put(work + '/' + runtime + '/source-runtime.json', {
        kind: 'isolated-source-test',
        app: resolve(root, app),
        verification: { passed: true },
        files: [],
        buildVersion: dataIdentity.buildVersion,
      });
      put(app + '/preinstalled-games/catalog.json', {
        payload: { releases, blobs },
      });
      const marker = path + '/' + game + '-default/.tablemax-data.json';
      const db = path + '/' + game + '-default/room.sqlite';
      const proof = path + '/verification.json';
      const report = {
        dataIdentity,
        status: 'passed',
        results: [
          {
            releaseId: releases[0].releaseId,
            rollback: true,
            key: game + '-default',
          },
        ],
      };
      const register = () =>
        recordSignedCheck(root, id, directory, runtime, null);
      put(db);
      assert.throws(() => recordOutputs(root, id, 'signed-check', [db]));
      put(marker, dataIdentity);
      put(proof, { ...report, status: 'failed' });
      assert.throws(register);
      put(proof, report);
      put(marker, { ...dataIdentity, buildSha256: 'b'.repeat(64) });
      assert.throws(register);
      assert(has(db));
      put(marker, dataIdentity);
      const extracted = path + '/games/' + game + '/blobs/' + code + '/';
      for (const file of chunks) put(extracted + file);
      put(extracted + style, 'changed');
      assert.throws(register, /Unexpected signed code member/);
      put(extracted + style);
      put(extracted + chunks[0], 'changed');
      assert.throws(register, /Unexpected signed code member/);
      put(extracted + chunks[0]);
      const unrelated = extracted + 'web/assets/table-foreign.js';
      put(unrelated);
      assert.throws(register, /Unexpected signed code member/);
      unlinkSync(resolve(root, unrelated));
      register();
      const foreign = path + '/unrelated/room.sqlite';
      put(foreign);
      close();
      assert(!has(db) && has(foreign));
    },
  );

test('successful receipts expire only after review and leave a non-reusable ID', (t) => {
  const { root, id, control, register, close, has } = fixture(t);
  register();
  const result = close();
  assert.equal(result.retention.kind, 'success');
  const file = control + '/summary.json';
  const now = Date.parse(result.retention.reviewAt) + 1;
  assert.deepEqual(reviewRetention(root, { now }).expired, [id]);
  assert(has(file));
  assert.equal(reviewRetention(root, { apply: true }).applied, false);
  assert.equal(reviewRetention(root, { now, apply: true }).applied, true);
  assert(!has(control));
  assert.throws(() => beginTask(root, id), /fresh/);
  assert.throws(() => activeTask(root, id), /retired/);
  assert.deepEqual(
    recoverTasks(root, () => false),
    [],
  );
});

test('expired residue, declared keeps, failure and open tasks require review', (t) => {
  const { root, id, path, register, close, has } = fixture(t);
  register();
  close({ keep: [path], reason: 'Reader until next check' });
  beginTask(root, 'failed');
  recordOutputs(root, 'failed', 'scene', [], { status: 'failed', run: 'a' });
  closeTask(root, 'failed', { apply: true });
  beginTask(root, 'waiting');
  const later = reviewRetention(root, {
    now: Date.now() + 8 * 86400000,
    apply: true,
  });
  assert.deepEqual(later.expired, []);
  assert.deepEqual(later.review.map((r) => r.reason).sort(), [
    'open',
    'retained',
    'review',
  ]);
  assert(has(path) && has(taskPaths(id).control));
});

test('stale receipts are not deleted after modification or a new reader', (t) => {
  const { root, id, control, register, put, close, has } = fixture(t);
  register();
  close();
  const now = Date.now() + 8 * 86400000;
  assert.throws(
    () =>
      reviewRetention(root, {
        now,
        apply: true,
        beforeApply: () => put('tmp/' + id + '/new.txt'),
      }),
    /changed/,
  );
  assert(has(control + '/consumed.json'));
  put(control + '/summary.json', '{}');
  const receipt = reviewRetention(root, { now, apply: true });
  assert.equal(receipt.expired.length, 0);
  assert.equal(receipt.review.length, 1);
});

test('the recent count limit, round budget and summary cap bound repeated passes', (t) => {
  const { root, register, id, close } = fixture(t);
  register();
  assert.throws(() => checkRoundBudget(root, id, 1), /budget/);
  close();
  for (let n = 0; n < retention.recent + 1; n++) {
    const key = 'repeat-' + n;
    beginTask(root, key);
    closeTask(root, key, { apply: true });
  }
  const now = Date.now() + 3600000;
  assert.equal(reviewRetention(root, { now, apply: true }).expired.length, 2);
  assert.equal(reviewRetention(root, { now }).expired.length, 0);
  const big = compactRuns(
    Array.from({ length: 2000 }, (_, i) => ({
      state: 'passed',
      run: String(i),
      passed: 2,
    })),
  );
  assert.equal(big.totals.passed, 4000);
  assert.equal(big.omittedRuns, 2000);
  assert(Buffer.byteLength(JSON.stringify(big)) < 1024);
});

test('a completed automatic no-op leaves no log directory, blocked work stays', (t) => {
  const { root, put, has } = fixture(t);
  const folder =
    'artifacts/maintenance/v1.0.9/automatic-maintenance/1000-12345678-1234-1234-1234-123456789012';
  const marker = folder + '/coordinator.json';
  put(marker, { pid: process.pid });
  const owner = snapshot(root, marker);
  put(folder + '/task.log');
  const finish = () => finishCoordinator(root, resolve(root, folder), owner);
  put(folder + '/result.json', { result: 'blocked' });
  assert.equal(finish(), false);
  assert(has(folder));
  put(folder + '/result.json', { result: 'completed', errors: [] });
  assert.equal(finish(), true);
  assert(!has(folder));
});

test('a tracked reader protects the original receipt and an unlisted run file cannot disappear', (t) => {
  const { root, id, put, control, register, close, has, passedRun } =
    fixture(t);
  register();
  close();
  // The caller may run inside an explicit work tree. Neither git add nor
  // the retention scan may use the caller's repository or index.
  const inherited = Object.entries(process.env).filter(([key]) =>
    /^GIT_(?:DIR|COMMON_DIR|WORK_TREE|INDEX_FILE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|PREFIX)$/i.test(
      key,
    ),
  );
  for (const [key] of inherited) delete process.env[key];
  t.after(() => {
    for (const [key, value] of inherited) process.env[key] = value;
  });
  execFileSync('git', ['init', '--quiet'], { cwd: root, windowsHide: true });
  assert.equal(
    resolve(
      execFileSync('git', ['rev-parse', '--show-toplevel'], {
        cwd: root,
        encoding: 'utf8',
        windowsHide: true,
      }).trim(),
    ),
    resolve(root),
  );
  put('README.md', '[audit](' + control + '/summary.json)');
  execFileSync('git', ['add', 'README.md'], { cwd: root, windowsHide: true });
  const audit = reviewRetention(root, {
    now: Date.now() + 8 * 86400000,
    apply: true,
  });
  assert.deepEqual(audit.expired, []);
  assert.equal(audit.review[0].id, id);
  assert(has(control + '/summary.json'));
  beginTask(root, 'other');
  const { run, base } = passedRun('other');
  put(base + 'extra.bin', '1234');
  const result = closeTask(root, 'other', { apply: true });
  assert.equal(result.retention.kind, 'review');
  assert.deepEqual(result.outside, [{ run, count: 1, bytes: 4 }]);
  assert(has(base + 'extra.bin'));
});

test('reusable proof belongs only to its active task and disappears on close', (t) => {
  const { work, register, close, has, path, runInTask } = fixture(t);
  const evidence = new URL('../test/runner/evidence.mjs', import.meta.url).href;
  register();
  const binding = { test: 'reuse' };
  runInTask(`
    import assert from 'node:assert/strict';
    import {EvidenceIndex,keyOf} from ${JSON.stringify(evidence)};
    const value=${JSON.stringify(binding)};
    const index=new EvidenceIndex(process.cwd());
    const item={value,key:keyOf(value),reusable:true};
    index.save(item,[${JSON.stringify(path)}]);
    assert(index.find(item).proof);
  `);
  const index = work + '/reuse/' + keyOf(binding) + '.json';
  assert(has(index));
  close();
  assert(!has(index) && !has('artifacts/maintenance/test-history/evidence'));
});
test('preview, immediate close, compact audit, single use and no claim on existing tasks', (t) => {
  const { root, id, control, path, register, close, delivery, has } =
    fixture(t);
  assert.throws(() => beginTask(root, id));
  register();
  assert.equal(close({ apply: false }).count, 1);
  assert(has(path));
  assert.equal(close().bytes, 2);
  assert(!has(path));
  assert(has(control + '/summary.json'));
  assert.equal(auditTaskDelivery(root, delivery).failed, false);
  assert.throws(() => close());
  assert.throws(() => recordOutputs(root, id, 'scratch', [path]));
});
test('cross-task and unlisted files stay, late changes block deletion before consumption', (t) => {
  const { root, id, work, path, control, register, put, has, delivery, close } =
    fixture(t);
  beginTask(root, 'beta');
  const other = 'tmp/beta/scratch/report.log';
  put(other);
  assert.throws(() => recordOutputs(root, id, 'scratch', [other]));
  assert.throws(() =>
    recordOutputs(root, id, 'scratch', [work + '/scratch/../other.log']),
  );
  register();
  assert.throws(() => close({ beforeApply: () => put(path, 'changed') }));
  assert(!has(control + '/consumed.json'));
  assert(has(path) && has(other));
  assert(auditTaskDelivery(root, delivery).failed);
});
test('explicit keep and unknown files are reported, mutation invalidates delivery', (t) => {
  const { root, path, work, register, close, delivery, has, put } = fixture(t);
  const unknown = work + '/user.sqlite';
  put(unknown);
  register();
  const result = close({ keep: [path] });
  assert.equal(result.status, 'remaining');
  assert(has(unknown) && has(path));
  assert.deepEqual(result.unknown, [unknown]);
  assert(!auditTaskDelivery(root, delivery).failed);
  put(path, 'changed');
  assert(auditTaskDelivery(root, delivery).failed);
});
test('junction and nested repository prevent retirement', (t) => {
  const { root, work, path, register, close, has, put } = fixture(t);
  register();
  const link = resolve(root, work, 'jump');
  symlinkSync(resolve(root, work, 'scratch'), link, 'junction');
  assert.throws(() => close());
  unlinkSync(link);
  put(work + '/scratch/.git');
  assert.throws(() => close());
  assert(has(path));
});
test('next start respects live producers, skips ordinary outputs, recovers orphan only once', (t) => {
  const { root, path, register, work, id, put, has, close } = fixture(t);
  register(true);
  const ordinary = work + '/scratch/required.txt';
  put(ordinary);
  recordOutputs(root, id, 'scratch', [ordinary]);
  assert.equal(recoverTasks(root, () => true).length, 0);
  assert(has(path));
  assert.equal(recoverTasks(root, () => false)[0].bytes, 2);
  assert(!has(path) && has(ordinary));
  assert.deepEqual(
    recoverTasks(root, () => false),
    [],
  );
  assert.equal(close().count, 1);
});
test('a consumed task never resumes automatic deletion', (t) => {
  const { root, path, register, control, put, close, has } = fixture(t);
  register(true);
  put(control + '/consumed.json', '{}');
  assert(recoverTasks(root, () => false)[0].blocked);
  assert.throws(() => close());
  assert(has(path));
});
test('visual handoff must be complete and independent before cleanup', (t) => {
  const { root, delivery, register, path, output, close, has, put } =
    fixture(t);
  const dir = output + '/delivery/',
    image = dir + 'view.png';
  const preview = {
    html: dir + 'review.html',
    limitations: 'simulated',
    before: 'prior',
    renderings: [
      { kind: 'actual-rendering', role: 'host', viewport: '800', path: image },
    ],
  };
  put(dir + 'preview.json', preview);
  put(preview.html, '<img src="../../../tmp/alpha/scratch/report.log">');
  register();
  assert.throws(() => close());
  assert(has(path));
  put(preview.html, '<img src="view.png">');
  put(image);
  close();
  assert(!has(path) && has(image));
  assert.equal(
    auditTaskDelivery(root, { ...delivery, type: 'visual-change', preview })
      .failed,
    false,
  );
});
test('a later sealed cleanup accounts only for the exact former unknown set', async (t) => {
  const { root, id, path, output, control, put, close, delivery } = fixture(t);
  const retained = output + '/report.json';
  put(retained);
  const original = close({ keep: [retained], reason: 'test report' });
  assert.deepEqual(original.unknown, [path]);
  unlinkSync(resolve(root, path));
  assert(auditTaskDelivery(root, delivery).failed);
  await new Promise((done) => setTimeout(done, 5));
  for (const variant of [
    'wrong-set',
    'wrong-count',
    'wrong-owner',
    'wrong-summary',
    'unsealed',
    'exact',
  ]) {
    beginTask(root, variant);
    const file = taskPaths(variant).output + '/cleanup-receipt.json';
    const record = {
      version: 1,
      taskId: variant,
      finished: new Date().toISOString(),
      manifestSha256: hash('manifest'),
      status: 'removed',
      released: [
        {
          taskId: variant === 'wrong-owner' ? 'another' : id,
          summaryHash: hash(
            variant === 'wrong-summary' ? 'other' : JSON.stringify(original),
          ),
          pathsHash: hash(
            variant === 'wrong-set'
              ? 'other'
              : JSON.stringify(original.unknown),
          ),
          count: variant === 'wrong-count' ? 2 : 1,
          bytes: original.unknownBytes,
        },
      ],
    };
    put(file, record);
    put(control + '/retired-by.txt', variant);
    if (variant !== 'unsealed')
      closeTask(root, variant, { apply: true, keep: [file], reason: 'audit' });
    const result = auditTaskDelivery(root, delivery);
    assert.equal(result.failed, variant !== 'exact', variant);
    if (!result.failed) {
      assert.equal(result.retirement.count, 1);
      put(path);
      assert(
        auditTaskDelivery(root, delivery).failed,
        'a reappearing file is unreported',
      );
      unlinkSync(resolve(root, path));
      put(file, { ...record, finished: '2039-01-01T00:00:00Z' });
      assert(auditTaskDelivery(root, delivery).failed, 'receipt changed');
      put(file, record);
      assert(!auditTaskDelivery(root, delivery).failed);
      unlinkSync(resolve(root, retained));
      assert(
        auditTaskDelivery(root, delivery).failed,
        'a missing retained file still fails',
      );
    }
  }
});

test('matching index without matching pixels cannot substantiate reuse', (t) => {
  const { root, put } = fixture(t);
  const binding = { value: { test: 'example' }, reusable: true };
  binding.key = keyOf(binding.value);
  const file = 'shots/example.png',
    index = 'shots/screenshot-index.json';
  put(file);
  put(index, {
    schemaVersion: 1,
    records: [{ ...snapshot(root, file), path: 'example.png' }],
  });
  const cache = new EvidenceIndex(root);
  cache.save(binding, [index]);
  assert(cache.find(binding).proof);
  put(file, 'changed');
  assert(!cache.find(binding).proof);
  unlinkSync(resolve(root, file));
  assert(!cache.find(binding).proof);
});
test('a registered playback follows the baseline, unrelated JPEG never enters the plan', (t) => {
  const { root, id, output, work, close, has, put, delivery } = fixture(t);
  const base = work + '/ui/batch/phone-film/',
    file = output + '/ui/batch/report.json';
  const frame = base + 'frame-0.jpg';
  put(frame);
  const index = base + 'frames.json';
  put(index, [{ name: 'frame-0.jpg', sha256: snapshot(root, frame).sha256 }]);
  put(file, {
    task: id,
    id: 'batch',
    result: 'passed',
    phoneFilm: { count: 1, index: snapshot(root, index).sha256 },
  });
  recordOutputs(root, id, 'scene', [file], {
    run: 'batch',
    area: 'ui',
    status: 'passed',
  });
  put(base + 'my.jpg');
  const preview = close({ apply: false });
  assert.equal(preview.count, 3);
  assert.deepEqual(
    preview.unknown.sort(),
    [base + 'my.jpg', work + '/scratch/report.log'].sort(),
  );
  const result = close({ keep: [file] });
  assert.equal(result.count, 0);
  assert(has(frame));
  assert(!auditTaskDelivery(root, delivery).failed);
});
test('unregistered user files, sensitive names and aliases do not become scratch outputs', (t) => {
  const { root, id, work, put, register, path, close, has } = fixture(t);
  const secret = work + '/scratch/credentials.json';
  put(secret);
  assert.throws(() => recordOutputs(root, id, 'scratch', [secret]));
  register();
  const summary = close();
  assert.equal(summary.status, 'remaining');
  assert(has(secret) && !has(path));
});
test('an abandoned producer cannot erase a shared output or a replacement with the same name', (t) => {
  const { root, id, register, put, path, has } = fixture(t);
  register(true);
  recordOutputs(root, id, 'scratch', [path], { disposable: true });
  put(path, 'later');
  assert.deepEqual(
    recoverTasks(root, () => false),
    [],
  );
  assert(has(path));
});

test('studio and review collect only indexed passing captures after the last reader', (t) => {
  const { root, id, output, put, close, has } = fixture(t);
  for (const mode of ['studio', 'review', 'failed']) {
    const base = output + '/ui/' + mode + '/';
    const report = {
      task: id,
      id: mode,
      captures: [],
      result: mode === 'failed' ? 'failed' : 'passed',
    };
    if (mode === 'studio') {
      report.checks = { delta: { test: 1 } };
      report.editor = { hit: true };
      put(
        base + 'appearance.json',
        JSON.stringify(report.checks.delta, null, 2) + '\n',
      );
    } else report.review = { verified: true };
    put(base + 'studio.png');
    put(base + 'unlisted.png');
    const records = [
      {
        path: 'studio.png',
        sha256: snapshot(root, base + 'studio.png').sha256,
        purpose: 'key',
      },
    ];
    put(base + 'screenshot-index.json', { records });
    put(base + 'report.json', report);
    recordScene(root, report, 'ui', new Set());
  }
  assert.equal(close({ apply: false }).count, 7);
  close();
  for (const mode of ['studio', 'review', 'failed']) {
    const base = output + '/ui/' + mode + '/';
    assert.equal(has(base + 'studio.png'), mode === 'failed');
    assert(has(base + 'unlisted.png'));
    assert(!has(base + 'appearance.json'));
  }
});
test('verified runtime copies require exact paths, hash and size and stay separate from saves', (t) => {
  const { root, id, work, put, close, has } = fixture(t);
  const copies = ['source-runtime-Ab34eD', 'delivery-session-azAZ09'];
  for (const dir of copies) {
    const base = work + '/' + dir + '/';
    const paths = [
      'app/node.exe',
      'app/web/index.html',
      'app/preinstalled-games/blobs/' + 'a'.repeat(64) + '.zip',
    ];
    const files = paths.map((path) => {
      put(base + path);
      return { ...snapshot(root, base + path), path };
    });
    const bad = (f) => assert.throws(() => recordRuntime(root, id, dir, [f]));
    bad({ ...files[0], bytes: 0 });
    bad({ ...files[0], sha256: '0'.repeat(64) });
    for (const path of [
      'app/user.exe',
      'data/room.sqlite',
      'app/saves/data.json',
    ]) {
      put(base + path);
      bad({ ...files[0], path });
    }
    assert.throws(() =>
      recordOutputs(root, id, 'runtime', [base + 'app/node.exe']),
    );
    assert.throws(() => recordRuntime(root, id, '../other', files));
    recordRuntime(root, id, dir, files);
  }
  const keep = [work + '/' + copies[1] + '/app/node.exe'];
  assert.equal(close({ apply: false, keep }).count, 3);
  const summary = close({ keep });
  assert.equal(summary.retained.length, 3);
  for (const dir of copies) {
    assert(has(work + '/' + dir + '/data/room.sqlite'));
    assert.equal(has(work + '/' + dir + '/app/node.exe'), dir === copies[1]);
  }
});
test('temporary Godot engine copies only accept the pinned directory and known encodings', (t) => {
  const { root, id, work, put, close, has } = fixture(t);
  const prefix =
    work +
    '/web-' +
    'c'.repeat(64) +
    '/runtime/v1/godot-4.8-db4f4b1b/godot.wasm.';
  const accepted = [prefix + 'gz', prefix + 'br'];
  for (const member of accepted) put(member);
  recordOutputs(root, id, 'bundle', accepted, {
    run: 'engine',
    disposable: true,
  });
  const unknown = [
    prefix + 'bin',
    prefix.replace('db4f4b1b', '00000000') + 'br',
  ];
  for (const member of unknown) {
    put(member);
    assert.throws(() =>
      recordOutputs(root, id, 'bundle', [member], {
        run: 'engine',
        disposable: true,
      }),
    );
  }
  assert.equal(close({ apply: false }).count, accepted.length);
  close();
  assert(accepted.every((p) => !has(p)));
  assert(unknown.every(has));
});
test('only the fully matched and explicitly retained installer can protect its embedded application page', (t) => {
  const { root, work, put, has, close } = fixture(t);
  const base = work + '/installation-package-N2vv31/candidate/';
  const marker = base + 'installation-manifest.json';
  const app = base + 'data/app/';
  const html = 'web/index.html';
  const data = 'test application page';
  put(app + html, data);
  const member = { path: html, sha256: hash(data), bytes: data.length };
  const payload = { buildVersion: '1.0.9.4', files: [member] };
  put(app + '.tablemax-release.json', payload);
  const size = snapshot(root, app + '.tablemax-release.json');
  const record = {
    schemaVersion: 1,
    productId: '{DB749B9D-7D43-4F50-9FBD-551C9E8EF48D}',
    buildVersion: payload.buildVersion,
    payloadManifestSha256: size.sha256,
    files: [
      { ...member, path: 'data/app/' + html },
      {
        bytes: size.bytes,
        sha256: size.sha256,
        path: 'data/app/.tablemax-release.json',
      },
    ],
  };
  const keep = [marker],
    reason = 'frozen stage for installation review';
  put(marker, record);
  assert.throws(() => close({ apply: false }), /Move review/);
  put(marker, {
    ...record,
    productId: '{ABFDE9A8-48D2-48D5-BC51-2A2D03F0D4F5}',
  });
  assert.throws(() => close({ apply: false, keep, reason }));
  put(marker, record);
  put(app + html, 'changed');
  assert.throws(() => close({ apply: false, keep, reason }));
  put(app + html, data);
  assert.equal(close({ apply: false, keep, reason }).retained.length, 3);
  const summary = close({ keep, reason });
  assert.equal(summary.count, 0);
  assert(has(marker) && has(app + html));
});

test('wizard checks accept only verified test copies and leave unrelated files alone', (t) => {
  const { root, id, work, output, put, has, close } = fixture(
    t,
    'installation-user-' + 'c'.repeat(32),
  );
  const base = output + '/wizard-ui-absent/',
    stage = work + '/installation-package-Ag01jR/',
    workdir = work + '/installer-wizard-DLeGF4/',
    dir = work + '/wizard-fixture-wqx115/';
  const prod = '{DB749B9D-7D43-4F50-9FBD-551C9E8EF48D}',
    testId = '{ABFDE9A8-48D2-48D5-BC51-2A2D03F0D4F5}';
  const rec = (p, bytes = 'abc') => {
    put(p, bytes);
    const { sha256, bytes: size } = snapshot(root, p);
    return { path: resolve(root, p), sha256, bytes: size };
  };
  for (const file of ['compile.log', 'run.log', 'screenshot-index.json'])
    put(base + file);
  const original = rec(dir + 'TableMax-installation-fixture.exe');
  const copyName = '安装包 目录/TableMax-installation-fixture.exe';
  const copy = rec(workdir + copyName);
  const doc = rec(dir + 'release-manifest.json', { schemaVersion: 1 });
  const page = 'data/app/web/index.html';
  const html = rec(stage + 'candidate/' + page);
  const manifest = {
    productId: testId,
    payloadManifestSha256: doc.sha256,
    files: [
      { ...html, path: page },
      {
        ...rec(stage + 'candidate/data/app/TableMax.exe'),
        path: 'data/app/TableMax.exe',
      },
    ],
  };
  const info = rec(dir + 'installation-fixture-manifest.json', manifest);
  put(stage + 'candidate/installation-manifest.json', manifest);
  for (const f of [
    'cleanup-plan.mjs',
    'inno-recipe/TableMax.iss',
    'inno-recipe/compiler.log',
    'inno-recipe/uninstall-helper.iss',
    'inno-recipe/languages/ChineseSimplified.isl',
    'candidate/TableMax.exe.AssemblyInfo.cs',
    'candidate/Updater.exe.AssemblyInfo.cs',
    'candidate/UpdateHelper.exe.AssemblyInfo.cs',
  ])
    put(stage + f);
  const build = stage + 'inno-recipe/build-config.iss';
  put(build, '#define ProductId "' + testId + '"\n#define FixtureBuild 1\n');
  const native = work + '/fixture-native/';
  const zip = rec(native + 'payload.zip', 'archive');
  const record = rec(dir + 'fixture-delivery.json', {
    archivePath: zip.path,
    executable: {
      payloadSha256: zip.sha256,
      ...original,
      installation: {
        productId: testId,
        candidateDirectory: resolve(root, stage + 'candidate'),
        manifestSha256: info.sha256,
        recipe: { fixtureOptions: { handoffTest: false } },
      },
    },
  });
  const raw = {
    passed: true,
    mode: 'installer-wizard',
    remainingOwnProcesses: 0,
    closedPrivateDesktop: true,
    restoredOriginalDesktop: true,
    registrationBefore: [],
    registrationAfter: [],
    checks: [{ name: 'no-registration-or-target-after-cancel', passed: true }],
  };
  const report = {
    result: 'actual-wizard-cancel-passed',
    originalExecutable: false,
    executionProfile: null,
    failures: 0,
    execution: { code: 0, timedOut: false },
    windowVerification: raw,
    work: resolve(root, workdir),
    delivery: { productId: testId, record, original, launchCopy: copy },
    workFiles: [{ name: copyName, ...copy }],
    screenshots: [],
  };
  const verify = (patch = {}) => {
    put(base + 'report.json', { ...report, ...patch });
    recordWizardChecks(root, id, ['wizard-ui-absent']);
  };
  assert.throws(
    () =>
      recordOutputs(root, id, 'wizard-check', [
        dir + 'TableMax-installation-fixture.exe',
      ]),
    /verified wizard/,
  );
  assert.throws(() => verify({ failures: 1 }));
  assert.throws(() => verify({ originalExecutable: true }));
  assert.throws(() =>
    verify({ windowVerification: { ...raw, remainingOwnProcesses: 1 } }),
  );
  assert.throws(() => verify({ executionProfile: { root } }));
  assert.throws(() =>
    verify({ delivery: { ...report.delivery, productId: prod } }),
  );
  put(stage + 'candidate/installation-manifest.json', {
    ...manifest,
    productId: prod,
  });
  assert.throws(() => verify());
  put(stage + 'candidate/installation-manifest.json', manifest);
  put(stage + 'candidate/' + page, 'changed');
  assert.throws(() => verify());
  put(stage + 'candidate/' + page, 'abc');
  put(native + 'payload.zip', 'other archive');
  assert.throws(() => verify());
  put(native + 'payload.zip', 'archive');
  put(native + 'app/TableMax.exe', 'wrong executable');
  assert.throws(() => verify());
  put(native + 'app/TableMax.exe', 'abc');
  put(native + 'app/other.exe');
  const unrelated = workdir + 'saved-game.sqlite';
  put(unrelated, 'never registered');
  verify();
  assert(close({ apply: false }).unknown.includes(unrelated));
  close();
  assert(has(unrelated));
  assert(!has(stage + 'candidate/' + page) && !has(workdir + copyName));
  assert(
    !has(native + 'payload.zip') &&
      !has(native + 'app/TableMax.exe') &&
      has(native + 'app/other.exe'),
  );
});

test('a changed extraction blocks the whole close before consumption', (t) => {
  const { root, id, work, put, close, has, control } = fixture(t);
  const dir = 'delivery-session-123456',
    path = 'app/.tablemax-release.json';
  const file = work + '/' + dir + '/' + path;
  put(file);
  recordRuntime(root, id, dir, [{ ...snapshot(root, file), path }]);
  assert.throws(() => close({ beforeApply: () => put(file, 'changed') }));
  assert(has(file) && !has(control + '/consumed.json'));
});

test('only verified temporary galleries retire and a referenced page blocks retirement', (t) => {
  const { root, id, output, work, put, close, has } = fixture(t);
  const page = work + '/draft.html',
    base = output + '/review/draft/';
  const config = work + '/draft.gallery.json';
  put(config);
  put(page);
  put(base + 'desktop.png');
  put(base + 'report.json', {
    task: id,
    id: 'draft',
    result: 'passed',
    html: snapshot(root, page).sha256,
  });
  recordOutputs(
    root,
    id,
    'gallery',
    [page, base + 'desktop.png', base + 'report.json'],
    { run: 'draft' },
  );
  assert.throws(() => close({ keep: [page] }), /offline gallery/);
  assert(has(page));
  assert.equal(close().count, 3);
  assert(!has(page) && has(config));
});

test('report captures need a passing parent, never claim failures or delivery outputs', (t) => {
  const { root, id, put, has, output, close, passedRun } = fixture(t);
  const { run } = passedRun();
  for (const [name, owner] of [
    ['first', run],
    ['aborted', 'missing'],
  ]) {
    const path = output + '/' + name + '/screenshots/lobby.png';
    put(path);
    recordOutputs(root, id, 'run-capture', [path], { run: owner });
  }
  for (const name of [
    'delivery/chosen.png',
    'first/failure-host.png',
    'first/room.sqlite',
  ]) {
    put(output + '/' + name);
    assert.throws(() =>
      recordOutputs(root, id, 'run-capture', [output + '/' + name], { run }),
    );
  }
  close();
  assert(!has(output + '/first/screenshots/lobby.png'));
  assert(has(output + '/aborted/screenshots/lobby.png'));
});
test('formal screenshots preserve the exact caller options and return bytes', async () => {
  const options = { path: 'formal.png', fullPage: true };
  const bytes = Buffer.from('fixture');
  const target = {
    screenshot: async (opts) => {
      assert.deepEqual(opts, options);
      return bytes;
    },
  };
  assert.equal(await captureReportScreenshot(target, options, 'formal'), bytes);
});

test('a scoped producer records new report PNGs without overwriting existing files', (t) => {
  const { output, close, has, passedRun, runInTask } = fixture(t);
  const { run } = passedRun();
  const path = output + '/sample/screenshots/frame.png';
  const module = new URL(
    '../test/support/report-screenshots.mjs',
    import.meta.url,
  );
  runInTask(
    `
    import assert from 'node:assert/strict';
    import {captureReportScreenshot} from ${JSON.stringify(module.href)};
    const bytes=Buffer.from('frame');
    const write=()=>captureReportScreenshot({screenshot:async opts=>{
      assert.deepEqual(opts,{fullPage:true,type:'png'});
      return bytes;
    }},{path:${JSON.stringify(path)},fullPage:true},'process');
    assert.equal(await write(),bytes);
    await assert.rejects(write,/fresh task capture/);
  `,
    run,
  );
  assert(has(path));
  close();
  assert(!has(path));
});

test('rule editor retirement requires a verified successor and preserves user changes', (t) => {
  const { root, id, output, work, put, has, close } = fixture(t);
  const dir = output + '/delivery/',
    path = dir + 'editor.html',
    copy = work + '/scratch/check.html';
  const base = Array.from({ length: 2 }, () =>
    Array.from({ length: 4 }, () => ({ body: 'draft' })),
  );
  const data = {
    base,
    id: 'editor2-' + hash(JSON.stringify(base)).slice(0, 12),
    photos: {},
    objects: {},
    pictures: {},
  };
  const html = (fields) =>
    `<meta content="default-src 'none'; img-src data:; font-src data:;"><script type="application/json" id="data">${JSON.stringify({ ...data, ...fields })}</script>`;
  const note = [{ text: 'original' }];
  function saved(notes) {
    const book = structuredClone(base);
    book[0][0].notes = notes;
    return book;
  }
  const successor = html({ saved: saved(note) });
  put(path, successor);
  put(dir + 'preview.json', {
    html: dir + 'view.html',
    before: 'old',
    limitations: 'desktop',
    renderings: [
      {
        kind: 'actual-rendering',
        role: 'player',
        viewport: '844',
        path: dir + 'view.png',
      },
    ],
  });
  put(dir + 'view.html', '<img src="view.png">');
  put(dir + 'view.png');
  put(copy, html({ saved: saved(note) }));
  recordOutputs(root, id, 'scratch', [copy]);
  assert.throws(() => close(), /Move review/);
  recordOutputs(root, id, 'scratch', [copy], {
    verifiedRuleEditor: { path, sha256: hash(successor) },
  });
  assert.equal(close({ apply: false }).count, 1);
  put(path, html({}));
  assert.throws(() => close(), /Verified editor changed/);
  put(path, successor);
  put(copy, html({ game: 1, chapter: 1 }));
  assert.throws(() => close());
  put(copy, html({ saved: saved([{ text: 'new' }]) }));
  assert.throws(() => close(), /Review notes differ/);
  assert(has(path) && has(copy));
});

test('eight-game editor preserves the verified handoff, rejecting different game order and missing chapters', (t) => {
  const { root, id, work, output, put, close, has } = fixture(t);
  const dir = output + '/delivery/',
    path = dir + 'editor.html',
    copy = work + '/scratch/preview.html';
  const games = [
    'pokemon-encounters',
    'modern-art',
    'rummikub',
    'uno',
    'avalon',
    'manila',
    'ra',
    'power-grid',
  ].map((id) => ({ id }));
  const books = games.map((game) =>
    Array.from({ length: game.id === 'power-grid' ? 5 : 4 }, () => ({
      body: 'sample',
    })),
  );
  function render(list, base) {
    const data = {
      games: list,
      base,
      id: 'editor2-' + hash(JSON.stringify(base)).slice(0, 12),
      photos: {},
      objects: {},
      pictures: {},
    };
    return `<meta content="default-src 'none'; img-src data:; font-src data:;"><script type="application/json" id="data">${JSON.stringify(data)}</script>`;
  }
  const page = render(games, books);
  put(dir + 'view.png');
  put(dir + 'view.html', '<img src="view.png">');
  put(dir + 'preview.json', {
    html: dir + 'view.html',
    before: 'prior',
    limitations: 'desktop',
    renderings: [
      {
        kind: 'actual-rendering',
        role: 'player',
        viewport: '844',
        path: dir + 'view.png',
      },
    ],
  });
  put(path, page);
  put(copy, page);
  recordOutputs(root, id, 'scratch', [copy]);
  recordOutputs(root, id, 'scratch', [copy], {
    verifiedRuleEditor: { path, sha256: hash(page) },
  });
  assert.equal(close({ apply: false }).count, 1);
  put(
    copy,
    render(
      games,
      books.map((book) => book.slice(0, 4)),
    ),
  );
  assert.throws(() => close());
  put(copy, render([...games].reverse(), books));
  assert.throws(() => close());
  assert(has(copy) && has(path));
});
