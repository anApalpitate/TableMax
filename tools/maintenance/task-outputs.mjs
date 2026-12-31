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
const installerInputs = [
  'cleanup-plan.mjs',
  'inno-recipe/TableMax.iss',
  'inno-recipe/build-config.iss',
  'inno-recipe/compiler.log',
  'inno-recipe/uninstall-helper.iss',
  'inno-recipe/languages/ChineseSimplified.isl',
  ...['TableMax', 'Updater', 'UpdateHelper'].map(
    (n) => 'candidate/' + n + '.exe.AssemblyInfo.cs',
  ),
];
// Per-task, disposable copies of the official Windows 4.8 editor only.
// The persistent tool cache and the web templates are never task outputs.
const sceneTools = new Map([
  [
    'godot.zip',
    'a7e86c1dcbf8a1846f5f26c3d35a2bdd222459b5fc74c52f13f4422941e38001',
  ],
  [
    'editor/Godot_v4.8-stable_win64.exe',
    '8c7728414c31641c0ce9411dc0e00f2f06915890d7fbf94e63b6592379ee491c',
  ],
  [
    'editor/Godot_v4.8-stable_win64_console.exe',
    'ed6b4ff9746751385a42427bc2000307002a220d3672a9aed9c0fea44669527e',
  ],
]);
export function allowed(task, kind, path, sha256) {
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
  if (kind === 'fixture-program') {
    if (!/^installation-user-[0-9a-f]{32}$/.test(task.id)) return false;
    const proof = task.output + '/standard/verified-runtime/';
    if (path.startsWith(proof)) {
      const asset = path.slice(proof.length);
      return asset === '.tablemax-release.json' || staticProgram(asset);
    }
    if (!path.startsWith(task.work + '/')) return false;
    const local = path.slice(task.work.length + 1);
    const m =
      /^installation-verify-[a-zA-Z0-9]{6}\/程序 目录\/(?:data\/\.installation-transactions\/[a-f0-9-]{36}\/next-files\/)?(.+)$/.exec(
        local,
      );
    if (!m) return false;
    return (
      /^(?:TableMax\.exe|Updater\.exe|UpdateHelper\.exe|data\/app\/(?:\.tablemax-release\.json|uninstaller\.ico))$/.test(
        m[1],
      ) ||
      (m[1].startsWith('data/app/') &&
        staticProgram(m[1].slice('data/app/'.length)))
    );
  }
  if (kind === 'wizard-check') {
    // Only copies named by a passing isolated harness, never an installed
    // product, the export itself or a whole temporary user profile.
    if (path.startsWith(task.output + '/')) {
      return /^wizard-[a-z0-9-]+\/(?:report\.json|screenshot-index\.json|compile\.log|run\.log|\d\d-[a-z0-9-]+\.png)$/.test(
        path.slice(task.output.length + 1),
      );
    }
    if (!path.startsWith(task.work + '/')) return false;
    const member = path.slice(task.work.length + 1);
    if (member.startsWith('fixture-native/'))
      return (
        /^installation-user-[0-9a-f]{32}$/.test(task.id) &&
        /^fixture-native\/(?:payload\.zip|obj\/Release\/TableMax\.exe|app\/(?:TableMax\.exe(?:\.config)?|Microsoft\.Web\.WebView2\.(?:Core|WinForms)\.dll|(?:runtimes\/win-x64\/native\/)?WebView2Loader\.dll))$/.test(
          member,
        )
      );
    if (
      /^installer-wizard-[A-Za-z0-9]{6}\/(?:InstallerWizardHarness\.exe|installer\.log|plan\.json|result\.json|captures\/\d\d-[a-z0-9-]+\.png|安装包 目录\/(?:TableMax-installation-fixture\.exe|朋友资料\.txt)|(?:原配置 目录|安装包 目录\/TableMax)\/(?:仅向导输入\.txt|TableMax\.config\.json))$/.test(
        member,
      )
    )
      return true;
    if (
      /^wizard-fixture-[A-Za-z0-9]{6}\/(?:TableMax-installation-fixture\.exe|(?:release-manifest|installation-fixture-manifest|fixture-delivery)\.json)$/.test(
        member,
      )
    )
      return true;
    const match = /^installation-package-[A-Za-z0-9]{6}\/(.+)$/.exec(member);
    if (!match) return false;
    const item = match[1];
    return (
      installerInputs.includes(item) ||
      /^candidate\/(?:installation-manifest\.json|TableMax\.exe|Updater\.exe|UpdateHelper\.exe|data\/app\/uninstaller\.ico)$/.test(
        item,
      ) ||
      (item.startsWith('candidate/data/app/') &&
        (item === 'candidate/data/app/.tablemax-release.json' ||
          staticProgram(item.slice('candidate/data/app/'.length))))
    );
  }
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
      /^games\/modern-art\/blobs\/[a-f0-9]{64}\/web\/AuctionSpotlight-[\w-]{8}\.css$/,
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
    case 'scene-tool':
      return (
        sceneTools.has(name) && (!sha256 || sceneTools.get(name) === sha256)
      );
    case 'reuse':
      return /^reuse\/[a-f0-9]{64}\.json$/.test(name);
    case 'internal-preview':
      return /^(?:ui|matrix)\/[a-z0-9-]+\/preview\.html$/.test(name);
    case 'service':
      return (
        service.test(name) ||
        /^scratch\/tablemax-avatar-upload-[a-zA-Z0-9]{6}\/(?:\.tablemax-data\.json|(?:room|foundation)\.sqlite|logs\/service\.log)$/.test(
          name,
        )
      );
    case 'runtime':
      return runtimeMember(name);
    case 'mac-session':
      return (
        task.id.startsWith('mac-') &&
        (/^runtime-[a-zA-Z0-9]{6}\/(?:node|Node-LICENSE\.txt|runtime-manifest\.json|\.tablemax-development\.json|modules\.json|server\.cjs(?:\.br)?|bot-worker\.cjs|(?:web|games|bots|preinstalled-games)\/.+)$/.test(
          name,
        ) ||
          /^(?:probe-[a-zA-Z0-9]{6}|(?:dev|signed)-[a-f0-9]{64})\/(?:\.tablemax-tauri-prototype|\.tablemax-data\.json|display-settings\.json|(?:room|foundation)\.sqlite(?:-wal|-shm)?|logs\/service\.log|learning\/(?:uno-decisions-v1\.jsonl|preferences\.json)|games\/.+)$/.test(
            name,
          ))
      );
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
    case 'server-test':
      return /^scratch\/tablemax-(?:avatar-data|platform)-[a-zA-Z0-9]{6}\/(?:\.tablemax-data\.json|foundation\.sqlite|room\.sqlite(?:-shm|-wal)?|logs\/service\.log)$/.test(
        name,
      );
    case 'test-shell':
      return /^(?:modern-art-web-|scratch\/(?:(?:tablemax(?:-open|-avatar)?|room-sync)-web|tablemax-avatar-page)-)[a-zA-Z0-9]{6}\/index\.html$/.test(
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
  const restart =
    /^desktop\/\.assemblies\/(?:tauri|winforms)-[a-f0-9]{64}\/(.+)$/.exec(name);
  if (restart) return staticProgram(restart[1]);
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
  return staticProgram(file.slice(4));
}
function staticProgram(member) {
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
    : path.includes('/tablemax-avatar-page-')
      ? '<html>avatar upload</html>'
      : path.includes('/tablemax-avatar-web-')
        ? '<html>local avatar fixture</html>'
        : '<html>local</html>';
  register(root, id, 'test-shell', [path], {}, (f) =>
    assert.equal(f.sha256, hash(html)),
  );
}

// These two Vitest suites create a fresh local web stub beside every service.
// Require an exact pair, stopped service, and a passing receipt owned by this
// task. A name, a database header or an empty WAL alone cannot identify it.
export function recordServerTest(root, id, run, data, web) {
  const task = activeTask(root, id);
  assert(task);
  const info = /^tablemax-(platform|avatar-data)-[A-Za-z0-9]{6}$/.exec(data);
  assert(info && /^tablemax-(?:avatar-)?web-[A-Za-z0-9]{6}$/.test(web));
  const avatar = info[1] === 'avatar-data';
  assert.equal(avatar, web.startsWith('tablemax-avatar-web-'));
  const suite =
    'apps/server/src/' + (avatar ? 'avatar' : 'platform') + '.test.ts';
  const base = task.work + '/scratch/';
  const dir = base + data,
    stub = base + web,
    html = stub + '/index.html';
  const report = historyRun(run) + '/results.json';
  const digest = snapshot(root, report);
  const known = readdirSync(safe(root, task.control))
    .filter((n) => /^[a-f0-9-]{36}\.json$/.test(n))
    .some((n) => {
      const receipt = JSON.parse(
        readFileSync(safe(root, task.control + '/' + n)),
      );
      return (
        receipt.nonce === task.owner.nonce &&
        receipt.kind === 'verification' &&
        receipt.details.run === run &&
        receipt.details.state === 'passed' &&
        receipt.files.some(
          (f) => f.path === report && f.sha256 === digest.sha256,
        )
      );
    });
  assert(known, 'Unregistered server verification');
  const result = JSON.parse(readFileSync(safe(root, report)));
  assert(
    result.run.id === run &&
      result.run.state === 'passed' &&
      result.cases.some((c) => c.file === suite && c.status === 'passed'),
  );
  const start = Date.parse(result.run.started),
    end = Date.parse(result.run.finished);
  const during = (t) => t >= start && t <= end + 1;
  const stats = (p) => lstatSync(safe(root, p));
  assert(
    during(stats(dir).birthtimeMs) &&
      during(stats(stub).birthtimeMs) &&
      Math.abs(stats(dir).birthtimeMs - stats(stub).birthtimeMs) < 1000,
  );
  assert.deepEqual(members(root, stub), [html]);
  const names = [
    '.tablemax-data.json',
    'foundation.sqlite',
    'room.sqlite',
    'logs/service.log',
  ];
  if (existsSync(safe(root, dir + '/room.sqlite-wal')))
    names.push('room.sqlite-wal', 'room.sqlite-shm');
  const files = names.map((n) => dir + '/' + n);
  assert.deepEqual(members(root, dir).sort(), [...files].sort());
  const expected = new Map(
    files.map((p) => {
      assert(during(stats(p).birthtimeMs) && during(stats(p).mtimeMs));
      return [p, snapshot(root, p)];
    }),
  );
  const read = (n) => readFileSync(safe(root, dir + '/' + n));
  const marker = JSON.parse(read('.tablemax-data.json'));
  assert(
    marker.schemaVersion === 1 &&
      /^[a-f0-9]{64}$/.test(marker.buildSha256) &&
      marker.foundationFormat === 2 &&
      marker.roomFormat === 3,
  );
  const log = read('logs/service.log')
    .toString()
    .trim()
    .split(/\r?\n/)
    .map((x) => JSON.parse(x));
  assert(
    log.at(-1).event === 'service-stopped' &&
      log.every(
        (e) =>
          during(Date.parse(e.at)) &&
          ['service-ready', 'service-stopped'].includes(e.event),
      ),
  );
  for (const n of ['room.sqlite', 'foundation.sqlite'])
    assert.equal(read(n).subarray(0, 16).toString(), 'SQLite format 3\0');
  if (names.includes('room.sqlite-wal')) {
    assert.equal(read('room.sqlite-wal').length, 0);
    assert.equal(read('room.sqlite-shm').length, 32768);
  }
  recordTestShell(root, id, html);
  register(root, id, 'server-test', files, { run, suite }, (f) =>
    assert.deepEqual(f, expected.get(f.path)),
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

export function restartAssemblyKey(records) {
  const entries = records.map(({ path, sha256 }) => [path, sha256]);
  assert.equal(
    new Set(entries.map(([path]) => path.toLowerCase())).size,
    entries.length,
    'Duplicate assembly member',
  );
  return hash(
    JSON.stringify(entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
  );
}

// Producers submit a verified member list, never a recursive claim on a work tree.
export function recordRuntime(root, id, directory, records) {
  const task = activeTask(root, id);
  if (!task) return;
  const assembly =
    /^desktop\/\.assemblies\/(?:tauri|winforms)-([a-f0-9]{64})$/.exec(
      directory,
    );
  if (assembly)
    assert.equal(
      restartAssemblyKey(records),
      assembly[1],
      'Assembly fingerprint mismatch',
    );
  else
    assert(
      /^(source-runtime|delivery-session)-[a-zA-Z0-9]{6}$/.test(directory),
    );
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

// Claim only members of a completed Mac runtime or disposable profile. The
// caller holds the session lock and has checked the user's preview digest.
export function recordMacSession(root, id, dir) {
  const task = activeTask(root, id);
  assert(task && /^mac-/.test(id) && !/[\\/]/.test(dir));
  const ledger = JSON.parse(
    readFileSync(safe(root, task.control + '/mac.json')),
  );
  assert.equal(ledger.owner, task.owner.nonce);
  const files = members(root, task.work + '/' + dir)
    .sort()
    .map((path) => snapshot(root, path));
  assert.equal(
    hash(JSON.stringify(files)),
    ledger.items[dir]?.digest,
    'Mac session changed',
  );
  const expected = new Map(files.map((file) => [file.path, file]));
  register(root, id, 'mac-session', [...expected.keys()], { dir }, (file) =>
    assert.deepEqual(file, expected.get(file.path)),
  );
}

export function recordOutputs(root, id, kind, paths, details = {}) {
  assert.notEqual(kind, 'mac-session', 'Use verified Mac session registration');
  assert(
    !['web-copy', 'test-shell', 'server-test'].includes(kind),
    'Use verified test web registration',
  );
  assert.notEqual(kind, 'pilot-entry', 'Use verified pilot entry registration');
  assert.notEqual(kind, 'runtime', 'Use verified runtime registration');
  assert.notEqual(kind, 'wizard-check', 'Use verified wizard registration');
  assert.notEqual(
    kind,
    'fixture-program',
    'Use verified fixture program registration',
  );
  assert.notEqual(
    kind,
    'signed-check',
    'Use verified signed check registration',
  );
  register(root, id, kind, paths, details);
}

// The installation verifier places a program copy below a new random root.
// Claim only exact application files from the test product. Never infer that
// a save, a web profile, or other data belongs to us from its parent path.
export function recordFixtureProgram(root, id, folder, reportFolder) {
  const task = activeTask(root, id);
  assert(task && /^installation-user-[0-9a-f]{32}$/.test(id));
  assert.match(folder, /^installation-verify-[a-zA-Z0-9]{6}$/);
  assert.match(reportFolder, /^[a-z][a-z0-9-]{0,40}$/);
  const output = task.output + '/' + reportFolder + '/';
  const base = task.work + '/' + folder + '/';
  const install = base + '程序 目录/';
  const fixtureId = '{ABFDE9A8-48D2-48D5-BC51-2A2D03F0D4F5}';
  const read = (p) => JSON.parse(readFileSync(safe(root, p), 'utf8'));
  const exact = (actual, expected) =>
    assert.equal(relative(actual, safe(root, expected)), '');
  const claims = new Map();
  const claim = (prefix, records) => {
    assert(
      records.length && records.some((f) => f.path.endsWith('web/index.html')),
    );
    for (const f of records) {
      const path = prefix + f.path;
      assert(!claims.has(path) && allowed(task, 'fixture-program', path));
      claims.set(path, f);
    }
  };
  const success = reportFolder === 'standard';
  const manifest = read(
    install + 'data/' + (success ? '.uninstalled.json' : '.install.json'),
  );
  assert.equal(manifest.productId, fixtureId);
  exact(manifest.root, install.slice(0, -1));
  exact(manifest.boxRoot, install + 'data');
  assert(
    !readdirSync(safe(root, install.slice(0, -1))).some((name) =>
      /^unins\d+\.exe$/i.test(name),
    ),
  );
  assert.equal(
    hash(readFileSync(safe(root, install + '朋友资料.txt'))),
    hash('Preserved unrelated original\n'),
  );
  const log = read(output + 'installer-logs/index.json');
  exact(log.logs.install.sourcePath, base + 'install.log');
  const receipt = read(install + 'data/.installer-receipt.json');
  assert.equal(receipt.productId, fixtureId);
  assert.equal(receipt.sha256, log.installerSha256);
  assert.equal(receipt.installationId, manifest.installationId);
  assert.equal(
    snapshot(root, base + 'install.log').sha256,
    log.logs.install.sha256,
  );
  if (success) {
    const proof = read(output + 'proof.json'),
      post = proof.postUninstallReinstall;
    assert(
      proof.fixture === true &&
        !proof.isolatedWindows &&
        proof.result === 'passed' &&
        proof.uninstalled === true,
    );
    assert.equal(proof.productId, fixtureId);
    assert.equal(proof.installerSha256, receipt.sha256);
    assert.equal(proof.verifiedRuntime.executableSha256, proof.installerSha256);
    assert.equal(post.result, 'passed');
    assert(post.finalUninstalled);
    assert.equal(post.installationId, manifest.installationId);
    exact(proof.installRoot, install.slice(0, -1));
    const target = output + 'verified-runtime/';
    exact(proof.verifiedRuntime.path, target.slice(0, -1));
    const app = manifest.files
      .filter(
        (f) =>
          f.path.startsWith('data/app/') &&
          f.path !== 'data/app/uninstaller.ico',
      )
      .map((f) => ({ ...f, path: f.path.slice('data/app/'.length) }));
    const sort = (files) =>
      [...files].sort((a, b) => a.path.localeCompare(b.path));
    assert.deepEqual(sort(app), sort(proof.verifiedRuntime.files));
    assert.equal(
      manifest.payloadManifestSha256,
      proof.verifiedRuntime.payloadManifestSha256,
    );
    claim(target, app);
  } else {
    // A failed install does not automatically make a disposable tree. Require
    // the original test-only installer and the independently verified manifest.
    const local = relative(root, log.sourceExecutable).replaceAll('\\', '/');
    assert(
      local.startsWith(task.work + '/') &&
        /^wizard-fixture-[a-zA-Z0-9]{6}\/TableMax-installation-fixture\.exe$/.test(
          local.slice(task.work.length + 1),
        ),
    );
    assert.equal(snapshot(root, local).sha256, receipt.sha256);
    assert.equal(log.logs.install.process.result, 'failed');
    assert([4, 7].includes(log.logs.install.process.code));
    const frozen = read(dirname(local) + '/installation-fixture-manifest.json');
    assert.equal(frozen.productId, fixtureId);
    assert.equal(frozen.payloadManifestSha256, manifest.payloadManifestSha256);
    assert.deepEqual(frozen.files, manifest.files);
    claim(install, manifest.files);
    const tx = install + 'data/.installation-transactions';
    const names = readdirSync(safe(root, tx));
    assert.equal(names.length, 1);
    assert.match(names[0], /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
    const dir = tx + '/' + names[0] + '/';
    const state = read(dir + 'state.json');
    const staging = log.logs.install.process.code === 7;
    assert.equal(state.phase, staging ? 'health-failed' : 'completed');
    exact(state.root, install.slice(0, -1));
    exact(state.dataDirectory, install + 'data');
    assert.deepEqual(read(dir + 'target.json'), manifest);
    assert.deepEqual(read(dir + 'target-receipt.json'), receipt);
    assert.equal(existsSync(safe(root, dir + 'next-files')), staging);
    if (staging) claim(dir + 'next-files/', manifest.files);
  }
  register(
    root,
    id,
    'fixture-program',
    [...claims.keys()],
    { folder, reportFolder, testOnly: true },
    (f) => {
      const source = claims.get(f.path);
      assert.equal(f.sha256, source.sha256);
      assert.equal(f.bytes, source.bytes);
    },
  );
}

// A wizard-only fixture is disposable after every reader has finished.
// Work member hashes come from the harness, not from a directory walk.
export function recordWizardChecks(root, id, runs) {
  const task = activeTask(root, id);
  assert(task && runs.length);
  const files = new Map();
  const local = (absolute) => relative(root, absolute).split('\\').join('/');
  function member(path, record) {
    assert(
      allowed(task, 'wizard-check', path),
      'Unexpected wizard member: ' + path,
    );
    const f = snapshot(root, path);
    if (record) {
      assert.equal(f.bytes, record.bytes);
      assert.equal(f.sha256, record.sha256);
    }
    files.set(path, f);
    return safe(root, path);
  }
  const read = (path, expected) =>
    JSON.parse(readFileSync(member(path, expected)));
  const testId = '{ABFDE9A8-48D2-48D5-BC51-2A2D03F0D4F5}';
  let fixture;
  for (const run of runs) {
    assert.match(run, /^wizard-[a-z0-9-]+$/);
    const base = task.output + '/' + run + '/';
    const report = read(base + 'report.json');
    const w = report.windowVerification;
    const probe = report.result === 'api-probe-passed-not-installer-proof';
    assert(
      report.originalExecutable === false &&
        report.executionProfile === null &&
        report.failures === 0,
    );
    assert(
      w.passed &&
        w.remainingOwnProcesses === 0 &&
        w.closedPrivateDesktop &&
        w.restoredOriginalDesktop,
    );
    assert.equal(report.execution.code, 0);
    assert.equal(report.execution.timedOut, false);
    assert.deepEqual(w.registrationBefore, []);
    assert.deepEqual(w.registrationAfter, []);
    assert.equal(w.mode, probe ? 'api-probe' : 'installer-wizard');
    if (!probe) {
      assert.equal(report.result, 'actual-wizard-cancel-passed');
      assert.equal(report.delivery.productId, testId);
      assert(
        w.checks.some(
          (c) =>
            c.name === 'no-registration-or-target-after-cancel' && c.passed,
        ),
      );
      const path = local(report.delivery.record.path);
      assert(
        path.startsWith(task.work + '/wizard-fixture-') &&
          path.endsWith('/fixture-delivery.json'),
      );
      assert(!fixture || fixture === path);
      fixture = path;
      assert.equal(
        dirname(report.delivery.record.path),
        dirname(report.delivery.original.path),
      );
      assert.equal(
        local(report.delivery.original.path),
        path.slice(0, path.lastIndexOf('/') + 1) +
          'TableMax-installation-fixture.exe',
      );
      assert.equal(
        local(report.delivery.launchCopy.path),
        local(report.work) + '/安装包 目录/TableMax-installation-fixture.exe',
      );
      member(path, report.delivery.record);
      member(local(report.delivery.original.path), report.delivery.original);
      member(
        local(report.delivery.launchCopy.path),
        report.delivery.launchCopy,
      );
      assert.equal(
        report.delivery.original.sha256,
        report.delivery.launchCopy.sha256,
      );
    }
    const work = local(report.work);
    assert(
      work.startsWith(task.work + '/') &&
        /^installer-wizard-[A-Za-z0-9]{6}$/.test(
          work.slice(task.work.length + 1),
        ),
    );
    for (const f of report.workFiles) {
      assert.equal(local(f.path), work + '/' + f.name);
      member(work + '/' + f.name, f);
    }
    for (const shot of report.screenshots) {
      assert.match(shot.path, /^\d\d-[a-z0-9-]+\.png$/);
      member(base + shot.path, shot);
    }
    for (const name of ['compile.log', 'run.log', 'screenshot-index.json'])
      member(base + name);
  }
  if (fixture) {
    const delivery = read(fixture),
      exe = delivery.executable,
      stage = exe.installation;
    const prefix = fixture.slice(0, fixture.lastIndexOf('/') + 1);
    assert.equal(stage.productId, testId);
    assert(
      stage.recipe.fixtureOptions && !stage.recipe.fixtureOptions.handoffTest,
    );
    assert.equal(local(exe.path), prefix + 'TableMax-installation-fixture.exe');
    member(local(exe.path), exe);
    const manifest = read(prefix + 'installation-fixture-manifest.json');
    assert.equal(manifest.productId, testId);
    const dir = local(stage.candidateDirectory);
    assert(
      dir.startsWith(task.work + '/') &&
        /^installation-package-[A-Za-z0-9]{6}\/candidate$/.test(
          dir.slice(task.work.length + 1),
        ),
    );
    const build = dir.slice(0, -'candidate'.length);
    const raw = readFileSync(member(dir + '/installation-manifest.json'));
    assert.equal(hash(raw), stage.manifestSha256);
    assert.deepEqual(manifest, JSON.parse(raw));
    assert.equal(
      hash(readFileSync(member(prefix + 'release-manifest.json'))),
      manifest.payloadManifestSha256,
    );
    for (const f of manifest.files) {
      assert(!f.path.includes('..') && !f.path.startsWith('/'));
      member(dir + '/' + f.path, f);
    }
    // A native test build may have a dedicated archive. Ignore source
    // payloads and normal release inputs even if their hash is the same.
    const native = task.work + '/fixture-native/';
    if (
      delivery.archivePath &&
      local(delivery.archivePath) === native + 'payload.zip'
    ) {
      const archive = member(native + 'payload.zip');
      assert.equal(hash(readFileSync(archive)), exe.payloadSha256);
      for (const app of [
        'app/TableMax.exe',
        'app/TableMax.exe.config',
        'app/Microsoft.Web.WebView2.Core.dll',
        'app/Microsoft.Web.WebView2.WinForms.dll',
        'app/WebView2Loader.dll',
        'app/runtimes/win-x64/native/WebView2Loader.dll',
        'obj/Release/TableMax.exe',
      ]) {
        const path = native + app;
        if (!existsSync(safe(root, path))) continue;
        const record = manifest.files.find(
          (f) => f.path === 'data/app/' + app.split('/').at(-1),
        );
        assert(record);
        member(path, record);
      }
    }
    for (const file of installerInputs) member(build + file);
    const script = readFileSync(
      safe(root, build + 'inno-recipe/build-config.iss'),
      'utf8',
    );
    assert(/^#define FixtureBuild 1\r?$/m.test(script));
    assert(script.includes('#define ProductId "' + testId + '"'));
  }
  register(root, id, 'wizard-check', [...files.keys()], { runs }, (file) =>
    assert.deepEqual(file, files.get(file.path)),
  );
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
    if (kind === 'scene-tool')
      assert(
        allowed(task, kind, path, file.sha256),
        'Unverified scene compiler',
      );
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
