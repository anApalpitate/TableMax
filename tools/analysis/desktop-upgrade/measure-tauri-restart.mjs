import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { cpus, release } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { localFile } from '../../test/runner/evidence.mjs';
import { launchDesktop } from '../../test/support/desktop-test.mjs';
import { activeTask, recordRuntime } from '../../maintenance/task-outputs.mjs';
import { leaseRestartAssembly } from './restart-assembly.mjs';
import { isShutdownDiagnostic } from './shutdown-diagnostic.mjs';
import {
  measurementMembers,
  winFormsMembers,
} from './prepare-windows-manifest.mjs';

assertWorkspaceRoot();
const root = process.cwd();
const { values: options } = parseArgs({
  options: Object.fromEntries(
    [
      'task',
      'series',
      'host',
      'runtime',
      'manifest',
      'prototype',
      'node-sha256',
      'service-port',
      'pairs',
      'assembly',
      'scheduling',
      'observe',
      'children',
    ].map((name) => [name, { type: 'string' }]),
  ),
});
const { task, series, host } = options;
const assembly = options.assembly ?? 'isolated';
assert.ok(['isolated', 'task'].includes(assembly));
assert.match(task, /^[a-zA-Z0-9_-]+$/);
if (assembly === 'task') {
  assert.equal(
    process.env.TABLEMAX_TASK_ID,
    task,
    'Share only inside this measurement task',
  );
  assert.ok(
    activeTask(root, task),
    'An active task is required for assembly reuse',
  );
}
assert.match(series, /^[a-zA-Z0-9_-]+$/);
assert.ok(['tauri', 'winforms'].includes(host));
const pairs = Number(options.pairs ?? 16);
assert.ok(Number.isInteger(pairs) && pairs > 0 && pairs <= 64);
for (const key of [
  'TABLEMAX_TAURI_TEST_CDP_PORT',
  'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS',
  'WEBVIEW2_USER_DATA_FOLDER',
  'UV_THREADPOOL_SIZE',
]) {
  assert.ok(!process.env[key], 'Unset ' + key + ' for isolated measurement');
}

const work = localFile(root, 'tmp/' + task + '/desktop/' + series);
const evidence = localFile(root, 'artifacts/maintenance/' + task + '/desktop');
const source = localFile(root, options.runtime);
const manifestFile = localFile(root, options.manifest);
const csharp = fileURLToPath(new URL('./BrowserLifetime.cs', import.meta.url));
const helper = join(work, 'BrowserLifetime.exe');
const tauri = host === 'tauri';
// A separate control for machines whose ephemeral range overlaps browser-
// restricted ports. Never retry a failed sample or change the default cohort.
assert.ok(
  options['service-port'] === undefined ||
    (!tauri && options['service-port'] === 'default'),
);
const requestedPort =
  options['service-port'] === 'default'
    ? JSON.parse(
        await readFile(
          localFile(root, 'packages/protocol/src/default-service-port.json'),
          'utf8',
        ),
      )
    : 0;
const observe = options.observe ?? 'online';
const children = options.children ?? 'off';
assert.ok(['off', 'snapshot'].includes(children));
assert.ok(
  observe === 'online' || (tauri && observe === 'window'),
  'Only Tauri reports the window and service before going online',
);
const scheduling = options.scheduling ?? 'default';
assert.ok(
  scheduling === 'default' || (tauri && scheduling === 'winforms-test'),
  'Use default or the hidden Tauri comparison with winforms-test scheduling',
);
const scheduleFlags = [
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
];
const hostFile = tauri
  ? localFile(root, options.prototype)
  : join(source, 'TableMax.exe');
assert.equal(
  basename(hostFile),
  tauri ? 'tablemax-tauri-prototype.exe' : 'TableMax.exe',
);
const hash = async (file) =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const repoPath = (file) => relative(root, file).replaceAll('\\', '/');
const record = async (file) => ({
  path: repoPath(file),
  sha256: await hash(file),
});
const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
const expectedWindowsMembers = new Map();
if (manifest.target === 'windows-x64') {
  const payload = JSON.parse(
    await readFile(localFile(source, '.tablemax-release.json'), 'utf8'),
  );
  assert.equal(payload.edition, 'full');
  assert.equal(payload.snapshot, manifest.snapshot);
  assert.equal(payload.buildVersion, manifest.sourceRelease.buildVersion);
  assert.deepEqual(measurementMembers(payload.files), {
    windowsOnly: manifest.windowsOnly,
    metadata: manifest.metadata,
    files: manifest.files,
  });
  for (const file of payload.files)
    expectedWindowsMembers.set(file.path, file.sha256);
}
const shared = manifest.files.filter(
  ({ path }) => !['node', 'node.exe'].includes(path),
);
for (const name of [
  'server.cjs',
  'server.cjs.br',
  'web/index.html',
  'preinstalled-games/bootstrap.json',
]) {
  assert.ok(
    shared.some((file) => file.path === name),
    'Missing ' + name,
  );
}
// Reuse the exact signed archives and shared web/service assembly across hosts.
// The cross-platform member list omits Windows Node, bound separately here.
const node = await record(localFile(source, 'node.exe'));
assert.equal(node.sha256, options['node-sha256']);
const mapping = localFile(source, 'preinstalled-games/bootstrap.json');
assert.deepEqual(
  JSON.parse(await readFile(mapping, 'utf8')).releaseIds,
  manifest.releaseIds,
);
await mkdir(resolve(work, '..'), { recursive: true });
await mkdir(work);
await mkdir(evidence, { recursive: true });
const names = [
  ...shared.map((item) => item.path),
  'node.exe',
  'package.json',
  ...(tauri ? [] : winFormsMembers),
];
const expected = new Map(shared.map((item) => [item.path, item.sha256]));
expected.set('node.exe', node.sha256);
const members = [];
for (const path of names) {
  const original = await readFile(localFile(source, path));
  const sha256 = createHash('sha256').update(original).digest('hex');
  if (expectedWindowsMembers.size)
    assert.equal(sha256, expectedWindowsMembers.get(path), path);
  if (expected.has(path)) assert.equal(sha256, expected.get(path), path);
  members.push({ path, sha256, bytes: original.length });
}
const lease =
  assembly === 'task'
    ? await leaseRestartAssembly({
        directory: localFile(root, 'tmp/' + task + '/desktop/.assemblies'),
        host,
        source,
        members,
      })
    : null;
const runtime = lease?.runtime ?? join(work, 'runtime');
if (!lease) {
  await mkdir(runtime);
  for (const { path, sha256 } of members) {
    const original = localFile(source, path);
    const copied = localFile(runtime, path);
    await mkdir(resolve(copied, '..'), { recursive: true });
    await copyFile(original, copied);
    assert.equal(await hash(copied), sha256, path);
    assert.equal(await hash(original), sha256, path);
  }
}
const csc = join(
  process.env.SystemRoot,
  'Microsoft.NET/Framework64/v4.0.30319/csc.exe',
);
const env = {
  ...process.env,
  TMP: work,
  TEMP: work,
  TABLEMAX_AUTO_MAINTENANCE: '0',
};
execFileSync(
  csc,
  ['/nologo', '/reference:System.Management.dll', '/out:' + helper, csharp],
  { env, windowsHide: true },
);
const report = {
  observe,
  children,
  scheduling,
  schedulingFlags: scheduleFlags,
  source: execFileSync('git', ['rev-parse', 'HEAD'], {
    encoding: 'utf8',
    windowsHide: true,
  }).trim(),
  invocation: process.argv
    .slice(1)
    .map((arg) => (arg === process.argv[1] ? repoPath(arg) : arg)),
  runner: await record(fileURLToPath(import.meta.url)),
  probe: await record(csharp),
  probeExe: await record(helper),
  host: await record(hostFile),
  node,
  metadata: await record(join(source, 'package.json')),
  service: await record(join(source, 'server.cjs.br')),
  mapping: await record(mapping),
  sharedManifest: await record(manifestFile),
  sharedFileCount: shared.length,
  assembly: lease?.stats ?? { reused: false, members: members.length },
  gameBuild: manifest.sourceRelease.buildVersion,
  compilerSha256: await hash(csc),
  cpu: cpus()[0].model,
  windows: release(),
  nodeRunner: process.version,
  shell: host,
  startedUtc: new Date().toISOString(),
  pairs,
  method:
    'Alternate 100/5000ms minimum dwell after online, exit + 500ms gap, same-profile restart. Hidden, muted, loopback. Online marker only (Tauri title / WinForms CDP); exit deltas from retained process handle timestamps.',
  trials: [],
  result: 'incomplete',
};
const now = () => Math.round(performance.now());
async function until(predicate, reason) {
  const end = now() + 35000;
  while (!predicate()) {
    assert.ok(now() < end, reason);
    await delay(5);
  }
}

async function run(profile, dwell, previous) {
  const sample = {
    start: now(),
    previousExitMessagePending:
      previous?.sample.browserExitRelativeToHostMs == null && !!previous,
  };
  let child, native, page, observer, observed;
  const launchedAt = sample.start;
  try {
    if (tauri) {
      child = spawn(
        hostFile,
        ['--runtime', runtime, '--data-dir', profile, '--hidden'],
        {
          env:
            scheduling === 'winforms-test'
              ? {
                  ...env,
                  WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
                    scheduleFlags.join(' '),
                }
              : env,
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      );
      createInterface({ input: child.stderr }).on('line', (line) => {
        if (isShutdownDiagnostic(line)) {
          sample.diagnostic = line;
        }
      });
      createInterface({ input: child.stdout }).on('line', (line) => {
        const ready = /^service-ready-ms=(\d+) port=(\d+)$/.exec(line);
        const elapsed = /^([a-z0-9-]+)-ms=(\d+)$/.exec(line);
        if (ready) {
          sample.serviceMs = Number(ready[1]);
          sample.port = Number(ready[2]);
        }
        if (elapsed) sample[elapsed[1] + 'Ms'] = Number(elapsed[2]);
        if (line === 'controller-muted=true') sample.controllerMutedAt = now();
        if (/^controller-visible=(true|false)$/.test(line))
          sample.controllerVisible = line.endsWith('=true');
        if (line === 'service-stopped=drained') sample.drainedAt = now();
        if (line.startsWith('management-online-ms=')) sample.onlineAt = now();
      });
      // A fresh WMI observer can take longer to start than the requested
      // short dwell. An early probe still waits for the confirmed muted
      // controller and the owned loopback port before inspecting the window.
      const observationReady = () =>
        observe === 'window'
          ? sample.controllerMutedAt &&
            sample.port &&
            sample['window-createdMs'] !== undefined
          : sample.onlineAt;
      await until(
        () => observationReady() || child.exitCode !== null,
        'Tauri observation setup timeout',
      );
      assert.ok(observationReady(), 'Tauri exited before observation');
    } else {
      sample.requestedPort = requestedPort;
      native = await launchDesktop({
        executablePath: join(runtime, 'TableMax.exe'),
        env: {
          ...env,
          TABLEMAX_HOST: '127.0.0.1',
          TABLEMAX_PORT: String(requestedPort),
          TABLEMAX_BOX_DIRECTORY: profile,
          TABLEMAX_DATA_DIR: profile,
        },
      });
      child = native.process();
      page = await native.firstWindow();
      await page.locator('.connection.online').waitFor();
      sample.onlineAt = now();
      sample.port = Number(new URL(page.url()).port);
      if (requestedPort) assert.equal(sample.port, requestedPort);
      const [state] = await native.request('windows');
      assert.equal(state.visible, false);
      assert.equal(state.rendered, true);
      assert.equal(state.audioMuted, true);
    }
    sample.hostPid = child.pid;
    const hostExit = once(child, 'exit').then(([code]) => {
      sample.exitCode = code;
      sample.exitAt = now();
    });
    observer = spawn(
      helper,
      [
        String(child.pid),
        String(sample.port),
        children === 'snapshot' ? '--measure-tree' : '--measure',
      ],
      {
        env,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    );
    observer.stderr.resume();
    observed = once(observer, 'close');
    createInterface({ input: observer.stdout }).on('line', (line) => {
      const descendant = /^child ([a-z]+) (pending|-?\d+)$/.exec(line);
      if (descendant) {
        (sample.browserChildren ??= []).push({
          role: descendant[1],
          exitRelativeToHostMs:
            descendant[2] === 'pending' ? null : Number(descendant[2]) / 10000,
        });
      }
      const flags = /^scheduling ([0-7])$/.exec(line);
      if (flags) sample.schedulingMask = Number(flags[1]);
      const lifetime = /^lifetime (\d+) (\d+) (\d+)$/.exec(line);
      if (lifetime) {
        const [, hostStarted, hostExited, browserExited] = lifetime;
        sample.ticks = { hostStarted, hostExited, browserExited };
      }
      const ready = /^ready (\d+) (\d+) ([\d.]+)$/.exec(line);
      if (ready) {
        sample.browserPid = Number(ready[1]);
        sample.observerReadyAt = now();
        sample.dpi = Number(ready[2]);
        sample.webView2 = ready[3];
      }
      const offset = /^exitTicks (-?\d+)$/.exec(line);
      if (offset)
        sample.browserExitRelativeToHostMs = Number(offset[1]) / 10000;
    });
    await until(
      () => sample.browserPid || observer.exitCode !== null,
      'Could not observe browser',
    );
    assert.ok(
      sample.browserPid,
      'Browser probe failed, code ' + observer.exitCode,
    );
    if (tauri) {
      await until(
        () => sample.onlineAt || child.exitCode !== null,
        'Tauri readiness timeout',
      );
      assert.ok(sample.onlineAt, 'Tauri exited before readiness');
      if (sample.controllerMutedAt !== undefined)
        assert.ok(sample.controllerMutedAt <= sample.onlineAt);
    }
    sample.onlineMs = sample.onlineAt - launchedAt;
    sample.observerReadyRelativeToOnlineMs =
      sample.observerReadyAt - sample.onlineAt;
    await delay(Math.max(0, sample.onlineAt + dwell - now()));
    sample.closeAt = now();
    if (tauri) observer.stdin.end('close\n');
    else await page.close();
    await until(() => sample.exitAt, 'Host exit timeout');
    await hostExit;
    assert.equal(sample.exitCode, 0);
    if (tauri) assert.ok(sample.drainedAt, 'Missing Tauri drain marker');
    else {
      await native.close();
      const log = await readFile(join(profile, 'logs/desktop.log'), 'utf8');
      assert.equal(
        log.split('Service shutdown: drained').length - 1,
        previous ? 2 : 1,
      );
    }
    sample.drained = true;
    await assert.rejects(
      fetch('http://127.0.0.1:' + sample.port + '/api/foundation/health', {
        signal: AbortSignal.timeout(800),
      }),
      (error) => error.cause?.code === 'ECONNREFUSED',
    );
    sample.portReleased = true;
    sample.closeMs = sample.exitAt - sample.closeAt;
    sample.dwellMs = sample.closeAt - sample.onlineAt;
    return { sample, observed };
  } catch (error) {
    if (child && child.exitCode === null) child.kill();
    if (observed && sample.exitAt && sample.closeAt) await observed;
    if (observer && observer.exitCode === null) observer.kill();
    report.failedSample = sample;
    throw error;
  }
}

try {
  for (let i = 0; i < pairs; i++) {
    const profile = join(work, 'profile-' + i);
    await mkdir(profile);
    const minimumDwellMs = i % 2 ? 5000 : 100;
    const first = await run(profile, minimumDwellMs);
    await delay(Math.max(0, first.sample.exitAt + 500 - now()));
    const restart = await run(profile, 100, first);
    for (const result of [first, restart]) {
      assert.deepEqual(await result.observed, [0, null]);
      if (children === 'snapshot')
        assert.ok(
          result.sample.browserChildren?.length,
          'Empty child snapshot',
        );
      assert.ok(Number.isFinite(result.sample.browserExitRelativeToHostMs));
      assert.equal(
        result.sample.schedulingMask,
        tauri && scheduling === 'default' ? 0 : 7,
        'Unexpected WebView2 scheduling flags',
      );
      const ticks = result.sample.ticks;
      assert.ok(BigInt(ticks.hostExited) > BigInt(ticks.hostStarted));
      assert.equal(
        Number(BigInt(ticks.browserExited) - BigInt(ticks.hostExited)) / 10000,
        result.sample.browserExitRelativeToHostMs,
      );
    }
    // The observer's stdout may arrive late under load. Compare timestamps
    // from retained process handles instead of polling for a PID or log line.
    const overlap =
      BigInt(first.sample.ticks.browserExited) -
      BigInt(restart.sample.ticks.hostStarted);
    restart.sample.previousBrowserLive = overlap > 0n;
    restart.sample.previousBrowserOverlapMs = Number(overlap) / 10000;
    const gapMs = restart.sample.start - first.sample.exitAt;
    const closeToOnlineMs = restart.sample.onlineAt - first.sample.closeAt;
    report.trials.push({
      index: i,
      minimumDwellMs,
      first: first.sample,
      restart: restart.sample,
      gapMs,
      closeToOnlineMs,
    });
    console.log({
      pair: i,
      closeToOnlineMs,
      oldBrowser: restart.sample.previousBrowserLive,
    });
  }
  for (const minimumDwellMs of [100, 5000]) {
    const group = report.trials.filter(
      (x) => x.minimumDwellMs === minimumDwellMs,
    );
    if (!group.length) continue;
    const p95 = (get) =>
      group.map(get).sort((a, b) => a - b)[Math.ceil(group.length * 0.95) - 1];
    (report.cohorts ??= []).push({
      minimumDwellMs,
      count: group.length,
      oldBrowserAtRestart: group.filter((t) => t.restart.previousBrowserLive)
        .length,
      initialP95Ms: p95((t) => t.first.onlineMs),
      restartP95Ms: p95((t) => t.restart.onlineMs),
      closeToOnlineP95Ms: p95((t) => t.closeToOnlineMs),
      closeP95Ms: p95((t) => t.first.closeMs),
    });
  }
  if (lease) {
    if (!lease.stats.reused)
      recordRuntime(
        root,
        task,
        'desktop/.assemblies/' + basename(lease.runtime),
        members,
      );
    await lease.finish();
  }
  report.result = 'passed';
} finally {
  report.finishedUtc = new Date().toISOString();
  const content = JSON.stringify(report, null, 2) + '\n';
  await writeFile(join(evidence, series + '.json'), content, { flag: 'wx' });
  if (process.env.TABLEMAX_TEST_OUTPUT_DIR)
    await writeFile(
      join(process.env.TABLEMAX_TEST_OUTPUT_DIR, 'results.json'),
      content,
    );
}
