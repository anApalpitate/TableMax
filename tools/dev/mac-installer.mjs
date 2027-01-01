// Full offline, current-user edition. Build only on the receiving Apple Silicon
// Mac. Neither a signing service nor a network release channel is used here.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cp,
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../shared/workspace-root.mjs';
import { withMacTask } from './mac-task.mjs';
import { hash, safe } from '../maintenance/task-outputs.mjs';
import { verifyAppleRuntime } from '../build/stage-apple-silicon-runtime.mjs';

const installerName = '安装与维护 TableMax.app';
const run = (tool, args) =>
  execFileSync('/usr/bin/' + tool, args, { stdio: 'inherit', timeout: 240000 });
const disk = (args) =>
  execFileSync('/usr/sbin/diskutil', args, {
    stdio: 'inherit',
    timeout: 240000,
  });
const check = (path) =>
  run('codesign', ['--verify', '--deep', '--strict', path]);
const usage = `TableMax 本地版 · Apple 芯片

安装  双击“安装与维护 TableMax”，安装到个人应用程序文件夹 ~/Applications。
联机  在可信网络打开 TableMax，选择游戏。手机连接同一局域网后扫码加入。
单机  退出 TableMax，在本安装器的“维护”中选择“仅在本机打开”。下次正常启动恢复局域网联机。
更新  正常退出游戏，打开新版完整磁盘映像，双击安装器并选择“更新”。
恢复  打开安装器，选择“维护”中的“恢复旧版”。不同运行清单各自保存对局。
卸载  选择“维护”中的“卸载 TableMax”，可同时移走旧程序，存档与设置会保留。
存档  ~/Library/Application Support/org.tablemax.local/Profiles

上次退出尚未确认保存时，请先打开原版并正常退出。请保留安装包以便维护。
此为本机构建，未公证，仅供本机测试。无需安装 Node、Rust 或开发工具。
`;

export async function buildInstaller(bundle, task) {
  assert.equal(process.platform + '-' + process.arch, 'darwin-arm64');
  const { app, manifestSha256, buildVersion } = bundle;
  assert.match(buildVersion, /^1\.\d+\.\d+\.\d+$/);
  const runtime = join(app, 'Contents/Resources/runtime');
  const proof = await verifyAppleRuntime(runtime, manifestSha256);
  assert.equal(proof.buildVersion, buildVersion);
  assert.equal(proof.mode, 'development');
  assert.equal(proof.variants.length, 8);
  check(app);
  assert.equal(
    execFileSync(join(app, 'Contents/MacOS/TableMax'), ['--verify-bundle'], {
      encoding: 'utf8',
      timeout: 30000,
      cwd: '/',
      env: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin' },
    }).trim(),
    'installed-runtime=' + manifestSha256,
    'Host was rebuilt for a different runtime',
  );
  const scratch = await mkdtemp(join(task.work, 'disk-'));
  const image = join(scratch, 'image');
  const installer = join(image, installerName);
  const contents = join(installer, 'Contents');
  const mac = join(contents, 'MacOS');
  const resources = join(contents, 'Resources');
  const payload = join(contents, 'Helpers/TableMax.app');
  const output = join(
    dirname(app),
    'TableMax-' + buildVersion + '-macOS-arm64.dmg',
  );
  try {
    await mkdir(mac, { recursive: true });
    await mkdir(resources);
    await cp(app, payload, {
      recursive: true,
      force: false,
      errorOnExist: true,
    });
    await copyFile(
      join(app, 'Contents/Resources/TableMax.icns'),
      join(resources, 'TableMax.icns'),
    );
    await writeFile(join(image, '使用说明.txt'), usage, { flag: 'wx' });
    run('xcrun', [
      'swiftc',
      '-O',
      '-whole-module-optimization',
      '-parse-as-library',
      '-warnings-as-errors',
      '-target',
      'arm64-apple-macosx11.0',
      'apps/desktop/macos/InstallKit.swift',
      'apps/desktop/macos/Installer.swift',
      '-o',
      join(mac, 'TableMaxInstaller'),
    ]);
    const info = join(contents, 'Info.plist');
    await writeFile(
      info,
      `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>org.tablemax.local.installer</string>
<key>CFBundleName</key><string>安装与维护 TableMax</string>
<key>CFBundleExecutable</key><string>TableMaxInstaller</string>
<key>CFBundleIconFile</key><string>TableMax.icns</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleDevelopmentRegion</key><string>zh_CN</string>
<key>CFBundleVersion</key><string>${buildVersion.split('.').at(-1)}</string>
<key>CFBundleShortVersionString</key><string>${buildVersion.split('.').slice(0, 3).join('.')}</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>\n`,
      { flag: 'wx' },
    );
    run('plutil', ['-lint', info]);
    run('codesign', ['--force', '--sign', '-', '--timestamp=none', installer]);
    check(installer);
    const modern = modernDiskTools();
    if (modern)
      disk([
        'image',
        'create',
        'from',
        '--format',
        'UDZO',
        '--volumeName',
        'TableMax ' + buildVersion,
        image,
        output,
      ]);
    else
      run('hdiutil', [
        'create',
        '-fs',
        'HFS+',
        '-format',
        'UDZO',
        '-volname',
        'TableMax ' + buildVersion,
        '-srcfolder',
        image,
        output,
      ]);
    const result = await verifyDisk(task, output, manifestSha256);
    return { ...bundle, ...result };
  } finally {
    await rm(scratch, { recursive: true });
  }
}

// Choose once before each disk operation. Never retry a failed create over
// an existing image, even when the system also provides legacy disk tools.
function modernDiskTools() {
  const help = spawnSync(
    '/usr/sbin/diskutil',
    ['image', 'create', 'from', '--help'],
    { encoding: 'utf8', timeout: 10000 },
  );
  return help.status === 0 && help.stdout.includes('UDZO');
}

async function verifyDisk(task, output, manifestSha256, expected) {
  const record = await lstat(output);
  assert(
    record.isFile() && record.nlink === 1,
    'Expected a regular local disk image',
  );
  const sha256 = hash(await readFile(output));
  if (expected !== undefined)
    assert.equal(sha256, expected, 'Disk image changed');
  const modern = modernDiskTools();
  const scratch = await mkdtemp(join(task.work, 'check-disk-'));
  const mount = join(scratch, 'mounted');
  let attached = false;
  try {
    run('hdiutil', ['verify', output]);
    await mkdir(mount);
    if (modern)
      disk([
        'image',
        'attach',
        '--readOnly',
        '--nobrowse',
        '--mountPoint',
        mount,
        output,
      ]);
    else
      run('hdiutil', [
        'attach',
        '-nobrowse',
        '-noautoopen',
        '-readonly',
        '-mountpoint',
        mount,
        output,
      ]);
    attached = true;
    const packaged = join(mount, installerName);
    check(packaged);
    const nested = join(packaged, 'Contents/Helpers/TableMax.app');
    check(nested);
    await verifyAppleRuntime(
      join(nested, 'Contents/Resources/runtime'),
      manifestSha256,
    );
    const verify = join(scratch, 'verify-install');
    run('xcrun', [
      'swiftc',
      '-O',
      '-parse-as-library',
      '-warnings-as-errors',
      '-target',
      'arm64-apple-macosx11.0',
      'apps/desktop/macos/InstallKit.swift',
      'tools/test/desktop/check-macos-install.swift',
      '-o',
      verify,
    ]);
    execFileSync(verify, [scratch, nested], {
      stdio: 'inherit',
      timeout: 180000,
    });

    assert.equal(
      hash(await readFile(output)),
      sha256,
      'Disk image changed during verification',
    );
    return { installer: output, bytes: record.size, sha256 };
  } finally {
    if (attached) disk(['eject', mount]);
    await rm(scratch, { recursive: true });
  }
}

export function verificationArgs(argv) {
  const { values, tokens } = parseArgs({
    args: argv,
    tokens: true,
    options: {
      task: { type: 'string' },
      dmg: { type: 'string' },
      sha256: { type: 'string' },
      'runtime-sha256': { type: 'string' },
    },
  });
  assert.equal(
    tokens.length,
    4,
    'Expected task, dmg, sha256 and runtime-sha256 exactly once',
  );
  assert.match(values.task ?? '', /^mac-[a-z0-9][a-z0-9-]{0,59}$/);
  assert.match(values.sha256 ?? '', /^[a-f0-9]{64}$/);
  assert.match(values['runtime-sha256'] ?? '', /^[a-f0-9]{64}$/);
  const path = relative(process.cwd(), resolve(values.dmg ?? '')).replaceAll(
    '\\',
    '/',
  );
  assert.match(
    path,
    /^build\/apple-silicon\/local-[A-Za-z0-9]{6}\/TableMax-1\.\d+\.\d+\.\d+-macOS-arm64\.dmg$/,
  );
  return { ...values, dmg: path };
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  assert.equal(process.platform + '-' + process.arch, 'darwin-arm64');
  const v = verificationArgs(process.argv.slice(2));
  const root = process.cwd();
  const result = await withMacTask(root, v.task, (task) =>
    verifyDisk(task, safe(root, v.dmg), v['runtime-sha256'], v.sha256),
  );
  console.log(JSON.stringify(result));
}
