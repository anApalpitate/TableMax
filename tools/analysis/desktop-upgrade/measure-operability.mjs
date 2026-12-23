import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { inventory } from '../../build/module-build.mjs';
import { digest, localFile } from '../../test/runner/evidence.mjs';
import { launchDesktop } from '../../test/support/desktop-test.mjs';

assertWorkspaceRoot();
const {
  values: { task, series, source, pairs: count },
} = parseArgs({
  options: {
    task: { type: 'string' },
    series: { type: 'string' },
    source: { type: 'string' },
    pairs: { type: 'string' },
  },
});
for (const value of [task, series]) assert.match(value, /^[a-z0-9-]{1,80}$/);
assert.match(source, /^source-runtime-[a-zA-Z0-9]{6}$/);
const pairs = Number(count);
assert(Number.isInteger(pairs) && pairs >= 1 && pairs <= 32);
const work = localFile(process.cwd(), 'tmp/' + task + '/desktop/' + series);
const out = localFile(
  process.cwd(),
  'artifacts/maintenance/' + task + '/desktop/' + series,
);
const home = localFile(process.cwd(), 'tmp/' + task + '/' + source);
const app = join(home, 'app'),
  executablePath = join(app, 'TableMax.exe');
const manifest = await readFile(join(home, 'source-runtime.json'));
const record = JSON.parse(manifest);
assert.equal(record.kind, 'isolated-source-test');
assert.equal(resolve(record.app), app);
assert(record.verification.passed);
assert.deepEqual(await inventory(app), record.files);
for (const key of [
  'TABLEMAX_TAURI_TEST_CDP_PORT',
  'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS',
  'WEBVIEW2_USER_DATA_FOLDER',
  'TABLEMAX_PROTOTYPE_URL',
  'TABLEMAX_WEB_DEV_URL',
])
  assert(!process.env[key], key);
await mkdir(join(work, '..'), { recursive: true });
await mkdir(join(out, '..'), { recursive: true });
await mkdir(work);
await mkdir(out);
const report = {
  method:
    'WinForms, hidden silent WebView2, signed isolated source runtime, loopback. Timer includes CDP. Same profile restart 500 ms after verified shutdown. Nearest rank.',
  started: new Date().toISOString(),
  source,
  pairs,
  script: digest(await readFile(new URL(import.meta.url))),
  manifest: digest(manifest),
  binary: digest(await readFile(executablePath)),
  trials: [],
  result: 'incomplete',
};
const ms = (since) => Math.round((performance.now() - since) * 10) / 10;
async function run(profile, row) {
  const env = {
    ...process.env,
    TEMP: work,
    TMP: work,
    TABLEMAX_AUTO_MAINTENANCE: '0',
    TABLEMAX_PORT: '0',
    TABLEMAX_HOST: '127.0.0.1',
    TABLEMAX_BOX_DIRECTORY: profile,
    TABLEMAX_DATA_DIR: profile,
  };
  const start = performance.now();
  const host = await launchDesktop({ executablePath, env });
  const child = host.process(),
    exit = once(child, 'exit');
  try {
    const page = await host.firstWindow();
    row.ready = Math.round(host.timings.startupMs);
    row.cdp = Math.round(host.timings.cdpMs);
    await page.locator('.connection.online').waitFor({ timeout: 15000 });
    row.online = ms(start);
    const url = new URL(page.url());
    assert.equal(url.hostname, '127.0.0.1');
    assert.equal(url.pathname, '/host');
    const button = page.getByRole('button', { name: /^(切换游戏|游戏库)$/ });
    await button.waitFor({ timeout: 4000 });
    assert(await button.isEnabled());
    row.enabled = ms(start);
    await button.click({ timeout: 4000 });
    const search = page.locator('.game-library input[type=search]');
    await search.waitFor({ timeout: 4000 });
    assert(await search.isEnabled());
    row.open = ms(start);
    await search.fill('UNO', { timeout: 4000 });
    await page
      .locator('.game-library__item')
      .filter({ hasText: 'UNO' })
      .first()
      .waitFor({ timeout: 4000 });
    assert.equal(await page.locator('.game-library__item').count(), 1);
    row.search = ms(start);
    const [state] = await host.request('windows');
    assert(!state.visible && state.rendered && state.audioMuted);
    const info = await host.request('runtime');
    assert.equal(info.servicePid, host.startup.servicePid);
    report.webview = info.versions.webview2;
    row.controllerPrepared = host.startup.controllerPrepared;
    row.stages = host.startup.startupTimes;
    row.navigation = await page.evaluate(() => {
      const [nav] = performance.getEntriesByType('navigation');
      const files = performance.getEntriesByType('resource');
      return {
        documentMs: nav.duration,
        domMs: nav.domContentLoadedEventEnd,
        resources: files.length,
        bytes: files.reduce((sum, x) => sum + x.encodedBodySize, 0),
      };
    });
    const closing = performance.now();
    await page.close();
    await host.close();
    assert.deepEqual(await exit, [0, null]);
    row.close = ms(closing);
    await assert.rejects(
      fetch(url.origin + '/api/foundation/health', {
        signal: AbortSignal.timeout(1000),
      }),
      (e) => e.cause?.code === 'ECONNREFUSED',
    );
    row.portReleased = true;
  } finally {
    await host.close().catch(() => {});
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }
}
try {
  for (let i = 0; i < pairs; i++) {
    const profile = join(work, 'profile-' + i);
    await mkdir(profile);
    const trial = { first: {}, restart: {} };
    report.trials.push(trial);
    await run(profile, trial.first);
    const closed = performance.now();
    await delay(500);
    await run(profile, trial.restart);
    trial.restartCycleMs = ms(closed);
    console.log(
      JSON.stringify({
        pair: i + 1,
        first: trial.first.open,
        restart: trial.restart.open,
      }),
    );
  }
  report.summary = {};
  for (const side of ['first', 'restart']) {
    const summary = (report.summary[side] = {});
    for (const key of [
      'ready',
      'cdp',
      'online',
      'enabled',
      'open',
      'search',
      'close',
    ]) {
      const times = report.trials
        .map((t) => t[side][key])
        .sort((a, b) => a - b);
      summary[key] = {
        p50: times[Math.ceil(pairs * 0.5) - 1],
        p95: times[Math.ceil(pairs * 0.95) - 1],
        max: times.at(-1),
      };
    }
  }
  assert.deepEqual(await inventory(app), record.files);
  report.result = 'passed';
} finally {
  report.ended = new Date().toISOString();
  await writeFile(
    join(out, 'result.json'),
    JSON.stringify(report, null, 2) + '\n',
    { flag: 'wx' },
  );
}
