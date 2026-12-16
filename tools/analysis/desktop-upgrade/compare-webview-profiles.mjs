import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { launchDesktop } from '../../test/support/desktop-test.mjs';
import { frozenRuntime, sha } from './frozen-runtime.mjs';

const { values: options } = parseArgs({
  options: Object.fromEntries(
    ['task', 'series', 'baseline', 'runtime', 'pairs'].map((k) => [
      k,
      { type: 'string' },
    ]),
  ),
});
const { work, env, record, source, save } = await frozenRuntime(options);
const pairs = Number(options.pairs ?? 6);
assert.ok(Number.isInteger(pairs) && pairs >= 1 && pairs <= 16);
const runtime = join(work, 'runtime');
await cp(source, runtime, {
  recursive: true,
  errorOnExist: true,
  force: false,
});
const helper = join(work, 'BrowserLifetime.exe');
assert.equal(
  record.probe.path,
  'tools/analysis/desktop-upgrade/BrowserLifetime.cs',
);
assert.equal(sha(await readFile(record.probe.path)), record.probe.sha256);
execFileSync(
  join(process.env.SystemRoot, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),
  [
    '/nologo',
    '/reference:System.Management.dll',
    '/out:' + helper,
    resolve(record.probe.path),
  ],
  { env, windowsHide: true },
);

// Build both cohorts from a single test-only host. The tracked project,
// staging inputs and production build directories are never edited.
const original = await readFile('apps/desktop/native/NativeWindow.cs', 'utf8');
const line = 'options.ProfileName = profile;';
assert.equal(original.split(line).length, 2);
const changed = original.replace(
  line,
  `if (!context.Testing) throw new InvalidOperationException("Profile experiment requires testing");
            var choice = System.Environment.GetEnvironmentVariable("TABLEMAX_PROFILE_EXPERIMENT");
            if (choice == "named") options.ProfileName = profile;
            else if (choice != "default") throw new InvalidOperationException("Unknown experiment");`,
);
await writeFile(join(work, 'NativeWindow.cs'), changed);
const props = join(work, 'Profile.targets');
await writeFile(
  props,
  '<Project><Target Name="SelectProfileFixture" BeforeTargets="CoreCompile"><ItemGroup><Compile Remove="NativeWindow.cs"/><Compile Include="$(MSBuildThisFileDirectory)NativeWindow.cs"/></ItemGroup></Target></Project>',
);
const out = join(work, 'build');
execFileSync(
  'dotnet',
  [
    'build',
    'apps/desktop/native/TableMax.csproj',
    '--configuration',
    'Release',
    '--source',
    resolve('.cache/nuget-downloads'),
    '-p:RestoreLockedMode=true',
    '-p:IncludeSourceRevisionInInformationalVersion=false',
    '-p:CustomAfterMicrosoftCommonTargets=' + props,
    '-p:OutputPath=' + out + '/',
    '-p:BaseIntermediateOutputPath=' + join(work, 'obj') + '/',
  ],
  {
    env: {
      ...env,
      DOTNET_CLI_HOME: work,
      NUGET_PACKAGES: resolve('.cache/nuget'),
      DOTNET_NOLOGO: '1',
      DOTNET_CLI_TELEMETRY_OPTOUT: '1',
    },
    windowsHide: true,
    timeout: 60000,
    stdio: 'inherit',
  },
);
const exe = join(runtime, 'TableMax.exe');
await copyFile(join(out, 'TableMax.exe'), exe);
const report = {
  sourceSha256: sha(original),
  testSourceSha256: sha(changed),
  hostSha256: sha(await readFile(exe)),
  node: record.node,
  service: record.service,
  shared: record.sharedManifest,
  method:
    'Balanced short-dwell WinForms test profiles. Same test-only binary, same signed development runtime, same profile on the second launch. CDP DOM online only.',
  pairs,
  rows: [],
  result: 'incomplete',
};
const now = () => Math.round(performance.now());
async function run(profile) {
  const start = now();
  const app = await launchDesktop({
    executablePath: exe,
    env: {
      ...env,
      TABLEMAX_BOX_DIRECTORY: profile.path,
      TABLEMAX_DATA_DIR: profile.path,
      TABLEMAX_PROFILE_EXPERIMENT: profile.type,
    },
  });
  let observer;
  try {
    const page = await app.firstWindow();
    await page.locator('.connection.online').waitFor();
    const online = now(),
      child = app.process(),
      port = new URL(page.url()).port;
    const [state] = await app.request('windows');
    assert.ok(!state.visible && state.rendered && state.audioMuted);
    const dir = profile.type === 'named' ? 'WV2Profile_desktop' : 'Default';
    const profileRoot = join(profile.path, 'desktop/webview2/EBWebView');
    observer = spawn(helper, [String(child.pid), port], {
      windowsHide: true,
      env,
    });
    const done = once(observer, 'close');
    const lines = createInterface({ input: observer.stdout })[
      Symbol.asyncIterator
    ]();
    const first = (await lines.next()).value;
    assert.match(first, /^ready /);
    await delay(Math.max(0, 100 - (now() - online)));
    const exit = once(child, 'exit').then(([code]) => {
      assert.equal(code, 0);
      return now();
    });
    const closeAt = now();
    await page.close();
    const exitAt = await exit;
    await app.close();
    const offset = (await lines.next()).value;
    assert.match(offset, /^exitTicks -?\d+$/);
    assert.deepEqual(await done, [0, null]);
    const prefs = JSON.parse(
      await readFile(join(profileRoot, dir, 'Preferences'), 'utf8'),
    );
    assert.equal(prefs.profile.exit_type, 'Normal');
    await assert.rejects(
      fetch('http://127.0.0.1:' + port + '/api/foundation/health', {
        signal: AbortSignal.timeout(800),
      }),
      (e) => e.cause?.code === 'ECONNREFUSED',
    );
    return {
      start,
      online,
      closeAt,
      exitAt,
      onlineMs: online - start,
      closeMs: exitAt - closeAt,
      browserExitRelativeToHostMs: Number(offset.split(' ')[1]) / 10000,
      webview: first.split(' ')[3],
      profile: dir,
      extensionEntries: Object.keys(prefs.extensions?.settings ?? {}).length,
    };
  } finally {
    if (observer && observer.exitCode === null) observer.kill();
    await app.close().catch(() => {});
  }
}
try {
  for (let i = 0; i < pairs; i++) {
    for (const type of i % 2 ? ['named', 'default'] : ['default', 'named']) {
      const profile = { type, path: join(work, type + '-' + i) };
      await mkdir(profile.path);
      const initial = await run(profile);
      await delay(Math.max(0, initial.exitAt + 500 - now()));
      const repeat = await run(profile);
      const log = await readFile(
        join(profile.path, 'logs/desktop.log'),
        'utf8',
      );
      assert.equal(log.split('Service shutdown: drained').length - 1, 2);
      report.rows.push({
        type,
        i,
        initial,
        repeat,
        gapMs: repeat.start - initial.exitAt,
        closeToOnlineMs: repeat.online - initial.closeAt,
      });
      console.log(
        type,
        i,
        initial.browserExitRelativeToHostMs,
        repeat.onlineMs,
      );
    }
  }
  report.result = 'passed';
} finally {
  await save(report);
}
