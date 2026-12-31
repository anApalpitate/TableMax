import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, rmdir } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { buildProject } from '../build/build.mjs';
import {
  inventory,
  lock,
  discover,
  validateInputs,
} from '../build/module-build.mjs';
import { createReadPhase } from '../build/read-phase.mjs';
import {
  buildDirectory,
  verifyFrozenSnapshot,
  verifyOutputParent,
} from '../build/dual-inputs.mjs';
import { normalizeBuiltExecutableSecurity } from '../shared/windows-executable-security.mjs';
import { hash } from '../maintenance/task-outputs.mjs';
import { createDevelopmentSession } from './session.mjs';
import {
  beginWindowsTask,
  requestWindowsStop,
  withWindowsTask,
} from './windows-session.mjs';

export function sessionEnvironment(env, profile, lan = false) {
  const out = { ...env };
  for (const key of Object.keys(out))
    if (/^(TABLEMAX_|WEBVIEW2_|NODE_OPTIONS$|NODE_PATH$)/i.test(key))
      out[key] = undefined;
  return {
    ...out,
    TABLEMAX_BOX_DIRECTORY: profile,
    TABLEMAX_DATA_DIR: profile,
    TABLEMAX_PACKAGED: '0',
    TABLEMAX_PORT: lan ? '38473' : '0',
    TABLEMAX_HOST: lan ? '0.0.0.0' : '127.0.0.1',
    TEMP: resolve(profile, '..'),
    TMP: resolve(profile, '..'),
  };
}

export async function checkAssembly(build) {
  const output = buildDirectory(false, true);
  assert.equal(build.output, output);
  assert.equal(build.sharedRuntime, undefined);
  await verifyOutputParent(output);
  const raw = await readFile(build.snapshotPath);
  const snapshot = JSON.parse(raw);
  assert.equal(snapshot.id, build.id);
  assert.equal(
    snapshot.sharedRuntime,
    undefined,
    'A shared-only snapshot cannot start a host',
  );
  await verifyFrozenSnapshot(snapshot, build.snapshotPath, raw);
  const phase = createReadPhase('development-launch');
  for (const unit of snapshot.units) await validateInputs(unit, phase);
  assert.deepEqual(
    snapshot.modules,
    (await discover()).filter((game) => !game.internal),
    'Changed development catalog',
  );
  const digest = JSON.parse(
    await readFile(resolve('build/snapshots', build.id + '-assembly.json')),
  );
  assert.equal(digest.snapshot, build.id);
  assert.equal(digest.sha256, hash(JSON.stringify(digest.files)));
  assert.deepEqual(
    await inventory(output),
    digest.files,
    'Stale Windows assembly',
  );
  const marker = JSON.parse(
    await readFile(join(output, '.tablemax-development.json')),
  );
  assert.deepEqual(marker, {
    version: 1,
    repositoryRoot: process.cwd(),
    outputDirectory: output,
  });
  assert(digest.files.some((f) => f.path === 'TableMax.exe'));
  await verifyFrozenSnapshot(snapshot, build.snapshotPath, raw);
  return digest.sha256;
}

async function probe(exe, env, stopped) {
  const { launchDesktop } = await import('../test/support/desktop-test.mjs');
  const client = await launchDesktop({ executablePath: exe, env });
  const child = client.process(),
    closed = once(child, 'close');
  const lines = createInterface({ input: child.stderr });
  let drained = 0;
  lines.on('line', (line) => {
    if (line === 'Service shutdown: drained') drained++;
  });
  try {
    if (stopped()) return false;
    const page = await client.firstWindow();
    await page.locator('.connection.online').waitFor();
    const [window] = await client.request('windows');
    assert.equal(
      (await client.request('runtime')).packaged,
      false,
      'Expected a marked Windows development directory',
    );
    assert(window.rendered && !window.visible && window.audioMuted);
    assert.equal(new URL(page.url()).hostname, '127.0.0.1');
    assert(
      await page.evaluate(
        async () =>
          !!(await window.tablemaxDisplay?.read()) &&
          !!(await window.tablemaxWindow?.read()),
      ),
    );
  } finally {
    await client.close();
    assert.deepEqual(await closed, [0, null]);
    lines.close();
    assert.equal(drained, 1, 'No unique service shutdown confirmation');
  }
  return !stopped();
}

export async function runManaged(exe, env, stopped, spawnHost = spawn) {
  const child = spawnHost(exe, ['--dual-managed'], {
    env,
    stdio: ['pipe', 'ignore', 'pipe'],
    windowsHide: true,
  });
  const closed = once(child, 'close');
  const lines = createInterface({ input: child.stderr });
  let confirmed = 0;
  lines.on('line', (line) => {
    if (line === 'Service shutdown: drained') confirmed++;
  });
  const stop = () => {
    if (child.stdin.writable) child.stdin.end();
  };
  const timer = setInterval(() => {
    if (stopped()) stop();
  }, 250);
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  try {
    assert.deepEqual(
      await closed,
      [0, null],
      'Windows development host did not exit normally',
    );
    assert.equal(confirmed, 1, 'No unique service shutdown confirmation');
  } finally {
    clearInterval(timer);
    lines.close();
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
}

export async function windowsMain(v) {
  const root = process.cwd(),
    id = v.task;
  if (v.create) beginWindowsTask(root, id);
  if (v.action === 'stop')
    return console.log(JSON.stringify(requestWindowsStop(root, id)));
  await withWindowsTask(root, id, async (session) => {
    if (v.action === 'preview')
      return console.log(JSON.stringify(session.preview()));
    if (v.action === 'close')
      return console.log(JSON.stringify(session.close(v.digest)));
    assert(['probe', 'dev'].includes(v.action));
    let cancelled = false;
    const stop = () => {
      cancelled = true;
    };
    const stopped = () => cancelled || session.stopped();
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    try {
      if (stopped()) throw Error('Cancelled before assembly');
      const build = await buildProject(['--production', '--dual']);
      if (stopped()) throw Error('Cancelled before launch');
      await lock('assemble-' + build.output, async () => {
        const digest = await checkAssembly(build);
        const exe = join(build.output, 'TableMax.exe');
        await normalizeBuiltExecutableSecurity(exe, {
          work: resolve('tmp', id),
        });
        assert.equal(await checkAssembly(build), digest);
        if (stopped()) throw Error('Cancelled before launch');
        const profile = session.start(digest, v.action);
        const env = sessionEnvironment(process.env, profile, v.lan);
        console.log(
          JSON.stringify({
            task: id,
            snapshot: build.id,
            assembly: digest,
            lan: v.lan,
          }),
        );
        // Keep browser identities out of the persistent test data and out of
        // every file digest. Only this launch owns the fresh browser tree.
        const browser = await createDevelopmentSession({
          TABLEMAX_BOX_DIRECTORY: profile,
        });
        env.TABLEMAX_DEV_BROWSER = basename(browser.directory);
        env.TEMP = env.TMP = browser.directory;
        const completed =
          v.action === 'probe'
            ? await probe(exe, env, stopped)
            : await runManaged(exe, env, stopped);
        await browser.dispose();
        await rmdir(join(profile, 'sessions'));
        session.seal();
        if (completed === false) throw Error('Probe cancelled');
        console.log(
          JSON.stringify({ task: id, result: 'passed', action: v.action }),
        );
      });
    } finally {
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
    }
  });
}
