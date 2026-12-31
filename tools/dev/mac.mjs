import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { constants, existsSync, readFileSync, unlinkSync } from 'node:fs';
import { access, chmod, copyFile, mkdir, mkdtemp } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../shared/workspace-root.mjs';

const target = 'aarch64-apple-darwin';
const manifest = 'apps/desktop/tauri-prototype/Cargo.toml';
const commands = {
  doctor: [],
  task: ['task', 'digest'],
  stage: [
    'task',
    'mode',
    'node-archive',
    'snapshot',
    'source-proof',
    'runtime',
    'sha256',
  ],
  tables: ['task', 'mode', 'runtime', 'sha256', 'node-archive'],
  app: ['task', 'node-archive', 'runtime', 'sha256'],
  installer: ['task', 'node-archive'],
  dev: ['task', 'mode', 'node-archive', 'runtime', 'sha256', 'lan'],
  probe: ['task', 'mode', 'node-archive', 'runtime', 'sha256'],
  stop: ['task'],
  smoke: ['task', 'mode', 'runtime', 'sha256', 'all'],
};
const usage = `From the repository root:
  node tools/dev/mac.mjs doctor
  node tools/dev/mac.mjs task begin --task=mac-example
  node tools/dev/mac.mjs stage --task=mac-example --node-archive=<official tar.xz>
  node tools/dev/mac.mjs smoke --task=mac-example --runtime=<directory> --sha256=<trusted digest> [--mode=signed] [--all]
  node tools/dev/mac.mjs probe --task=mac-example --runtime=<directory> --sha256=<trusted digest> [--mode=signed]
  node tools/dev/mac.mjs tables --task=mac-example --runtime=<directory> --sha256=<trusted digest> [--mode=signed]
  node tools/dev/mac.mjs app --task=mac-example --node-archive=<official tar.xz>
  node tools/dev/mac.mjs installer --task=mac-example --node-archive=<official tar.xz>
  node tools/dev/mac.mjs dev --task=mac-example --node-archive=<official tar.xz> [--lan]
  node tools/dev/mac.mjs stop --task=mac-example
  node tools/dev/mac.mjs task preview --task=mac-example
  node tools/dev/mac.mjs task close --task=mac-example --digest=<preview digest>
Signed input producer: node tools/dev/mac.mjs stage --task=... --mode=signed --source-proof=<source-runtime.json> --snapshot=<shared id> --node-archive=...
To copy a transferred directory with the correct Node permissions use node tools/dev/mac.mjs stage --runtime=... --sha256=... --mode=signed --task=...`;

export function parseMacArgs(argv) {
  const [action, ...args] = argv;
  assert(Object.hasOwn(commands, action), usage);
  const options = Object.fromEntries(
    commands[action].map((k) => [
      k,
      { type: ['lan', 'all'].includes(k) ? 'boolean' : 'string' },
    ]),
  );
  const {
    values: v,
    positionals,
    tokens,
  } = parseArgs({
    args: args[0] === '--' ? args.slice(1) : args,
    options,
    allowPositionals: action === 'task',
    tokens: true,
  });
  for (const token of tokens)
    if (token.kind === 'option') {
      assert.equal(
        tokens.filter((t) => t.kind === 'option' && t.name === token.name)
          .length,
        1,
        'Duplicate option',
      );
      assert(v[token.name], 'Missing option value');
    }
  if (action !== 'doctor')
    assert.match(
      v.task ?? '',
      /^mac-[a-z0-9][a-z0-9-]{0,59}$/,
      'Use a new mac- task ID',
    );
  if (action === 'task') {
    assert(
      positionals.length === 1 &&
        ['begin', 'preview', 'close'].includes(positionals[0]),
      usage,
    );
    assert.equal(
      !!v.digest,
      positionals[0] === 'close',
      'Use the preview digest only for close',
    );
  } else if (
    ['dev', 'app', 'installer', 'tables', 'stage', 'probe', 'smoke'].includes(
      action,
    )
  ) {
    v.mode ??= 'development';
    assert(['development', 'signed'].includes(v.mode), 'Invalid --mode');
    assert.equal(
      !!v.runtime,
      !!v.sha256,
      '--runtime requires a trusted --sha256',
    );
    if (v.runtime) {
      assert(
        !v['node-archive'] && !v.snapshot && !v['source-proof'],
        'Do not combine transferred and local inputs',
      );
      assert.match(v.sha256, /^[a-f0-9]{64}$/);
    } else {
      assert(
        v['node-archive'],
        'Supply --node-archive or a previously staged --runtime',
      );
      if (v.mode === 'signed')
        assert(
          v['source-proof'] && v.snapshot,
          'Pin both the source proof and shared snapshot',
        );
      else
        assert(
          !v['source-proof'],
          'Development mode cannot load a signed proof',
        );
    }
  }
  return { action, command: positionals[0], ...v };
}

function tool(program, args) {
  const result = spawnSync(program, args, {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 15000,
  });
  return result.status === 0 ? result.stdout.trim() : null;
}
function doctor() {
  const require = createRequire(import.meta.url);
  const dependencies = ['vite', 'typescript', 'esbuild'].filter((name) => {
    try {
      require.resolve(name);
      return false;
    } catch {
      return true;
    }
  });
  const apple = process.platform === 'darwin' && process.arch === 'arm64';
  const versions = {
    system: process.platform,
    cpu: process.arch,
    node: process.versions.node,
    pnpm:
      process.env.npm_config_user_agent?.match(/pnpm\/([^ ]+)/)?.[1] ??
      tool('pnpm', ['--version']),
    rust: tool('rustc', ['-vV']),
    cargo: tool('cargo', ['--version']),
    sdk: apple ? tool('xcrun', ['--sdk', 'macosx', '--show-sdk-path']) : null,
    os: apple ? tool('sw_vers', ['-productVersion']) : null,
  };
  const missing = [];
  if (!apple) missing.push('Native Apple Silicon terminal');
  if (versions.node !== readFileSync('.node-version', 'utf8').trim())
    missing.push('Locked Node');
  if (
    'pnpm@' + versions.pnpm !==
    JSON.parse(readFileSync('package.json')).packageManager
  )
    missing.push('Locked pnpm');
  if (!versions.rust?.includes('host: ' + target) || !versions.cargo)
    missing.push('Native Rust and Cargo');
  if (!versions.sdk) missing.push('macOS SDK / Command Line Tools');
  if (dependencies.length) missing.push('pnpm install --frozen-lockfile');
  return { versions, missing, ready: !missing.length };
}

async function input(v, task) {
  const { verifyAppleRuntime, stageAppleSiliconRuntime, nodeArchiveSha256 } =
    await import('../build/stage-apple-silicon-runtime.mjs');
  if (v.runtime) {
    const source = resolve(v.runtime);
    const info = await verifyAppleRuntime(source, v.sha256, {
      executable: false,
    });
    assert.equal(info.mode, v.mode, 'Unexpected runtime mode');
    if (v.action !== 'stage')
      return { output: source, manifestSha256: v.sha256, mode: info.mode };
    const prior = task.findRuntime((meta) => meta.manifestSha256 === v.sha256);
    if (prior) {
      await verifyAppleRuntime(prior.output, prior.manifestSha256);
      return prior;
    }
    // A transfer from Windows may lose the executable bit. Never change the supplied original.
    const output = await mkdtemp(join(task.work, 'runtime-'));
    for (const { path } of [...info.files, { path: 'runtime-manifest.json' }]) {
      const file = join(output, path);
      await mkdir(dirname(file), { recursive: true });
      await copyFile(join(source, path), file, constants.COPYFILE_EXCL);
    }
    await chmod(join(output, 'node'), 0o755);
    await verifyAppleRuntime(output, v.sha256);
    task.seal(output, {
      mode: info.mode,
      manifestSha256: v.sha256,
      snapshot: info.snapshot,
    });
    return { output, manifestSha256: v.sha256, mode: info.mode };
  }
  let snapshotId = v.snapshot;
  if (!snapshotId) {
    const { buildProject } = await import('../build/build.mjs');
    snapshotId = (
      await buildProject([
        '--production',
        '--shared-runtime',
        ...(v.dual ? ['--dual'] : []),
      ])
    ).id;
  }
  if (v.mode === 'development') {
    const prior = task.findRuntime(
      (meta) => meta.mode === 'development' && meta.snapshot === snapshotId,
    );
    if (prior) {
      const { hash } = await import('../maintenance/task-outputs.mjs');
      assert.equal(
        hash(readFileSync(v['node-archive'])),
        nodeArchiveSha256,
        'Wrong Node archive',
      );
      await verifyAppleRuntime(prior.output, prior.manifestSha256);
      return prior;
    }
  }
  const staged = await stageAppleSiliconRuntime(null, v['node-archive'], {
    snapshotId,
    sourceProof: v['source-proof'],
    development: v.mode === 'development',
    dual: v.dual,
    outputRoot: task.work,
  });
  task.seal(staged.output, {
    mode: staged.mode,
    manifestSha256: staged.manifestSha256,
    snapshot: staged.snapshot,
  });
  return staged;
}

function childResult(child) {
  return new Promise((accept, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) =>
      code === 0 ? accept() : reject(Error('Child exit ' + (signal ?? code))),
    );
  });
}

export async function launch(exe, args, task, probe, strict = false) {
  const env = { ...process.env };
  for (const key of Object.keys(env))
    if (/^(?:TABLEMAX_|NODE_OPTIONS$|NODE_PATH$)/.test(key)) delete env[key];
  const child = spawn(exe, [...args, '--stop-on-eof'], {
    env,
    windowsHide: true,
    detached: process.platform === 'darwin',
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const result = childResult(child);
  const lines = createInterface({ input: child.stdout });
  const ports = [];
  let drained = 0,
    passed = 0;
  lines.on('line', (line) => {
    const ready = /^service-ready-ms=\d+ port=(\d+)$/.exec(line);
    if (ready) ports.push(Number(ready[1]));
    if (line === 'service-stopped=drained') drained++;
    if (probe === true && line === 'bridge-probe=passed') passed++;
    if (typeof probe === 'string' && line === 'table-probe=' + probe) passed++;
    if (/^[a-z-]+=(?:[a-z-]+[0-9]*|[0-9]+)(?: port=[0-9]+)?$/.test(line))
      console.log(line);
  });
  const stop = () => child.stdin.end();
  const request = join(task.control, task.session + '.stop');
  const timer = setInterval(() => {
    if (existsSync(request)) stop();
  }, 250);
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  const timeout = probe || strict ? setTimeout(stop, 150000) : null;
  try {
    await result;
    assert.equal(drained, 1, 'Service did not confirm shutdown exactly once');
    if (probe) assert.equal(passed, 1, 'No unique bridge confirmation');
    if (strict) {
      assert.equal(ports.length, 1, 'Expected one native service ready event');
      const { confirmReleased } = await import('./mac-smoke.mjs');
      await confirmReleased(ports[0]);
    }
    return drained;
  } finally {
    clearInterval(timer);
    clearTimeout(timeout);
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    if (existsSync(request)) unlinkSync(request);
  }
}

export function macDebugExecutable() {
  return resolve(
    'build/tauri-prototype',
    target,
    'debug',
    'tablemax-tauri-prototype',
  );
}

export async function buildMacHost(
  staged,
  { app = false, offline = false, installed = false } = {},
) {
  assert(
    process.platform === 'darwin' && process.arch === 'arm64',
    'Use an Apple Silicon Mac',
  );
  const { verifyAppleRuntime } =
    await import('../build/stage-apple-silicon-runtime.mjs');
  const targetDir = resolve('build/tauri-prototype');

  const env = { ...process.env };
  delete env.TABLEMAX_BUNDLED_RECEIPT;
  delete env.TABLEMAX_LOCAL_EDITION;
  assert(!installed || app);
  if (installed) env.TABLEMAX_LOCAL_EDITION = '1';
  if (app) env.TABLEMAX_BUNDLED_RECEIPT = staged.manifestSha256;
  await childResult(
    spawn(
      'cargo',
      [
        'build',
        ...(app
          ? ['--release']
          : ['--config', 'profile.dev.package.sha2.opt-level=3']),
        '--locked',
        ...(offline ? ['--offline'] : []),
        '--manifest-path',
        manifest,
        '--target',
        target,
        '--target-dir',
        targetDir,
      ],
      { stdio: 'inherit', env },
    ),
  );
  await verifyAppleRuntime(staged.output, staged.manifestSha256);
  const exe = join(
    targetDir,
    target,
    app ? 'release' : 'debug',
    'tablemax-tauri-prototype',
  );

  return exe;
}

export async function checkMacTables(
  staged,
  task,
  exe,
  { strict = false } = {},
) {
  assert(
    process.platform === 'darwin' && process.arch === 'arm64',
    'Use an Apple Silicon Mac',
  );
  assert.equal(exe, macDebugExecutable());

  const { smoke } = await import('./mac-smoke.mjs');
  const nativeWindow = (data, gameId) =>
    launch(
      exe,
      [
        '--runtime',
        staged.output,
        '--runtime-sha256',
        staged.manifestSha256,
        '--data-dir',
        data,
        '--hidden',
        gameId ? '--verify-table' : '--exit-after-online',
      ],
      task,
      gameId ?? false,
      strict,
    );

  return smoke(staged, task, { all: true, nativeWindow, strict });
}

export async function macMain(
  argv = process.argv.slice(2),
  { dual = false } = {},
) {
  assertWorkspaceRoot();
  if (argv.includes('--help')) return console.log(usage);
  const v = parseMacArgs(argv);
  // Installer inputs are always a fresh complete source A build. A transferred
  // runtime or an old development bundle cannot become an installed edition.
  if (v.action === 'installer') v.dual = true;
  if (dual) {
    assert(
      ['dev', 'probe', 'tables', 'stage'].includes(v.action) &&
        v.mode === 'development' &&
        !v.runtime &&
        !v.snapshot,
      'Dual entry only accepts local source inputs',
    );
    v.dual = true;
  }
  if (v.action === 'doctor') {
    const report = doctor();
    console.log(JSON.stringify(report, null, 2));
    if (!report.ready) process.exitCode = 1;
    return;
  }
  const { beginMacTask, withMacTask, requestMacStop } =
    await import('./mac-task.mjs');
  const root = process.cwd();
  if (v.command === 'begin')
    return console.log(JSON.stringify(beginMacTask(root, v.task)));
  if (v.action === 'stop')
    return console.log(JSON.stringify(requestMacStop(root, v.task)));
  await withMacTask(root, v.task, async (task) => {
    if (v.command === 'preview')
      return console.log(JSON.stringify(task.preview()));
    if (v.command === 'close')
      return console.log(JSON.stringify(task.close(v.digest)));
    if (!['stage', 'smoke'].includes(v.action))
      assert(
        process.platform === 'darwin' && process.arch === 'arm64',
        'Use an Apple Silicon Mac',
      );
    const staged = await input(v, task);
    console.log(JSON.stringify(staged));
    if (v.action === 'stage') return;
    if (v.action === 'smoke') {
      const { smoke } = await import('./mac-smoke.mjs');
      return console.log(
        JSON.stringify(await smoke(staged, task, { all: v.all })),
      );
    }
    const installed = v.action === 'installer';
    const app = v.action === 'app' || installed;
    const exe = await buildMacHost(staged, { app, installed });
    if (app) {
      const { assembleApp } = await import('./mac-app.mjs');
      const bundle = await assembleApp(staged, task, exe, { installed });
      if (!installed) return console.log(JSON.stringify(bundle));
      const { buildInstaller } = await import('./mac-installer.mjs');
      return console.log(JSON.stringify(await buildInstaller(bundle, task)));
    }
    await access(exe, constants.X_OK);
    if (v.action === 'tables')
      return console.log(
        JSON.stringify(await checkMacTables(staged, task, exe)),
      );
    const probe = v.action === 'probe';
    const open = async (data) => {
      console.log(JSON.stringify({ data, task: v.task, lan: !!v.lan }));
      await launch(
        exe,
        [
          '--runtime',
          staged.output,
          '--runtime-sha256',
          staged.manifestSha256,
          '--data-dir',
          data,
          ...(probe
            ? ['--hidden', v.dual ? '--verify-invitation' : '--verify-bridge']
            : []),
          ...(v.lan ? ['--lan'] : []),
        ],
        task,
        probe,
      );
    };
    if (probe) return task.probe(open);
    const data = task.profile(v.mode, staged.manifestSha256);
    await open(data);
    task.seal(data);
  });
}
if (isDirectExecution(import.meta.url))
  macMain().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
