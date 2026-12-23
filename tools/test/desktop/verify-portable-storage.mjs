import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  stat,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { launchDesktop } from '../support/desktop-test.mjs';

assertWorkspaceRoot();
const option = (key) =>
  process.argv
    .find((value) => value.startsWith('--' + key + '='))
    ?.slice(key.length + 3);
const application = resolve(option('desktop') ?? 'build/desktop');
const workParent = resolve(option('work-parent') ?? 'tmp');
const evidence = resolve(
  option('evidence') ?? 'artifacts/maintenance/portable-storage-baseline',
);
assert(
  workParent === resolve('tmp') || workParent.startsWith(resolve('tmp') + sep),
);
assert(evidence.startsWith(resolve('artifacts/maintenance') + sep));
await mkdir(workParent, { recursive: true });
const work = await mkdtemp(join(workParent, 'storage-'));
await mkdir(evidence, { recursive: true });
const marker = '.tablemax-data.json';
const configName = 'TableMax.config.json';
const hash = (value) => createHash('sha256').update(value).digest('hex');
for (const key of [
  'TABLEMAX_DATA_DIR',
  'TABLEMAX_INSTALLATION_HEALTH_PIPE',
  'TABLEMAX_INSTALLATION_HEALTH_TOKEN',
])
  delete process.env[key];
process.env.TABLEMAX_AUTO_MAINTENANCE = '0';
const env = {
  ...process.env,
  TABLEMAX_PORT: '0',
  TABLEMAX_HOST: '127.0.0.1',
  TABLEMAX_AUTO_MAINTENANCE: '0',
  TABLEMAX_TEST_MAINTENANCE: '0',
  TABLEMAX_TEST_AUDIO: '0',
  TMP: work,
  TEMP: work,
};
const report = {
  result: 'running',
  application,
  work,
  checks: [],
  allOwnedProcessesStopped: false,
};
let desktop;
const boot = (box, args = [], port = 0) =>
  launchDesktop({
    executablePath: join(application, 'TableMax.exe'),
    args: ['--foundation-test', ...args],
    env: { ...env, TABLEMAX_BOX_DIRECTORY: box, TABLEMAX_PORT: String(port) },
    timeout: 120000,
  });
const close = async () => {
  await desktop.close();
  desktop = undefined;
};
const json = (value) => JSON.stringify(value) + '\n';
async function inventory(root) {
  const result = {};
  async function visit(directory, relative = '') {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const name = relative + entry.name;
      const path = join(directory, entry.name);
      assert(!entry.isSymbolicLink());
      if (entry.isDirectory()) await visit(path, name + '/');
      else result[name] = hash(await readFile(path));
    }
  }
  await visit(root);
  return result;
}
async function configure(box, data) {
  await mkdir(box, { recursive: true });
  await writeFile(join(box, configName), json({ dataDirectory: data }));
}
async function copySave(original, target) {
  await mkdir(target, { recursive: true });
  for (const name of ['room.sqlite', 'foundation.sqlite'])
    await copyFile(join(original, name), join(target, name));
}
try {
  const box = join(work, 'current-box');
  const current = join(work, 'current-data');
  await configure(box, current);
  const configBefore = await readFile(join(box, configName), 'utf8');
  desktop = await boot(box);
  assert.equal(desktop.startup.controllerPrepared, false);
  assert.equal(
    (await desktop.request('storage.info')).active.toLowerCase(),
    current.toLowerCase(),
  );
  await (await desktop.firstWindow()).locator('.connection.online').waitFor();
  await close();
  const origin = JSON.parse(await readFile(join(current, marker), 'utf8'));
  assert.equal(origin.foundationFormat, 2);
  assert.equal(origin.roomFormat, 3);
  assert.match(origin.buildSha256, /^[a-f0-9]{64}$/);
  assert.equal(await readFile(join(box, configName), 'utf8'), configBefore);
  // A service failure can race the empty controller on a warm start. The
  // original listener and the existing data binding must both survive.
  const busy = createServer();
  busy.listen(0, '127.0.0.1');
  await once(busy, 'listening');
  try {
    await assert.rejects(async () => {
      desktop = await boot(box, [], busy.address().port);
    }, /EADDRINUSE|已被其他程序占用/);
    assert.ok(busy.listening);
  } finally {
    await new Promise((done) => busy.close(done));
  }
  assert.equal(await readFile(join(box, configName), 'utf8'), configBefore);
  assert.deepEqual(
    JSON.parse(await readFile(join(current, marker), 'utf8')),
    origin,
  );
  desktop = await boot(box);
  assert.equal(desktop.startup.controllerPrepared, true);
  const page = await desktop.firstWindow();
  await page.locator('.connection.online').waitFor();
  const [host] = await desktop.request('windows');
  assert.ok(host.managed && host.rendered && !host.visible && host.audioMuted);
  assert.equal((await desktop.request('show-host')).id, host.id);
  assert.equal((await desktop.request('windows')).length, 1);
  await page.getByRole('button', { name: /^(切换游戏|游戏库)$/ }).click();
  await page.getByRole('searchbox', { name: '搜索游戏' }).waitFor();
  await close();
  report.checks.push(
    'warm controller handles a port conflict, reopens one muted host and accepts a library click',
  );
  assert.deepEqual(
    JSON.parse(await readFile(join(current, marker), 'utf8')),
    origin,
  );
  report.checks.push(
    'same-build startup and restart use exact external data and retain the marker and config',
  );

  const rejectedCases = [
    { name: 'unmarked', expected: /缺少原构建标记/, marker: null },
    {
      name: 'cross-build',
      expected: /不受当前构建支持/,
      marker: { ...origin, buildSha256: 'f'.repeat(64) },
    },
    {
      name: 'future-format',
      expected: /较新格式/,
      marker: { ...origin, roomFormat: origin.roomFormat + 1 },
    },
    { name: 'damaged', expected: /损坏|不兼容/, marker: origin, damaged: true },
  ];
  for (const item of rejectedCases) {
    const old = join(work, item.name + '-data');
    const oldBox = join(work, item.name + '-box');
    await copySave(current, old);
    if (item.marker) await writeFile(join(old, marker), json(item.marker));
    if (item.damaged)
      await writeFile(join(old, 'foundation.sqlite'), 'damaged original data');
    await mkdir(join(old, 'logs'));
    await writeFile(join(old, 'logs', 'desktop.log'), 'original log bytes');
    await writeFile(
      join(old, 'display-settings.json'),
      '{"version":2,"value":"retain"}',
    );
    await configure(oldBox, old);
    const originalFiles = await inventory(old);
    const originalConfiguration = await inventory(oldBox);
    await assert.rejects(boot(oldBox), item.expected);
    assert.deepEqual(await inventory(old), originalFiles);
    assert.deepEqual(await inventory(oldBox), originalConfiguration);
    report.checks.push(
      item.name +
        ': startup rejected before any original data or pointer changes',
    );

    if (item.name === 'unmarked') {
      desktop = await boot(box);
      await assert.rejects(
        desktop.request('storage.set', { directory: old }),
        /缺少原构建标记/,
      );
      assert.equal(await readFile(join(box, configName), 'utf8'), configBefore);
      await close();
      desktop = await boot(oldBox, ['--tablemax-test-start-independent']);
      assert.equal(desktop.startup.controllerPrepared, false);
      const selected = await desktop.request('storage.info');
      assert.notEqual(selected.active.toLowerCase(), old.toLowerCase());
      assert.equal(dirname(selected.active).toLowerCase(), work.toLowerCase());
      assert.match(selected.configPath, /TableMax\.data-[a-f0-9]{64}\.json$/);
      await (
        await desktop.firstWindow()
      )
        .locator('.connection.online')
        .waitFor();
      await close();
      await stat(join(selected.active, 'desktop', 'webview2'));
      assert.deepEqual(
        JSON.parse(await readFile(join(selected.active, marker), 'utf8')),
        origin,
      );
      assert.deepEqual(await inventory(old), originalFiles);
      assert.equal(
        hash(await readFile(join(oldBox, configName))),
        originalConfiguration[configName],
      );
      desktop = await boot(oldBox);
      assert.equal(
        (await desktop.request('storage.info')).active.toLowerCase(),
        selected.active.toLowerCase(),
      );
      await close();
      assert.deepEqual(await inventory(old), originalFiles);
      report.checks.push(
        'setting change rejects unsupported data; explicit independent startup and restart preserve original external data and config',
      );
    }
  }
  const ambiguousBox = join(work, 'ambiguous-box');
  const firstPath = join(work, 'first-ambiguous-data');
  const secondPath = join(work, 'second-ambiguous-data');
  await copySave(current, firstPath);
  await copySave(current, secondPath);
  await mkdir(ambiguousBox);
  const ambiguousConfig =
    '{"dataDirectory":' +
    JSON.stringify(firstPath) +
    ',"dataDirectory":' +
    JSON.stringify(secondPath) +
    '}\n';
  await writeFile(join(ambiguousBox, configName), ambiguousConfig);
  const firstBefore = await inventory(firstPath);
  const secondBefore = await inventory(secondPath);
  await assert.rejects(boot(ambiguousBox), /无法唯一确认/);
  assert.equal(
    await readFile(join(ambiguousBox, configName), 'utf8'),
    ambiguousConfig,
  );
  assert.deepEqual(await inventory(firstPath), firstBefore);
  assert.deepEqual(await inventory(secondPath), secondBefore);
  desktop = await boot(ambiguousBox, ['--tablemax-test-start-independent']);
  const separate = await desktop.request('storage.info');
  assert(![firstPath, secondPath].includes(separate.active));
  await close();
  assert.equal(
    await readFile(join(ambiguousBox, configName), 'utf8'),
    ambiguousConfig,
  );
  assert.deepEqual(await inventory(firstPath), firstBefore);
  assert.deepEqual(await inventory(secondPath), secondBefore);
  report.checks.push(
    'ambiguous storage pointer is rejected; explicit independent startup leaves both possible originals and raw pointer unchanged',
  );
  report.origin = origin;
  report.result = 'passed';
} catch (error) {
  report.result = 'failed';
  report.failure = error.stack;
  throw error;
} finally {
  if (desktop) await close();
  report.allOwnedProcessesStopped = true;
  await writeFile(
    join(evidence, 'results.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
}
console.log(JSON.stringify(report));
