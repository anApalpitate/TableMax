// Both local editions bind the full runtime to their own executable and data root.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { verifyAppleRuntime } from '../build/stage-apple-silicon-runtime.mjs';

export async function assembleApp(
  staged,
  task,
  binary,
  { installed = false } = {},
) {
  const digest = staged.manifestSha256;
  const proof = await verifyAppleRuntime(staged.output, digest);
  assert.equal(proof.mode, 'development');
  assert.match(proof.buildVersion, /^\d+\.\d+\.\d+\.\d+$/);
  const parent = resolve('build/apple-silicon');
  await mkdir(parent, { recursive: true });
  const output = await mkdtemp(join(parent, 'local-'));
  const name = installed ? 'TableMax' : 'TableMax Dev';
  const app = join(output, name + '.app');
  const contents = join(app, 'Contents');
  const mac = join(contents, 'MacOS');
  const resources = join(contents, 'Resources');
  const runtime = join(resources, 'runtime');
  const run = (tool, args) => execFileSync(tool, args, { stdio: 'inherit' });
  try {
    await mkdir(mac, { recursive: true });
    await mkdir(resources);
    await copyFile(binary, join(mac, 'TableMax'));
    await cp(staged.output, runtime, {
      recursive: true,
      errorOnExist: true,
      force: false,
    });
    const scratch = await mkdtemp(join(task.work, 'icon-'));
    try {
      const icons = join(scratch, 'TableMax.iconset');
      await mkdir(icons);
      for (const size of [16, 32, 128, 256, 512]) {
        for (const scale of [1, 2]) {
          const name =
            'icon_' + size + 'x' + size + (scale === 2 ? '@2x' : '') + '.png';
          execFileSync('/usr/bin/sips', [
            '-Z',
            String(size * scale),
            'assets/platform/app-icon.png',
            '--out',
            join(icons, name),
          ]);
        }
      }
      run('/usr/bin/iconutil', [
        '-c',
        'icns',
        icons,
        '-o',
        join(resources, 'TableMax.icns'),
      ]);
    } finally {
      await rm(scratch, { recursive: true });
    }
    await writeFile(
      join(contents, 'Info.plist'),
      `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>org.tablemax.${installed ? 'local' : 'development'}</string>
<key>CFBundleName</key><string>${name}</string>
<key>TableMaxBuildVersion</key><string>${proof.buildVersion}</string>
<key>TableMaxRuntimeSHA256</key><string>${digest}</string>
${installed ? '<key>TableMaxInstallFormat</key><integer>1</integer>' : ''}
<key>CFBundleExecutable</key><string>TableMax</string>
<key>CFBundleIconFile</key><string>TableMax.icns</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>${proof.buildVersion.split('.').at(-1)}</string>
<key>CFBundleShortVersionString</key><string>${proof.buildVersion.split('.').slice(0, 3).join('.')}</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSLocalNetworkUsageDescription</key><string>启用局域网联机后，允许同一网络的玩家加入本机牌桌。</string>
</dict></plist>\n`,
      { flag: 'wx' },
    );
    run('/usr/bin/plutil', ['-lint', join(contents, 'Info.plist')]);
    run('/usr/bin/codesign', [
      '--force',
      '--sign',
      '-',
      '--timestamp=none',
      app,
    ]);
    run('/usr/bin/codesign', ['--verify', '--strict', '--deep', app]);
    await verifyAppleRuntime(runtime, digest);
    return { app, manifestSha256: digest, buildVersion: proof.buildVersion };
  } catch (error) {
    await rm(output, { recursive: true });
    throw error;
  }
}
