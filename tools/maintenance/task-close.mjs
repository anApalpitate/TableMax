import assert from 'node:assert/strict';
import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  rmdirSync,
  writeFileSync,
} from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { verifiedEditorCopies } from './policies/rule-editor.mjs';
import { verifyPreview } from './task-delivery.mjs';
import { sealedWindowsEntry } from './policies/windows.mjs';
import { macSessionRoot, macEmptyCache } from './policies/macos.mjs';
import {
  compactRuns,
  retentionClass,
  reviewRetention,
  unownedReview,
} from './retention.mjs';
import {
  isDirectExecution,
  assertWorkspaceRoot,
} from '../shared/workspace-root.mjs';
import {
  activeTask,
  allowed,
  beginTask,
  hash,
  members,
  safe,
  snapshot,
  taskPaths,
  retiredIds,
  historyRun,
} from './task-outputs.mjs';

function put(root, path, data) {
  const target = safe(root, path);
  writeFileSync(target, JSON.stringify(data) + '\n', { flag: 'wx' });
}
function read(root, path) {
  return JSON.parse(readFileSync(safe(root, path)));
}

// Signed checks use isolated app paths, not the source-scene CLI's task ID.
// Constrain both launchers and their complete argument shapes to this task.
function isSignedPlan(task, plan, path) {
  if (plan.version !== 2 || plan.tests?.length !== 1) return false;
  const [{ id, script, args, runtime, nodeArgs }] = plan.tests;
  if (
    runtime !== 'node' ||
    !Array.isArray(args) ||
    !Array.isArray(nodeArgs) ||
    nodeArgs.length !== 1 ||
    nodeArgs[0] !== '--import=tsx' ||
    path !== task.work + '/' + id + '.json'
  )
    return false;
  if (script === 'tools/test/platform/prepare-baseline-runtime.mjs')
    return args.length === 1 && args[0] === task.work;
  return (
    script === 'tools/test/platform/verify-save-storage-games.mjs' &&
    typeof args[0] === 'string' &&
    args[0].startsWith(task.work + '/') &&
    /^source-runtime-[a-zA-Z0-9]{6}\/app$/.test(
      args[0].slice(task.work.length + 1),
    ) &&
    (args.length === 1 || (args.length === 2 && args[1] === '--seated=' + id))
  );
}

// Hand-written v2 plans have no generator selection. Bind their scope to the
// owned runner receipt, never to a default. This covers the plan file only.
function isDirectScene(task, test) {
  if (!Array.isArray(test.args) || test.args.length !== 2) return false;
  const [id, round] = test.args;
  if (
    id !== task.id ||
    typeof round !== 'string' ||
    !/^[a-z][a-z0-9-]{0,69}$/.test(round)
  )
    return false;
  const prefix = task.output + '/ui/' + round + '/';
  return (
    /^tools\/test\/(games\/[a-z0-9-]+|box|platform)\/verify-[a-z0-9-]+\.mjs$/.test(
      test.script,
    ) &&
    isDeepStrictEqual(test.nodeArgs, ['--import=tsx']) &&
    isDeepStrictEqual(test.evidence, [
      prefix + 'report.json',
      prefix + 'inputs.json',
    ])
  );
}

function receiptPlanScope(root, task, plan, entries, keepPlan) {
  if (plan.version !== 2 || !Array.isArray(plan.tests) || !plan.tests.length)
    return;
  const ids = new Set();
  // The version gate uses the environment for its isolated output root.
  // Only its plan is covered here. The harness files require separate proof.
  const gate = plan.tests.every(
    (test) =>
      isDeepStrictEqual(test.args, []) &&
      isDeepStrictEqual(test.envKeys, [
        'DOTNET_ROOT',
        'TABLEMAX_PACKAGE_TASK_ROOT',
      ]) &&
      !test.evidence &&
      ((test.script === 'tools/release/installation-package.test.mjs' &&
        isDeepStrictEqual(test.nodeArgs, ['--test'])) ||
        (test.script ===
          'tools/test/installation/native-migration-lease-harness.mjs' &&
          isDeepStrictEqual(test.nodeArgs, []))),
  );
  const direct = gate || plan.tests.every((test) => isDirectScene(task, test));
  for (const test of plan.tests) {
    if (
      test.runtime !== 'node' ||
      typeof test.id !== 'string' ||
      !/^[a-z][a-z0-9-]*$/.test(test.id) ||
      ids.has(test.id)
    )
      return;
    ids.add(test.id);
    if (direct) continue;
    if (
      !/^tools\/test\/(games\/[a-z0-9-]+|platform)\/[a-z0-9-]+\.mjs$/.test(
        test.script,
      ) ||
      !Array.isArray(test.args) ||
      !test.args.every((v) => typeof v === 'string') ||
      !Array.isArray(test.evidence) ||
      !test.evidence.length ||
      !test.evidence.every(
        (file) =>
          typeof file === 'string' &&
          file.startsWith(task.output + '/') &&
          /^(?:[a-z0-9-]+\/)+report\.json$/.test(
            file.slice(task.output.length + 1),
          ),
      )
    )
      return;
    const flags = test.args.filter(
      (v) => v === '--task' || v.startsWith('--task='),
    );
    const base = '--task=' + task.work;
    if (
      flags.length !== 1 ||
      !flags[0].startsWith(base) ||
      !/^(?:\/[a-z][a-z0-9-]*)?$/.test(flags[0].slice(base.length))
    )
      return;
  }
  for (const receipt of entries) {
    if (receipt.kind !== 'verification') continue;
    const { run, state, command } = receipt.details;
    if (!Array.isArray(command)) continue;
    const dir = historyRun(run);
    const file = dir + '/prepared.json';
    // A failed run has no retireable files. Its exact plan can stay pinned
    // with the failed evidence, but must never qualify for removal.
    const preserveFailure =
      keepPlan && state === 'failed' && receipt.files.length === 0;
    if (
      direct &&
      !preserveFailure &&
      (state !== 'passed' ||
        ![file, dir + '/results.json'].every((path) =>
          receipt.files.some((f) => f.path === path),
        ))
    )
      continue;
    if (!existsSync(safe(root, file))) continue;
    const prepared = read(root, file);
    if (
      !prepared.scope ||
      !command.includes('--scope=' + prepared.scope) ||
      prepared.tests?.length !== plan.tests.length ||
      !plan.tests.every((test) =>
        prepared.tests.some((actual) =>
          Object.entries(test).every(([key, value]) =>
            isDeepStrictEqual(actual[key], value),
          ),
        ),
      )
    )
      continue;
    const result = read(root, dir + '/results.json');
    if (
      result.run.id === run &&
      result.run.state === state &&
      result.scope === prepared.scope
    )
      return prepared.scope;
  }
}
const journalName = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.json$/;
function journals(root, task) {
  return readdirSync(safe(root, task.control))
    .sort()
    .filter((name) => journalName.test(name))
    .map((name) => {
      const path = task.control + '/' + name;
      const receipt = snapshot(root, path);
      const entry = read(root, path);
      assert(
        entry.version === 1 &&
          entry.nonce === task.owner.nonce &&
          entry.files.every(
            (f) =>
              (entry.kind !== 'scene-tool' ||
                (typeof f.sha256 === 'string' && f.sha256.length === 64)) &&
              allowed(task, entry.kind, f.path, f.sha256),
          ),
        'Unexpected task record',
      );
      return { ...entry, receipt };
    });
}
function callers(root, task, entries) {
  // Tracked source/doc links and sealed delivery references are never temporary.
  const all = new Set();
  if (existsSync(root + '/.git')) {
    const git = (args) =>
      execFileSync('git', ['--no-optional-locks', ...args], {
        cwd: root,
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
        windowsHide: true,
      });
    const sources = [
      task.work,
      task.output,
      task.control,
      ...entries
        .filter((e) => e.kind === 'verification')
        .map((e) => 'artifacts/maintenance/test-history/runs/' + e.details.run),
    ];
    for (const file of git(['ls-files', '-z', '--', ...sources]).split('\0'))
      if (file) all.add(file);
    try {
      const lines = git([
        'grep',
        '-I',
        '-h',
        '-i',
        '-F',
        '-e',
        task.id + '/',
        ...entries
          .filter((e) => e.kind === 'verification')
          .flatMap((e) => ['-e', e.details.run + '/']),
        '--',
        '*.md',
        '*.html',
        '*.mjs',
        '*.ts',
        '*.ps1',
      ]);
      for (const file of lines.matchAll(
        /(?:tmp|artifacts\/maintenance)\/[a-z0-9_./-]+/gi,
      ))
        all.add(file[0]);
    } catch (e) {
      if (e.status !== 1) throw e;
    }
  }
  return all;
}
// A completed scene can produce an indexed frame sequence in addition to stills.
// Only expand the sealed index referenced by that exact passing report.
function playback(root, task, entry) {
  const { area, run, status } = entry.details;
  if (status !== 'passed' || !entry.files.length) return [];
  const dir = area + '/' + run;
  const file = entry.files.find(
    (f) => f.path === task.output + '/' + dir + '/report.json',
  );
  assert(
    file && snapshot(root, file.path).sha256 === file.sha256,
    'Missing or changed report',
  );
  const report = read(root, file.path);
  assert(
    report.task === task.id && report.id === run && report.result === 'passed',
    'Wrong scene identity',
  );
  const frames = [];
  for (const [key, value] of Object.entries(report)) {
    if (!/^[a-z]*Film$|^film$/.test(key) || !value?.index) continue;
    const folder = key === 'film' ? 'public' : key.slice(0, -4);
    const base = task.work + '/' + dir + '/' + folder + '-film/';
    const index = snapshot(root, base + 'frames.json');
    assert.equal(index.sha256, value.index);
    const rows = read(root, index.path);
    assert.equal(rows.length, value.count);
    frames.push(index);
    for (const [i, row] of rows.entries()) {
      assert.equal(row.name, 'frame-' + i + '.jpg');
      const image = snapshot(root, base + row.name);
      assert.equal(image.sha256, row.sha256);
      frames.push(image);
    }
  }
  return frames;
}
// A sealed production candidate is not a review page. Never consume any
// signed member. Require the caller to name the exact manifest to keep.
function retainedInstallerPages(root, task, kept, pins) {
  const pages = new Set();
  for (const marker of kept) {
    if (
      !marker.startsWith(task.work + '/') ||
      !/^installation-package-[A-Za-z0-9]{6}\/candidate\/installation-manifest\.json$/.test(
        marker.slice(task.work.length + 1),
      )
    )
      continue;
    const manifest = read(root, marker);
    assert.equal(manifest.productId, '{DB749B9D-7D43-4F50-9FBD-551C9E8EF48D}');
    assert.equal(manifest.schemaVersion, 1);
    const base = marker.slice(0, marker.lastIndexOf('/') + 1);
    const payload = base + 'data/app/.tablemax-release.json';
    assert.equal(
      snapshot(root, payload).sha256,
      manifest.payloadManifestSha256,
    );
    const release = read(root, payload);
    assert.equal(release.buildVersion, manifest.buildVersion);
    const index = release.files.find((f) => f.path === 'web/index.html');
    assert(index);
    for (const f of manifest.files) {
      const name = base + f.path;
      const actual = snapshot(root, name);
      assert.equal(actual.bytes, f.bytes);
      assert.equal(actual.sha256, f.sha256);
      pins.add(name);
      if (f.path === 'data/app/web/index.html') {
        assert.equal(index.sha256, f.sha256);
        pages.add(name);
      }
    }
  }
  return pages;
}

// Bind the original Mac ledger, live writer and directory identities. File
// membership alone cannot distinguish a new empty user folder from the
// staging folders created by the verified package store.
function macFolders(root, task, paths, macSession) {
  const ledger = task.control + '/mac.json';
  if (!existsSync(safe(root, ledger))) {
    assert(!macSession, 'Missing Mac ledger');
    return [];
  }
  const state = read(root, ledger);
  assert(
    task.id.startsWith('mac-') && state.owner === task.owner.nonce,
    'Invalid Mac task',
  );
  if (macSession) {
    assert.match(macSession.session, /^[a-f0-9-]{36}$/);
    assert.deepEqual(
      read(root, task.control + '/mac.lock'),
      { pid: process.pid, session: macSession.session },
      'Mac session lock changed',
    );
    assert.equal(
      hash(JSON.stringify(state)),
      macSession.digest,
      'Mac ledger changed',
    );
  }
  const names = Object.keys(state.items);
  assert(names.every((n) => macSessionRoot.test(n)));
  const result = [];
  function visit(prefix) {
    for (const d of readdirSync(safe(root, prefix), {
      withFileTypes: true,
    }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!d.isDirectory()) continue;
      const path = prefix + '/' + d.name;
      const relative = path.slice(task.work.length + 1);
      const owner = relative.split('/')[0];
      const directory = safe(root, path);
      const st = lstatSync(directory, { bigint: true });
      const empty = readdirSync(directory).length === 0;
      if (empty && !names.includes(relative))
        assert(
          names.includes(owner) &&
            macEmptyCache.test(relative) &&
            paths.includes(task.work + '/' + owner + '/games/index.json'),
          'Unknown empty Mac session directory',
        );
      if (names.includes(owner))
        result.push({
          path,
          identity: String(st.dev) + '/' + String(st.ino),
          mtime: String(st.mtimeNs),
        });
      if (!empty) visit(path);
    }
  }
  visit(task.work);
  return result;
}

function collect(root, task, kept, windowsSession, macSession) {
  const entries = journals(root, task);
  const windows = existsSync(safe(root, task.control + '/windows.json'));
  if (windows || windowsSession) {
    assert(
      windows && windowsSession,
      'Preview or close via the Windows session owner',
    );
    assert(
      !entries.length && !kept.length,
      'Unexpected Windows session journal',
    );
    const entry = sealedWindowsEntry(root, task, windowsSession.session);
    assert.equal(
      entry.details.digest,
      windowsSession.digest,
      'Stale session preview',
    );
    entries.push(entry);
  }
  const files = new Map(),
    pins = callers(root, task, entries),
    runs = [];
  const inventories = [
    ...members(root, task.work),
    ...members(root, task.output),
  ];
  const delivery = task.output + '/delivery/';
  if (inventories.some((p) => p.startsWith(delivery) && /\.html?$/i.test(p))) {
    const preview = read(root, delivery + 'preview.json');
    verifyPreview(
      root,
      preview,
      (p) => readFileSync(safe(root, p)),
      delivery,
      true,
    );
  }
  for (const path of kept) {
    assert(
      inventories.includes(path) ||
        entries.some((e) => e.files.some((f) => f.path === path)),
      'Unknown retained file: ' + path,
    );
    pins.add(path);
  }
  const html = inventories.filter(
    (p) => /\.html?$/i.test(p) && !p.startsWith(task.work + '/web-'),
  );
  const drafts = verifiedEditorCopies(root, task, entries, pins);
  for (const e of entries.filter((x) => x.kind === 'gallery')) {
    const run = e.details.run;
    const page = task.work + '/' + run + '.html';
    const dir = task.output + '/review/' + run + '/';
    const proof = dir + 'report.json';
    const report = read(root, proof);
    assert(
      report.result === 'passed' &&
        report.task === task.id &&
        report.id === run &&
        e.files.some((f) => f.path === page && f.sha256 === report.html) &&
        e.files.some((f) => f.path === proof) &&
        e.files.every((f) => f.path === page || f.path.startsWith(dir)),
      'Invalid gallery draft',
    );
    assert(
      ![...pins].some((p) => p.toLowerCase() === page.toLowerCase()),
      'Publish the offline gallery with its dependencies before close',
    );
    drafts.add(page);
  }
  // An HTML/JS gallery may compute its dependencies at runtime. Only self-contained
  // delivery directories can coexist with retirement. Audit them before committing.
  const protectedPages = retainedInstallerPages(root, task, kept, pins);
  for (const p of html)
    assert(
      protectedPages.has(p) ||
        p.startsWith(task.output + '/delivery/') ||
        drafts.has(p) ||
        (p.startsWith(task.work + '/') &&
          /^runtime-[a-zA-Z0-9]{6}\/web\/index\.html$/.test(
            p.slice(task.work.length + 1),
          ) &&
          entries.some(
            (e) =>
              e.kind === 'mac-session' && e.files.some((f) => f.path === p),
          )) ||
        entries.some(
          (e) =>
            [
              'runtime',
              'pilot-entry',
              'test-shell',
              'web-copy',
              'wizard-check',
              'fixture-program',
            ].includes(e.kind) && e.files.some((f) => f.path === p),
        ) ||
        entries.some(
          (e) =>
            e.kind === 'internal-preview' &&
            e.files.some((f) => f.path === p) &&
            entries.some(
              (s) =>
                s.kind === 'scene' &&
                s.details.run === e.details.run &&
                s.details.status === 'passed',
            ),
        ),
      'Move review and resources to delivery/ before close: ' + p,
    );
  // Journal filenames are random. Validate plans against the original receipts
  // before examining their results, regardless of filesystem enumeration order.
  const checks = [
    ...entries.filter((e) => e.kind === 'plan'),
    ...entries.filter((e) => e.kind !== 'plan'),
  ];
  for (const e of checks) {
    if (e.kind === 'scene') e.files.push(...playback(root, task, e));
    // Capturing succeeded before the rest of the check finished. A missing,
    // interrupted or failing parent run never grants permission to retire it.
    if (
      e.kind === 'run-capture' &&
      !entries.some(
        (v) =>
          v.kind === 'verification' &&
          v.details.run === e.details.run &&
          v.details.state === 'passed' &&
          v.files.length,
      )
    )
      for (const f of e.files) pins.add(f.path);
    if (e.kind === 'plan') {
      for (const f of e.files) {
        assert.deepEqual(snapshot(root, f.path), f, 'Changed scene plan');
        const plan = read(root, f.path);
        const { selection, tests } = plan;
        const signed = isSignedPlan(task, plan, f.path);
        const verifiedScope =
          !signed &&
          !selection &&
          receiptPlanScope(root, task, plan, entries, kept.includes(f.path));
        assert(
          Array.isArray(tests) &&
            (signed ||
              verifiedScope ||
              (selection?.scope &&
                tests.every(
                  (t) =>
                    t.args?.[0] === task.id &&
                    /^tools\/test\/[\w/-]+\.mjs$/.test(t.script),
                ))),
          'Unexpected scene plan',
        );
        runs.push({
          plan: f.path,
          scope: signed ? 'full' : verifiedScope || selection.scope,
          tests: tests.map(({ id, script, args }) => ({ id, script, args })),
        });
      }
    }
    if (e.kind === 'verification') {
      const run = e.details.run;
      assert(
        e.files.every((f) =>
          f.path.startsWith(
            'artifacts/maintenance/test-history/runs/' + run + '/',
          ),
        ),
        'Foreign verification receipt',
      );
      if (e.files.length) {
        const result = read(
          root,
          'artifacts/maintenance/test-history/runs/' + run + '/results.json',
        );
        assert(
          result.run.id === run && result.run.state === 'passed',
          'Not a passing run',
        );
      }
    }
    if (e.kind === 'verification' && e.files.length) {
      const run =
        'artifacts/maintenance/test-history/runs/' + e.details.run + '/';
      const data = read(root, run + 'results.json');
      e.details.checks = data.selections?.map((x) => ({
        id: x.id,
        status: x.status,
        decision: x.decision,
      }));
      e.details.scope = data.scope;
    }
    if (e.kind === 'scene' || e.kind === 'verification') runs.push(e.details);
    for (const file of e.files) {
      const key = file.path.toLowerCase();
      if (files.has(key))
        assert.deepEqual(files.get(key), file, 'Conflicting output identities');
      files.set(key, file);
    }
  }
  // A retained baseline is named by one of its exact files.
  // Its recorded report, film, execution receipts and matching build stay together.
  const pinnedRuns = entries.filter(
    (e) =>
      ['scene', 'verification', 'bundle'].includes(e.kind) &&
      e.files.some((f) => pins.has(f.path)),
  );
  if (pinnedRuns.length) {
    for (const e of entries)
      if (
        (e.kind === 'run-capture' &&
          pinnedRuns.some(
            (v) => v.kind === 'verification' && v.details.run === e.details.run,
          )) ||
        e.kind === 'verification' ||
        e.kind === 'bundle' ||
        (e.kind === 'scene' &&
          pinnedRuns.some(
            (x) => x.kind === 'verification' || x.kind === 'bundle',
          ))
      )
        for (const f of e.files) pins.add(f.path);
  }
  const retained = [],
    unknown = [],
    selected = [];
  const protectedNames = new Set([...pins].map((p) => p.toLowerCase()));
  for (const file of files.values()) {
    const p = file.path;
    const current = snapshot(root, p);
    // Explicitly kept scratch tools are never deletion candidates. A timestamp
    // change still goes in the pinned snapshot and must be stable at apply.
    if (
      kept.includes(p) &&
      p.startsWith(task.work + '/scratch/') &&
      protectedNames.has(p.toLowerCase())
    ) {
      assert.deepEqual(
        { ...current, mtime: file.mtime },
        file,
        'Retained tool changed: ' + p,
      );
      retained.push(p);
      continue;
    }
    assert.deepEqual(current, file, 'Task output changed: ' + p);
    if (protectedNames.has(p.toLowerCase())) {
      retained.push(p);
      continue;
    }
    selected.push(file);
  }
  for (const path of inventories) {
    if (files.has(path.toLowerCase())) continue;
    if (path.startsWith(task.output + '/delivery/') || pins.has(path))
      retained.push(path);
    else unknown.push(path);
  }
  // Pin an entire baseline if any of its declared files is still referenced.
  for (const e of entries)
    if (
      [
        'scene',
        'runtime',
        'mac-session',
        'resource-probe',
        'wizard-check',
        'fixture-program',
      ].includes(e.kind) &&
      e.files.some((f) => retained.includes(f.path))
    ) {
      for (const f of e.files) {
        const i = selected.findIndex((s) => s.path === f.path);
        if (i >= 0) {
          selected.splice(i, 1);
          retained.push(f.path);
        }
      }
    }
  const outside = [];
  for (const e of entries) {
    if (e.kind !== 'verification') continue;
    const base = historyRun(e.details.run);
    const extras = members(root, base).filter(
      (p) => !files.has(p.toLowerCase()),
    );
    if (extras.length)
      outside.push({
        run: e.details.run,
        count: extras.length,
        bytes: extras.reduce((n, p) => n + lstatSync(safe(root, p)).size, 0),
      });
  }
  const protectedFiles = retained.map((p) => snapshot(root, p));
  if (windows)
    assert(
      !protectedFiles.length && !unknown.length && !pins.size,
      'Pinned or unknown Windows session files',
    );
  const folders = macFolders(root, task, inventories, macSession);
  if (macSession)
    // The self-contained, verified delivery is part of the close receipt.
    // It must survive a Mac close just as it survives a regular task close.
    // No pin or unregistered workspace member becomes disposable here.
    assert(
      !unknown.length &&
        !pins.size &&
        protectedFiles.every((file) => file.path.startsWith(delivery)),
      'Unregistered or pinned Mac task member',
    );
  return {
    entries,
    selected,
    protectedFiles,
    runs,
    unknown,
    outside,
    ...(folders.length ? { folders } : {}),
  };
}
function prune(root, task, paths, emptyDirs = []) {
  const dirs = new Set([task.work, task.output, ...emptyDirs]);
  for (const p of paths)
    if (p.startsWith('artifacts/maintenance/test-history/runs/')) {
      const run = p.split('/').slice(0, 5).join('/');
      dirs.add(run);
      dirs.add(dirname(p));
    }
  for (const p of paths) {
    for (
      let d = dirname(p);
      d === task.work ||
      d === task.output ||
      d.startsWith(task.work + '/') ||
      d.startsWith(task.output + '/');
      d = dirname(d)
    )
      dirs.add(d);
  }
  for (const d of [...dirs].sort((a, b) => b.length - a.length)) {
    const path = safe(root, d);
    if (existsSync(path) && !readdirSync(path).length) rmdirSync(path);
  }
}
function remove(root, file) {
  assert.deepEqual(
    snapshot(root, file.path),
    file,
    'Changed after preview: ' + file.path,
  );
  unlinkSync(safe(root, file.path));
}
export function closeTask(
  root,
  id,
  {
    apply = false,
    windowsSession,
    macSession,
    keep = [],
    reason,
    beforeApply = () => {},
    emit = () => {},
  } = {},
) {
  const task = activeTask(root, id);
  assert(task, 'No open task');
  assert(
    !readdirSync(safe(root, task.control)).some((n) => n.endsWith('.pending')),
    'Recovery interrupted; review required',
  );
  if (apply && existsSync(safe(root, task.control + '/mac.json')))
    assert(macSession, 'Close via the Mac session owner');
  const plan = collect(root, task, keep, windowsSession, macSession);
  const { entries, selected, protectedFiles, runs, unknown, outside } = plan;
  const summary = {
    version: 1,
    taskId: id,
    started: task.owner.started,
    ...compactRuns(runs),
    retention: retentionClass({
      task,
      runs,
      unknown,
      protectedFiles,
      keep,
      reason,
      now: Date.now(),
      outside,
    }),
    outside,
    pinnedRuns: [
      ...new Set(
        protectedFiles
          .filter((f) =>
            f.path.startsWith('artifacts/maintenance/test-history/runs/'),
          )
          .map((f) => f.path.split('/')[4]),
      ),
    ],
    status: 'preview',
    capability: 'history-only',
    count: selected.length,
    bytes: selected.reduce((n, f) => n + f.bytes, 0),
    retainedBytes: protectedFiles.reduce((n, f) => n + f.bytes, 0),
    unknownBytes: unknown.reduce(
      (n, p) => n + lstatSync(safe(root, p)).size,
      0,
    ),
    retained: protectedFiles,
    unknown,
    digest: hash(JSON.stringify(plan)),
  };
  emit({
    status: 'preview',
    count: summary.count,
    bytes: summary.bytes,
    unknown,
    kept: protectedFiles.length,
    retainedBytes: summary.retainedBytes,
    unknownBytes: summary.unknownBytes,
    outside,
    retention: summary.retention,
    digest: summary.digest,
  });
  if (!apply) return summary;
  beforeApply();
  assert.deepEqual(
    collect(root, task, keep, windowsSession, macSession),
    plan,
    'Inventory changed after preview',
  );
  // Creating this marker makes every subsequent close/recovery refuse this ID,
  // even if a crash occurs between the first unlink and the compact receipt.
  summary.status = unknown.length ? 'remaining' : 'closed';
  summary.finished = new Date().toISOString();
  put(root, task.control + '/consumed.json', {
    digest: summary.digest,
    at: summary.finished,
    summaryHash: hash(JSON.stringify(summary)),
    ownerHash: hash(JSON.stringify(task.owner)),
  });
  for (const file of selected) remove(root, file);
  for (const file of protectedFiles)
    assert.deepEqual(snapshot(root, file.path), file);
  for (const f of selected) assert(!existsSync(safe(root, f.path)));
  prune(
    root,
    task,
    selected.map((x) => x.path),
    windowsSession ? entries[0].dirs : (plan.folders ?? []).map((f) => f.path),
  );
  for (const entry of entries) remove(root, entry.receipt);
  put(root, task.control + '/summary.json', summary);
  return summary;
}

// Recover only completed registrations marked disposable even if their parent
// crashes. Never infer abandonment from a quiet period between two commands.
export function recoverTasks(root, live) {
  const base = 'artifacts/maintenance/task-records';
  if (!existsSync(safe(root, base))) return [];
  const results = [];
  for (const id of readdirSync(safe(root, base))) {
    if (base + '/' + id === retiredIds) continue;
    try {
      const { control } = taskPaths(id);
      if (existsSync(safe(root, control + '/summary.json'))) continue;
      const task = activeTask(root, id);
      if (!task) continue;
      const entries = journals(root, task);
      const ended = new Set(
        entries.filter((e) => e.kind === 'scene').map((e) => e.details.run),
      );
      if (readdirSync(safe(root, control)).some((n) => n.endsWith('.pending')))
        throw new Error('Interrupted retirement requires review');
      const pins = callers(root, task, entries);
      for (const entry of entries) {
        if (
          !entry.details.disposable ||
          !['compiler', 'bundle', 'scratch'].includes(entry.kind) ||
          ended.has(entry.details.run)
        )
          continue;
        if (
          !Number.isSafeInteger(entry.pid) ||
          entry.pid <= 0 ||
          !Number.isFinite(entry.startedMs) ||
          entry.startedMs <= 0
        )
          throw new Error('Missing producer identity');
        if (live(entry.pid, entry.startedMs) || !entry.files.length) continue;
        const paths = new Set(entry.files.map((f) => f.path));
        if (
          entry.files.some((f) =>
            [...pins].some((p) => p.toLowerCase() === f.path.toLowerCase()),
          ) ||
          entries.some(
            (e) => e !== entry && e.files.some((f) => paths.has(f.path)),
          )
        )
          continue;
        const once = entry.receipt.path + '.pending';
        if (existsSync(safe(root, once)))
          throw new Error('Interrupted retirement requires review');
        for (const f of entry.files)
          assert.deepEqual(snapshot(root, f.path), f);
        assert.deepEqual(snapshot(root, entry.receipt.path), entry.receipt);
        const receipt = {
          id,
          count: paths.size,
          bytes: entry.files.reduce((a, x) => a + x.bytes, 0),
          digest: entry.receipt.sha256,
        };
        put(root, once, receipt);
        for (const f of entry.files) remove(root, f);
        remove(root, entry.receipt);
        put(root, entry.receipt.path + '.recovered', receipt);
        remove(root, snapshot(root, once));
        prune(root, task, paths);
        results.push(receipt);
      }
    } catch (e) {
      results.push({ id, blocked: e.message });
    }
  }
  return results;
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const root = process.cwd();
  const [mode, id, ...keep] = process.argv.slice(2);
  assert(['begin', 'preview', 'close', 'recover', 'review'].includes(mode));
  assert(process.env.TABLEMAX_TASK_GUARD === 'idle', 'Use task-close.ps1');
  const print = (v) => console.log(JSON.stringify(v));
  if (mode === 'review')
    print({ ...reviewRetention(root), unowned: unownedReview(root) });
  else if (['begin', 'recover'].includes(mode)) {
    const live = JSON.parse(readFileSync(0, 'utf8').replace(/^\uFEFF/, ''));
    print({
      retention: reviewRetention(root, { apply: true }),
      recovery: recoverTasks(root, (pid, started) =>
        live.some(
          (p) =>
            p.pid === pid && (!p.start || Math.abs(p.start - started) < 10000),
        ),
      ),
    });
    if (mode === 'begin') print(beginTask(root, id));
  } else {
    if (mode === 'close' && process.env.TABLEMAX_MAINTENANCE_COORDINATOR)
      print({ retention: reviewRetention(root, { apply: true }) });
    const reason = process.env.TABLEMAX_KEEP_REASON?.trim();
    assert(
      !keep.length || (reason && reason.length <= 240),
      'Specify the reader and expiry condition with -KeepReason (up to 240 characters)',
    );
    const summary = closeTask(root, id, {
      keep,
      reason,
      apply: mode === 'close',
      emit: print,
    });
    print({
      id,
      status: summary.status,
      retention: summary.retention,
      residualBytes:
        summary.unknownBytes +
        summary.outside.reduce((sum, item) => sum + item.bytes, 0),
      summary: taskPaths(id).control + '/summary.json',
    });
  }
}
