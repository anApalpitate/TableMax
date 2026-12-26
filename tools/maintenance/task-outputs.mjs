// An open task is a private namespace, never a claim on an existing tree.
// Producers record exact members after writing. A directory is not a deletion grant.
import assert from 'node:assert/strict';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';

export const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
export function taskPaths(id) {
  assert(
    typeof id === 'string' &&
      /^[a-z][a-z0-9-]{0,69}$/.test(id) &&
      !/^(?:con|prn|nul|aux|com\d|lpt\d|test-history|task-records)$/.test(id),
    'Unsafe task ID',
  );
  return {
    id,
    work: 'tmp/' + id,
    output: 'artifacts/maintenance/' + id,
    control: 'artifacts/maintenance/task-records/' + id,
  };
}
export function safe(root, path) {
  assert(
    typeof path === 'string' &&
      !/[\\:*?"<>|\x00-\x1f]/.test(path) &&
      !path
        .split('/')
        .some(
          (x) =>
            !x ||
            /[. ]$/.test(x) ||
            /^(?:\.git|con|aux|nul|prn|com\d|lpt\d)(?:\.|$)/i.test(x),
        ),
    'Invalid task path',
  );
  let cur = root;
  for (const part of path.split('/')) {
    cur = resolve(cur, part);
    const s = lstatSync(cur, { throwIfNoEntry: false });
    if (!s) continue;
    assert(
      !s.isSymbolicLink() &&
        relative(cur, realpathSync.native(cur)) === '' &&
        !(
          s.isDirectory() &&
          lstatSync(resolve(cur, '.git'), { throwIfNoEntry: false })
        ),
      'Redirected path or nested repository: ' + path,
    );
  }
  return cur;
}
export function snapshot(root, path) {
  const file = safe(root, path);
  const st = lstatSync(file, { bigint: true });
  assert(st.isFile() && st.nlink === 1n, 'Non-exclusive file: ' + path);
  return {
    path,
    bytes: Number(st.size),
    mtime: String(st.mtimeNs),
    identity: String(st.dev) + '/' + String(st.ino),
    sha256: hash(readFileSync(file)),
  };
}
export function beginTask(root, id) {
  const paths = taskPaths(id);
  for (const p of [paths.control, paths.work, paths.output])
    assert(!existsSync(safe(root, p)), 'Use a fresh task ID');
  for (const p of [paths.control, paths.work, paths.output]) {
    const path = safe(root, p);
    mkdirSync(dirname(path), { recursive: true });
    mkdirSync(path);
  }
  const owner = {
    version: 1,
    id,
    nonce: randomUUID(),
    root: realpathSync(root),
    started: new Date().toISOString(),
  };
  writeFileSync(
    safe(root, paths.control + '/owner.json'),
    JSON.stringify(owner),
    { flag: 'wx' },
  );
  return owner;
}
export function activeTask(root, id) {
  // Legacy tools use other labels (including dates). They cannot own this namespace.
  if (!id || !/^[a-z][a-z0-9-]{0,69}$/.test(id)) return;
  const paths = taskPaths(id);
  const base = paths.control;
  const marker = safe(root, base + '/owner.json');
  if (!existsSync(marker)) return;
  const owner = JSON.parse(readFileSync(marker));
  assert(
    owner.version === 1 &&
      owner.id === id &&
      owner.root === realpathSync(root) &&
      typeof owner.nonce === 'string',
    'Task owner changed',
  );
  for (const name of ['consumed', 'summary'])
    assert(
      !existsSync(safe(root, base + '/' + name + '.json')),
      'Task already closed or interrupted during cleanup',
    );
  return { ...paths, owner };
}
export function members(root, base) {
  const dir = safe(root, base);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = base + '/' + e.name;
    assert(
      !e.isSymbolicLink() && e.name.toLowerCase() !== '.git',
      'Linked member or repository',
    );
    return e.isDirectory() ? members(root, path) : [path];
  });
}
const area = '(?:ui|matrix)/[a-z0-9][a-z0-9-]{0,69}/';
const result = new RegExp(
  '^' +
    area +
    '(?:[a-z-]+/)?(?:report\\.json|inputs\\.json|screenshot-index\\.json|[\\w.-]+\\.png)$',
);
const service = new RegExp(
  '^' +
    area +
    '(?:[a-z-]+/)?(?:cv_debug\\.log|[a-zA-Z0-9_-]+/(?:\\.tablemax-data\\.json|(?:room|foundation)\\.sqlite(?:-wal|-shm)?|logs/service\\.log))$',
);
export function allowed(task, kind, path) {
  if (kind === 'verification')
    return /^artifacts\/maintenance\/test-history\/runs\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/(?:(?:prepared|selection|scope|results)\.json|(?:\d+\/|\d+-)?(?:stdout|stderr)\.log|\d+\/execution\.json)$/.test(
      path,
    );
  if (
    /(?:^|\/)(?:secrets?|credentials|private-keys|local state|cookies|login data|\.env|saves|originals?|raw|research|materials?|references?)(?:[./]|$)|\.(?:pem|key|p12|pfx)$/i.test(
      path,
    )
  )
    return false;
  if (kind === 'scene')
    return (
      path.startsWith(task.output + '/') &&
      result.test(path.slice(task.output.length + 1))
    );
  if (!path.startsWith(task.work + '/')) return false;
  const name = path.slice(task.work.length + 1);
  switch (kind) {
    case 'internal-preview':
      return /^(?:ui|matrix)\/[a-z0-9-]+\/preview\.html$/.test(name);
    case 'service':
      return service.test(name);
    case 'plan':
      return /^[a-z][a-z0-9-]{0,55}\.json$/.test(name);
    case 'compiler':
      return /^(?:[a-z0-9_-]+\/)*[a-f0-9]{64}\.tsbuildinfo$/.test(name);
    case 'bundle':
      return /^web-[a-f0-9]{64}\/(?:index\.html|assets\/[a-zA-Z0-9_./-]+\.(?:css|js|png|webp|svg|woff2?|jpg|avif|mp3|ogg|wav|flac|ico))$/.test(
        name,
      );
    case 'scratch':
      return /^scratch\/[a-zA-Z0-9_./-]+\.(?:json|txt|log|mjs|cjs|js|py|ps1|ts|css|html|jsonl|csv|tsbuildinfo)$/.test(
        name,
      );
    default:
      return false;
  }
}
export function recordOutputs(root, id, kind, paths, details = {}) {
  const task = activeTask(root, id);
  if (!task) return;
  const files = [...new Set(paths)].map((path) => {
    assert(
      allowed(task, kind, path),
      'Unrecognized ' + kind + ' output: ' + path,
    );
    return snapshot(root, path);
  });
  const entry = {
    version: 1,
    nonce: task.owner.nonce,
    kind,
    pid: process.pid,
    startedMs: Date.now() - process.uptime() * 1000,
    details,
    files,
  };
  writeFileSync(
    safe(root, task.control + '/' + randomUUID() + '.json'),
    JSON.stringify(entry),
    { flag: 'wx' },
  );
}
export function recordScene(root, report, area, scenes, keep) {
  const { task: id, id: run, game, head, result: status } = report;
  const task = activeTask(root, id);
  if (!task) return;
  const name = area + '/' + run;
  const details = {
    run,
    game,
    head,
    status,
    area,
    node: report.node,
    browser: report.browser,
    input: report.inputSha256,
    flags: process.argv.slice(4),
    captures: report.captures.length,
    keep,
  };
  const files = [];
  if (status === 'passed' && !keep) {
    const base = task.output + '/' + name;
    if (report.preview?.offline && report.preview.sha256) {
      const page = task.work + '/' + name + '/preview.html';
      assert.equal(snapshot(root, page).sha256, report.preview.sha256);
      recordOutputs(root, id, 'internal-preview', [page], { run });
    }
    for (const mode of ['', ...Object.keys(report.menus ?? {})]) {
      const prefix = base + '/' + (mode ? mode + '/' : '');
      const data = mode
        ? JSON.parse(readFileSync(safe(root, prefix + 'report.json')))
        : report;
      for (const f of ['report.json', 'inputs.json', 'screenshot-index.json']) {
        if (existsSync(safe(root, prefix + f))) files.push(prefix + f);
      }
      const index = prefix + 'screenshot-index.json';
      if (existsSync(safe(root, index)))
        for (const rec of JSON.parse(readFileSync(safe(root, index))).records) {
          const path = prefix + rec.path;
          if (
            rec.purpose !== 'failure' &&
            allowed(task, 'scene', path) &&
            snapshot(root, path).sha256 === rec.sha256
          )
            files.push(path);
        }
      for (const capture of data.captures) {
        if (capture.stored === false) continue;
        const path = prefix + capture.name;
        assert(
          allowed(task, 'scene', path) &&
            snapshot(root, path).sha256 === capture.sha256,
          'Screenshot changed',
        );
        files.push(path);
      }
    }
    const serviceFiles = members(root, task.work + '/' + name).filter(
      (path) =>
        allowed(task, 'service', path) &&
        (path.endsWith('/cv_debug.log') ||
          scenes.has(
            path.endsWith('/logs/service.log')
              ? dirname(dirname(path))
              : dirname(path),
          )),
    );
    recordOutputs(root, id, 'service', serviceFiles, { run });
  }
  recordOutputs(root, id, 'scene', files, details);
}

export function recordVerification(root, report) {
  const id = process.env.TABLEMAX_TASK_ID;
  const task = activeTask(root, id);
  if (!task || process.env.TABLEMAX_TEST_HISTORY_DIR) return;
  const { id: run, state, failures } = report.run;
  const base = 'artifacts/maintenance/test-history/runs/' + run;
  const files =
    state === 'passed'
      ? members(root, base).filter((p) => allowed(task, 'verification', p))
      : [];
  recordOutputs(root, id, 'verification', files, {
    run,
    state,
    failures,
    passed: report.cases.filter((x) => x.status === 'passed').length,
    unexecuted: report.unexecuted ?? [],
    command: process.argv.slice(2),
  });
}
