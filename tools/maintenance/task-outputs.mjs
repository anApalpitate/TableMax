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
export const retiredIds = 'artifacts/maintenance/task-records/retired-ids.txt';
export const retention = Object.freeze({
  days: 7,
  recent: 32,
  reviewDays: 2,
  detailBytes: 16 * 1024,
  roundBytes: 1_000_000_000,
});
export function retiredTask(root, id) {
  const file = safe(root, retiredIds);
  if (!existsSync(file)) return false;
  const data = readFileSync(file, 'utf8');
  assert(
    data.split('\n').every((v) => !v || /^[a-f0-9]{64}$/.test(v)),
    'Invalid task id ledger',
  );
  return data.split('\n').includes(hash(id));
}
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
      !/[\\:*?"<>|]|[^\x20-\uFFFF]/.test(path) &&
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
  assert(!retiredTask(root, id), 'Use a fresh task ID');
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
    reviewAt: new Date(
      Date.now() + retention.reviewDays * 86400000,
    ).toISOString(),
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
  if (!existsSync(marker)) {
    assert(!retiredTask(root, id), 'Task already retired');
    return;
  }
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

// Do not launch another expensive round while the preceding outputs already
// exceed the working budget. Always allow close, review and failure diagnosis.
export function checkRoundBudget(root, id, limit = retention.roundBytes) {
  const task = activeTask(root, id);
  assert(task, 'Missing active task');
  let total = 0;
  const roots = new Set([task.work, task.output, task.control]);
  for (const name of readdirSync(safe(root, task.control))) {
    if (!/^[a-f0-9-]{36}\.json$/.test(name)) continue;
    const entry = JSON.parse(
      readFileSync(safe(root, task.control + '/' + name)),
    );
    if (entry.kind === 'verification' && entry.nonce === task.owner.nonce)
      roots.add(historyRun(entry.details.run));
  }
  for (const base of roots) {
    for (const file of members(root, base)) {
      total += lstatSync(safe(root, file)).size;
      assert(
        total <= limit,
        'Task byte budget exhausted; finish or split the task before another round',
      );
    }
  }
  return total;
}
export function historyRun(run) {
  assert(
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(run),
    'Invalid verification run',
  );
  return 'artifacts/maintenance/test-history/runs/' + run;
}
const area = '(?:ui|matrix)/[a-z0-9][a-z0-9-]{0,69}/';
const result = new RegExp(
  '^' +
    area +
    '(?:[a-z-]+/)?(?:report\\.json|appearance\\.json|inputs\\.json|screenshot-index\\.json|[\\w.-]+\\.png|process/[\\w.-]+\\.webp)$',
);
const service = new RegExp(
  '^' +
    area +
    '(?:[a-z-]+/)?(?:cv_debug\\.log|[a-zA-Z0-9_-]+/(?:\\.tablemax-data\\.json|(?:room|foundation)\\.sqlite(?:-wal|-shm)?|logs/service\\.log))$',
);
export function allowed(task, kind, path) {
  if (kind === 'coordinator') return path === task.output + '/coordinator.json';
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
  if (kind === 'signed-check') {
    if (path.startsWith(task.output + '/'))
      return /^seated\/[a-z][a-z0-9-]{0,62}\/(?:report\.json|screenshot-index\.json|[a-z][a-z0-9-]*-(?:host|desktop|phone)\.png)$/.test(
        path.slice(task.output.length + 1),
      );
    const base = task.work + '/';
    if (!path.startsWith(base)) return false;
    const match = /^save-verification-[a-zA-Z0-9]{6}\/(.+)$/.exec(
      path.slice(base.length),
    );
    if (!match) return false;
    return [
      /^(?:seated-progress|verification)\.json$/,
      /^[a-z][a-z0-9-]*-(?:default|configured|original)\/(?:\.tablemax-data\.json|(?:room|foundation)\.sqlite|logs\/service\.log)$/,
      /^games\/(?:index|catalog|\.preinstalled\/[a-f0-9]{64})\.json$/,
      /^games\/manila\/blobs\/[a-f0-9]{64}\/web\/official-[\w-]{8}\.css$/,
      /^games\/([a-z][a-z0-9-]*)\/blobs\/[a-f0-9]{64}\/(?:bots\/\1\.cjs(?:\.br)?|rules\/\1\.cjs|web\/(?:entry\.js|(?:index|table)-[\w-]+\.css|assets\/[\w-]+-[\w-]+\.js|(?:details|module)\.json))$/,
    ].some((pattern) => pattern.test(match[1]));
  }
  if (kind === 'run-capture') {
    const base = [task.output, task.work].find((dir) =>
      path.startsWith(dir + '/'),
    );
    if (!base) return false;
    const name = path.slice(base.length + 1);
    return (
      /^(?!(?:delivery|research|assets|materials|originals?)\/)(?:shared\/)?[a-z0-9][a-z0-9-]{0,70}\/(?:screenshots\/)?[\w.-]+\.png$/.test(
        name,
      ) && !/(?:^|[-_./])(?:failure|failed|error)(?:[-_.]|$)/i.test(name)
    );
  }
  if (kind === 'gallery') {
    const base = task.output + '/review/';
    return (
      (path.startsWith(base) &&
        /^[a-z][a-z0-9-]{0,69}\/(?:report\.json|(?:desktop|mobile|screen-\d+-\d+)\.png)$/.test(
          path.slice(base.length),
        )) ||
      (path.startsWith(task.work + '/') &&
        /^[a-z][a-z0-9-]{0,69}\.html$/.test(path.slice(task.work.length + 1)))
    );
  }
  if (!path.startsWith(task.work + '/')) return false;
  const name = path.slice(task.work.length + 1);
  switch (kind) {
    case 'reuse':
      return /^reuse\/[a-f0-9]{64}\.json$/.test(name);
    case 'internal-preview':
      return /^(?:ui|matrix)\/[a-z0-9-]+\/preview\.html$/.test(name);
    case 'service':
      return service.test(name);
    case 'runtime':
      return runtimeMember(name);
    case 'resource-probe':
      return /^game-resource-byte-proof-[a-zA-Z0-9]{6}\/(entry\.ts|texture\.webp)$/.test(
        name,
      );
    case 'plan':
      return /^[a-z][a-z0-9-]{0,55}\.json$/.test(name);
    case 'gallery-config':
      return /^[a-z][a-z0-9-]{0,69}\.gallery\.json$/.test(name);
    case 'compiler':
      return /^(?:[a-z0-9_-]+\/)*[a-f0-9]{64}\.tsbuildinfo$/.test(name);
    case 'bundle':
      return (
        /^web-[a-f0-9]{64}\/(?:index\.html|assets\/[a-zA-Z0-9_./-]+\.(?:css|js|png|webp|svg|woff2?|jpg|avif|mp3|ogg|wav|flac|ico|pck))$/.test(
          name,
        ) ||
        (/^web-[a-f0-9]{64}\//.test(name) &&
          isSceneEngineMember(name.slice(69)))
      );
    case 'test-shell':
      return /^(?:modern-art-web-|scratch\/(?:tablemax-open|room-sync)-web-)[a-zA-Z0-9]{6}\/index\.html$/.test(
        name,
      );
    case 'web-copy': {
      const copy = /^(pending-web-[a-zA-Z0-9]{6}|scratch\/web)\/(.+)$/.exec(
        name,
      );
      if (!copy) return false;
      const member = copy[2];
      if (member === 'index.html') return copy[1] !== 'scratch/web';
      return (
        /^assets\/[\w.-]+\.(?:css|js|png|webp|svg|woff2?|jpg|avif|mp3|ogg|wav|flac|ico|pck)$/.test(
          member,
        ) ||
        isSceneEngineMember(member) ||
        (copy[1] === 'scratch/web' && member === 'pilot/manila/table.pck')
      );
    }
    case 'pilot-entry':
      return /^(?:scratch|(?:harbor|sun|modern-art|uno|avalon|power-grid|rummikub|pokemon-encounters)-study|pilot-transport-[a-zA-Z0-9]{6})\/web\/index\.html$/.test(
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
function isSceneEngineMember(name) {
  return /^runtime\/v1\/godot-4\.8-db4f4b1b\/(?:scene-worker\.js|godot\.(?:wasm\.(?:gz|br)|js|audio\.(?:position\.)?worklet\.js)|(?:LICENSE|COPYRIGHT)\.txt)$/.test(
    name,
  );
}
function runtimeMember(name) {
  const match = /^(source-runtime|delivery-session)-[a-zA-Z0-9]{6}\/(.+)$/.exec(
    name,
  );
  if (!match) return false;
  const file = match[2];
  if (match[1] === 'source-runtime') {
    if (
      /^(?:source-runtime\.json|signed\/(?:build-record\.json|verification\.json|TableMax-game-catalog-v\d+\.\d+\.\d+\.json|TableMax-(?:code|resources)-[a-f0-9]{64}\.zip))$/.test(
        file,
      )
    )
      return true;
  } else if (file === 'app/.tablemax-release.json') return true;
  if (!file.startsWith('app/')) return false;
  const member = file.slice(4);
  if (member.startsWith('web/') && isSceneEngineMember(member.slice(4)))
    return true;
  return [
    /^(?:node\.exe|TableMax\.exe(?:\.config)?|(?:Node|WebView2)-(?:LICENSE|NOTICE)\.txt)$/,
    /^(?:Microsoft\.Web\.WebView2\.(?:Core|WinForms)\.dll|WebView2Loader\.dll)$/,
    /^(?:(?:server|bot-worker)\.cjs(?:\.br)?|package\.json)$/,
    /^preinstalled-games\/(?:(?:catalog|bootstrap)\.json|blobs\/[a-f0-9]{64}\.zip)$/,
    /^web\/(?:index\.html|catalog\.json|games\/[a-z0-9-]+\/metadata\/cover\.webp)$/,
    /^web\/(?:assets\/|runtime\/v1\/(?:assets\/)?)[\w.-]+\.(?:js|css|png|webp|svg|avif|jpg|ico|woff2?|mp3|ogg|wav|flac)(?:\.br)?$/,
  ].some((pattern) => pattern.test(member));
}

// An isolated pilot launch document has no review content of its own.
// Validate the complete shell and its three local dependencies. Never
// claim the assets, browser profile or room data by walking its directory.
export function recordPilotEntry(root, id, path) {
  const task = activeTask(root, id);
  assert(task && allowed(task, 'pilot-entry', path), 'Not a test pilot entry');
  const html = readFileSync(safe(root, path), 'utf8');
  const transport = path.startsWith(task.work + '/pilot-transport-');
  if (transport) assert.equal(html, '<!doctype html><p>Pilot</p>');
  else {
    const refs = [];
    const template = html.replace(
      /\/assets\/((?:mark|index)-[\w-]{8}\.(?:svg|css|js))/g,
      (_, name) => {
        refs.push(dirname(path) + '/assets/' + name);
        return '/assets/' + name.replace(/-[\w-]{8}\./, '-HASH.');
      },
    );
    assert.equal(refs.length, 3);
    assert.equal(
      hash(template),
      '51373719ed109b05bce3b4397dc7196be5a70c91bddffd1ec08f5990b13d4f16',
      'Unknown pilot entry template',
    );
    for (const ref of refs)
      assert(snapshot(root, ref).bytes > 0, 'Missing pilot dependency');
  }
  register(root, id, 'pilot-entry', [path], {}, (file) =>
    assert.equal(file.sha256, hash(html)),
  );
}

// Only the exact inert server-test responses are eligible. No reviews,
// linked pages or companion files can be inferred from a fixture directory.
export function recordTestShell(root, id, path) {
  const task = activeTask(root, id);
  assert(task && allowed(task, 'test-shell', path), 'Not a server fixture');
  const html = path.includes('/room-sync-web-')
    ? '<html>room sync fixture</html>'
    : '<html>local</html>';
  register(root, id, 'test-shell', [path], {}, (f) =>
    assert.equal(f.sha256, hash(html)),
  );
}

// A simultaneous build may leave a completed staging copy. Bind it to
// an already registered source bundle, or compare the exact pilot client
// against the prepared development build. Never claim the reference.
export function recordTestWebCopy(root, id, directory) {
  const task = activeTask(root, id);
  const pilot = directory === 'scratch/web';
  assert(task && (pilot || /^pending-web-[a-zA-Z0-9]{6}$/.test(directory)));
  const base = task.work + '/' + directory;
  const files = members(root, base).sort();
  const index = base + '/index.html';
  assert(files.includes(index) && files.length > 1);
  const signature = files.map((p) => [
    p.slice(base.length + 1),
    snapshot(root, p).sha256,
  ]);
  const digest = hash(JSON.stringify(signature));
  const reference = pilot ? 'build/pilot/web' : task.work + '/web-' + digest;
  const expected = new Map(
    signature.map(([name, sha]) => [reference + '/' + name, sha]),
  );
  assert.deepEqual(members(root, reference).sort(), [...expected.keys()]);
  const journal = readdirSync(safe(root, task.control))
    .filter((n) => /^[a-f0-9-]{36}\.json$/.test(n))
    .map((n) =>
      JSON.parse(readFileSync(safe(root, task.control + '/' + n), 'utf8')),
    );
  const registered = new Map(
    journal
      .filter(
        (e) =>
          e.nonce === task.owner.nonce &&
          e.kind === (pilot ? 'pilot-entry' : 'bundle'),
      )
      .flatMap((e) => e.files.map((f) => [f.path, f.sha256])),
  );
  if (pilot) assert.equal(registered.get(index), snapshot(root, index).sha256);
  for (const [file, sha] of expected) {
    if (!pilot) assert.equal(registered.get(file), sha);
    assert.equal(snapshot(root, file).sha256, sha);
  }
  register(
    root,
    id,
    'web-copy',
    files.filter((f) => !pilot || f !== index),
    { digest },
    (f) =>
      assert.equal(
        f.sha256,
        expected.get(reference + f.path.slice(base.length)),
      ),
  );
}

// Producers submit a verified member list, never a recursive claim on a work tree.
export function recordRuntime(root, id, directory, records) {
  const task = activeTask(root, id);
  if (!task) return;
  assert(/^(source-runtime|delivery-session)-[a-zA-Z0-9]{6}$/.test(directory));
  const prefix = task.work + '/' + directory + '/';
  const expected = new Map(records.map((f) => [prefix + f.path, f]));
  assert(
    expected.size && expected.size === records.length,
    'Duplicate runtime member',
  );
  register(root, id, 'runtime', [...expected.keys()], { directory }, (file) => {
    const source = expected.get(file.path);
    assert.equal(file.bytes, source.bytes);
    assert.equal(
      file.sha256,
      source.sha256,
      'Runtime member differs from verified input',
    );
  });
}

export function recordOutputs(root, id, kind, paths, details = {}) {
  assert(
    !['web-copy', 'test-shell'].includes(kind),
    'Use verified test web registration',
  );
  assert.notEqual(kind, 'pilot-entry', 'Use verified pilot entry registration');
  assert.notEqual(kind, 'runtime', 'Use verified runtime registration');
  assert.notEqual(
    kind,
    'signed-check',
    'Use verified signed check registration',
  );
  register(root, id, kind, paths, details);
}

// Only the isolated signed test producer may claim its own successful fixture.
// Match each generated data root to the same frozen build, and every review
// screenshot to both the per-seat receipt and the independent image index.
export function recordSignedCheck(root, id, directory, runtime, sample) {
  const task = activeTask(root, id);
  if (!task) return;
  assert.match(directory, /^save-verification-[a-zA-Z0-9]{6}$/);
  assert.match(runtime, /^source-runtime-[a-zA-Z0-9]{6}$/);
  if (sample) assert.match(sample, /^[a-z][a-z0-9-]{0,62}$/);
  const source = task.work + '/' + runtime;
  const base = task.work + '/' + directory;
  const page = sample && task.output + '/seated/' + sample;
  const read = (path) => JSON.parse(readFileSync(safe(root, path)));
  const manifest = read(source + '/source-runtime.json');
  assert.equal(manifest.kind, 'isolated-source-test');
  assert.equal(manifest.verification.passed, true);
  assert.equal(relative(manifest.app, safe(root, source + '/app')), '');
  const report = read(
    page ? page + '/report.json' : base + '/verification.json',
  );
  assert.equal(report.status, 'passed');
  assert.deepEqual(report.dataIdentity, {
    buildVersion: manifest.buildVersion,
    buildSha256: hash(JSON.stringify(manifest.files)),
  });
  const { releases, blobs } = read(
    source + '/app/preinstalled-games/catalog.json',
  ).payload;
  // A cache directory may contain files from a different run. Only claim
  // extracted code that belongs to this exact game and verified release.
  const codeMembers = new Map();
  for (const { gameId, code } of releases) {
    const blob = blobs.find((b) => b.id === code && b.kind === 'code');
    assert(blob, 'Missing signed code for ' + gameId);
    for (const member of blob.files)
      codeMembers.set(
        base + '/games/' + gameId + '/blobs/' + code + '/' + member.path,
        member.sha256,
      );
  }
  assert.deepEqual(
    report.results.map((row) => row.releaseId).sort(),
    releases.map((row) => row.releaseId).sort(),
  );
  const files = members(root, base);
  const shots = new Map();
  const keys = new Set();
  for (const release of releases) {
    const key = release.gameId + '-' + (release.variantId ?? 'default');
    const row = report.results.find(
      (result) => result.releaseId === release.releaseId,
    );
    keys.add(key);
    const identity = read(base + '/' + key + '/.tablemax-data.json');
    assert.equal(identity.buildSha256, report.dataIdentity.buildSha256);
    assert.equal(identity.buildVersion, report.dataIdentity.buildVersion);
    if (page) {
      assert.equal(row.status, 'passed');
      assert.equal(row.gameId, release.gameId);
      assert.deepEqual(row.roles.map((role) => role.role).sort(), [
        'desktop',
        'host',
        'phone',
      ]);
      for (const role of row.roles) {
        assert.equal(role.shot, key + '-' + role.role + '.png');
        shots.set(page + '/' + role.shot, role.sha256);
      }
    } else {
      assert.equal(row.key, key);
      assert.equal(row.rollback, true);
    }
  }
  for (const file of files) {
    const [prefix] = file.slice(base.length + 1).split('/');
    assert(
      keys.has(prefix) ||
        prefix === 'games' ||
        prefix === (page ? 'seated-progress.json' : 'verification.json'),
      'Foreign signed check file',
    );
  }
  if (page) {
    const progress = read(base + '/seated-progress.json');
    assert.deepEqual(progress.results, report.results);
    const index = page + '/screenshot-index.json';
    const { records } = read(index);
    assert.deepEqual(
      records.map((row) => page + '/' + row.path).sort(),
      [...shots.keys()].sort(),
    );
    for (const shot of records)
      assert.equal(shot.sha256, shots.get(page + '/' + shot.path));
    files.push(page + '/report.json', index, ...shots.keys());
  }
  register(
    root,
    id,
    'signed-check',
    files,
    { directory, runtime, sample },
    (file) => {
      if (shots.has(file.path)) assert.equal(file.sha256, shots.get(file.path));
      if (
        file.path.startsWith(base + '/games/') &&
        file.path.includes('/blobs/')
      )
        assert.equal(
          file.sha256,
          codeMembers.get(file.path),
          'Unexpected signed code member',
        );
    },
  );
}

function register(root, id, kind, paths, details, verify) {
  const task = activeTask(root, id);
  if (!task) return;
  const files = [...new Set(paths)].map((path) => {
    assert(
      allowed(task, kind, path),
      'Unrecognized ' + kind + ' output: ' + path,
    );
    const file = snapshot(root, path);
    verify?.(file);
    return file;
  });
  const entry = {
    version: 1,
    nonce: task.owner.nonce,
    kind,
    pid: process.pid,
    startedMs: Date.now() - process.uptime() * 1000,
    lifecycle: 'task-close',
    details,
    files,
  };
  writeFileSync(
    safe(root, task.control + '/' + randomUUID() + '.json'),
    JSON.stringify(entry),
    { flag: 'wx' },
  );
}
export function recordScene(root, report, area, scenes) {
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
  };
  const files = [];
  if (status === 'passed') {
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
      if (data.checks?.delta && data.editor) {
        const appearance = prefix + 'appearance.json';
        assert.equal(
          snapshot(root, appearance).sha256,
          hash(JSON.stringify(data.checks.delta, null, 2) + '\n'),
        );
        files.push(appearance);
      }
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
  const base = historyRun(run);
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
    command: process.argv
      .slice(2)
      .filter((x) => /^(?:--scope=|--preset=|--force$)/.test(x)),
  });
}
