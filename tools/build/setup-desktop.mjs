import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../shared/workspace-root.mjs';
if (isDirectExecution(import.meta.url)) assertWorkspaceRoot();

import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { resolve, join, isAbsolute } from 'node:path';

export const nodeVersion = '22.14.0';
export const nodeArchiveSha256 =
  '55b639295920b219bb2acbcfa00f90393a2789095b7323f79475c9f34795f217';
export const nodeRuntime = resolve('.cache/node/' + nodeVersion + '/runtime');
const nativePackages = [
  [
    'microsoft.web.webview2',
    '1.0.4258.31',
    'HlGVwvyP/IWiXAU8K57Vmg59khY3DWMOxMnH4AHusFRy0/vDAjKItXUIVNXiXXaq4CLfSZyNUic1wOIlnPLsPQ==',
  ],
  [
    'microsoft.netframework.referenceassemblies.net48',
    '1.0.3',
    'XWKgyeNadNcTQaIVvQB8BrdCNrEar6fo/de1OdQRZ9HFy0jcBSaM8IV5q64ZampsSnC8AlTsACaGZUuoFw41RA==',
  ],
];
const archiveName = 'node-v' + nodeVersion + '-win-x64.zip';
const cache = resolve('.cache/node/' + nodeVersion);
const archive = join(cache, archiveName);
export async function execute(command, args, options = {}) {
  const child = spawn(command, args, {
    stdio: 'inherit',
    windowsHide: true,
    ...options,
  });
  await new Promise((done, reject) => {
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0 ? done() : reject(new Error(command + ' exited with ' + code)),
    );
  });
}
async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}
async function runNodeArchiveTask(script, archivePath, runtimePath) {
  await execute(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-EncodedCommand',
      Buffer.from(
        '$ErrorActionPreference = "Stop"; $ProgressPreference = "SilentlyContinue"; Add-Type -AssemblyName System.IO.Compression.FileSystem; ' +
          '$taskZip = [IO.Compression.ZipFile]::OpenRead($env:TABLEMAX_NODE_ARCHIVE); try { ' +
          script +
          ' } finally { $taskZip.Dispose() }',
        'utf16le',
      ).toString('base64'),
    ],
    {
      // Development foundation IPC intentionally keeps the parent's stdin open.
      // Archive work is noninteractive and must never consume that pipe.
      stdio: ['ignore', 'inherit', 'inherit'],
      timeout: 60_000,
      env: {
        ...process.env,
        TABLEMAX_NODE_ARCHIVE: resolve(archivePath),
        TABLEMAX_NODE_RUNTIME: resolve(runtimePath),
      },
    },
  );
}
export async function extractNodeRuntimeArchive(archivePath, runtimePath) {
  await runNodeArchiveTask(
    'foreach ($taskName in @("node.exe", "LICENSE")) { ' +
      '$taskEntry = $taskZip.GetEntry("node-v22.14.0-win-x64/" + $taskName); ' +
      'if ($null -eq $taskEntry) { throw "Missing runtime archive entry: $taskName" }; ' +
      '[IO.Compression.ZipFileExtensions]::ExtractToFile($taskEntry, (Join-Path $env:TABLEMAX_NODE_RUNTIME $taskName), $true) }',
    archivePath,
    runtimePath,
  );
}
export async function verifyNodeRuntimeArchive(archivePath, runtimePath) {
  await runNodeArchiveTask(
    'foreach ($taskName in @("node.exe", "LICENSE")) { ' +
      '$taskEntry = $taskZip.GetEntry("node-v22.14.0-win-x64/" + $taskName); ' +
      'if ($null -eq $taskEntry) { throw "Missing runtime archive entry: $taskName" }; ' +
      '$taskEntryStream = $taskEntry.Open(); $taskSha = [Security.Cryptography.SHA256]::Create(); try { ' +
      '$taskExpected = [BitConverter]::ToString($taskSha.ComputeHash($taskEntryStream)).Replace("-", "").ToLowerInvariant(); ' +
      '$taskCachedStream = [IO.File]::OpenRead((Join-Path $env:TABLEMAX_NODE_RUNTIME $taskName)); try { ' +
      '$taskActual = [BitConverter]::ToString($taskSha.ComputeHash($taskCachedStream)).Replace("-", "").ToLowerInvariant() ' +
      '} finally { $taskCachedStream.Dispose() }; ' +
      'if ($taskExpected -ne $taskActual) { throw "Cached runtime hash mismatch: $taskName" } ' +
      '} finally { $taskEntryStream.Dispose(); $taskSha.Dispose() } }',
    archivePath,
    runtimePath,
  );
}
// The Windows host on PATH may have runtimes but no SDK. Probe in the
// repository so global.json still controls SDK selection for every host.
const runFile = promisify(execFile);
async function sdkVersion(command, env) {
  const { stdout } = await runFile(command, ['--version'], {
    env,
    windowsHide: true,
    timeout: 15000,
  });
  return stdout.trim();
}
export async function findDesktopDotnet(
  env,
  probe = sdkVersion,
  root = process.cwd(),
) {
  const { sdk } = JSON.parse(await readFile(join(root, 'global.json'), 'utf8'));
  const local = join(root, '.cache', 'dotnet-sdk.path');
  const candidates = ['dotnet'];
  for (const dir of [env.DOTNET_ROOT, join(root, '.cache', 'dotnet-sdk')]) {
    if (dir && isAbsolute(dir)) candidates.push(join(dir, 'dotnet.exe'));
  }
  let configured;
  try {
    configured = (await readFile(local, 'utf8')).trim();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (configured && isAbsolute(configured))
    candidates.push(join(configured, 'dotnet.exe'));
  const attempts = [];
  for (const host of new Set(candidates)) {
    try {
      const version = await probe(host, env);
      if (version === sdk.version) return host;
      attempts.push(host + ' (' + version + ')');
    } catch (error) {
      attempts.push(host + ' (' + (error.code ?? error.message) + ')');
    }
  }
  throw new Error(
    '未找到可用的 .NET SDK ' +
      sdk.version +
      '。请设置 DOTNET_ROOT 或在 .cache/dotnet-sdk.path 中填写包含 dotnet.exe 的 SDK 根目录绝对路径。已检查 ' +
      attempts.join('、'),
  );
}

export async function prepareDesktop() {
  if (process.platform !== 'win32' || process.arch !== 'x64')
    throw new Error('This project targets Windows x64');
  const env = {
    ...process.env,
    DOTNET_CLI_HOME: resolve('.cache/dotnet-home'),
    DOTNET_NOLOGO: '1',
    DOTNET_CLI_TELEMETRY_OPTOUT: '1',
  };
  const host = await findDesktopDotnet(env);
  const runDotnet = (args) =>
    execute(host, args, {
      env,
      stdio: ['ignore', 'inherit', 'inherit'],
    });
  await mkdir(cache, { recursive: true });
  if (!(await exists(archive))) {
    const response = await fetch(
      'https://nodejs.org/dist/v' + nodeVersion + '/' + archiveName,
      {
        signal: AbortSignal.timeout(600000),
      },
    );
    if (!response.ok)
      throw new Error('Official Node download failed: ' + response.status);
    await writeFile(archive, Buffer.from(await response.arrayBuffer()));
  }
  const actual = createHash('sha256')
    .update(await readFile(archive))
    .digest('hex');
  if (actual !== nodeArchiveSha256)
    throw new Error(
      'Official Node archive SHA-256 mismatch; cache preserved for inspection',
    );
  await mkdir(nodeRuntime, { recursive: true });
  if (
    !(await exists(join(nodeRuntime, 'node.exe'))) ||
    !(await exists(join(nodeRuntime, 'LICENSE')))
  ) {
    await extractNodeRuntimeArchive(archive, nodeRuntime);
  }
  // Validate the installed cache against entries in the verified official archive.
  await verifyNodeRuntimeArchive(archive, nodeRuntime);
  console.log(
    'Verified official Windows x64 Node ' + nodeVersion + ': ' + actual,
  );
  const nativeSource = resolve('.cache/nuget-downloads');
  await mkdir(nativeSource, { recursive: true });
  for (const [id, version, expected] of nativePackages) {
    const name = id + '.' + version + '.nupkg';
    const file = join(nativeSource, name);
    if (!(await exists(file))) {
      const cached = resolve('.cache/nuget', id, version, name);
      if (await exists(cached)) await writeFile(file, await readFile(cached));
      else {
        const response = await fetch(
          'https://api.nuget.org/v3-flatcontainer/' +
            id +
            '/' +
            version +
            '/' +
            name,
          { signal: AbortSignal.timeout(600000) },
        );
        if (!response.ok)
          throw new Error('Official NuGet package download failed: ' + id);
        await writeFile(file, Buffer.from(await response.arrayBuffer()));
      }
    }
    if (
      createHash('sha512')
        .update(await readFile(file))
        .digest('base64') !== expected
    )
      throw new Error('Locked official NuGet package hash mismatch: ' + id);
  }
  await runDotnet([
    'restore',
    resolve('apps/desktop/native/TableMax.csproj'),
    '--locked-mode',
    '--source',
    nativeSource,
  ]);
  return runDotnet;
}
if (isDirectExecution(import.meta.url)) await prepareDesktop();
