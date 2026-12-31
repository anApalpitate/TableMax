import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../shared/workspace-root.mjs';
if (isDirectExecution(import.meta.url)) assertWorkspaceRoot();

import {
  readFile,
  writeFile,
  mkdir,
  rename,
  rm,
  copyFile,
  access,
} from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import {
  json,
  inventory,
  lock,
  validateCached,
  validateInputs,
} from './module-build.mjs';
import { createReadPhase } from './read-phase.mjs';
import { nodeVersion } from './node-targets.mjs';
import {
  buildDirectory,
  eachFile,
  unitDirectory,
  claimPath,
  verifyFrozenSnapshot,
  verifyOutputParent,
} from './dual-inputs.mjs';
import { compatibleManifest } from '../../packages/game-sdk/src/compatibility.mjs';
import {
  projectGameCatalog,
  projectGameDetails,
  projectGameRuntime,
  projectGameWeb,
} from '../../packages/game-sdk/src/metadata.mjs';
const run = promisify(execFile);
const hash = (value) => createHash('sha256').update(value).digest('hex');
export async function assertIdle() {
  if (process.platform !== 'win32') return;
  const idleCommand = String.raw`
    $taskWorkspace = [IO.Path]::GetFullPath($env:TABLEMAX_BUILD_WORKSPACE).TrimEnd('\')
    $taskSourceWorkspace = [IO.Path]::GetFullPath($env:TABLEMAX_SOURCE_WORKSPACE).TrimEnd('\')
    $taskIdleCoordinators = @()
    if ($env:TABLEMAX_MAINTENANCE_COORDINATOR) {
      $workspace = $taskWorkspace; $sourceWorkspace = $taskSourceWorkspace
      . (Join-Path $taskSourceWorkspace 'tools/maintenance/cleanup-guard.ps1')
      $taskIdleCoordinators = @(Get-MaintenanceCoordinatorPids)
    }
    $taskBusy = @(Get-CimInstance Win32_Process | Where-Object {
      $taskExecutable = [string]$_.ExecutablePath
      $taskCommandLine = [string]$_.CommandLine
      $unrelatedDesktop = $false
      # A downloaded app uses its own runtime tree; unknown paths/arguments stay protected.
      if ($_.Name -eq 'TableMax.exe' -and
          -not [string]::IsNullOrWhiteSpace($taskExecutable) -and
          -not [string]::IsNullOrWhiteSpace($taskCommandLine) -and
          [IO.Path]::IsPathRooted($taskExecutable) -and
          $taskExecutable -match '^(?:[A-Za-z]:[\\/]|[\\/]{2}[^\\/]+[\\/][^\\/]+[\\/])') {
        try {
          $taskExecutable = [IO.Path]::GetFullPath($taskExecutable)
          $taskCommandLine = $taskCommandLine.Replace('/', '\')
          $unrelatedDesktop =
            -not $taskExecutable.StartsWith($taskWorkspace + '\', [StringComparison]::OrdinalIgnoreCase) -and
            -not $taskExecutable.StartsWith($taskSourceWorkspace + '\', [StringComparison]::OrdinalIgnoreCase) -and
            $taskCommandLine.IndexOf($taskWorkspace, [StringComparison]::OrdinalIgnoreCase) -lt 0 -and
            $taskCommandLine.IndexOf($taskSourceWorkspace, [StringComparison]::OrdinalIgnoreCase) -lt 0
        } catch { $unrelatedDesktop = $false }
      }
      $_.Name -match '^(TableMax|node|dotnet|MSBuild)\.exe$' -and
        $_.ProcessId -ne [int]$env:TABLEMAX_BUILD_PID -and $_.ProcessId -notin $taskIdleCoordinators -and (
          [string]::IsNullOrWhiteSpace($taskCommandLine) -or
          ($_.Name -eq 'TableMax.exe' -and -not $unrelatedDesktop) -or
          $taskCommandLine -match '(tools[\\/](?:dev|build|release|test|assets|analysis|maintenance|author)[\\/]|apps[\\/]desktop[\\/]native|vitest)'
        )
    })
    if ($taskBusy.Count) { throw ('Engineering process busy: ' + (($taskBusy.ProcessId) -join ',')) }
  `;
  const { stdout } = await run(
    'powershell.exe',
    ['-NoProfile', '-Command', idleCommand],
    {
      windowsHide: true,
      env: {
        ...process.env,
        TABLEMAX_BUILD_PID: String(process.pid),
        TABLEMAX_BUILD_WORKSPACE: resolve('.'),
        TABLEMAX_SOURCE_WORKSPACE: dirname(
          createRequire(import.meta.url).resolve('../../package.json'),
        ),
      },
    },
  );
  return stdout;
}
export const sharedRuntimeOutput = (dual = false) => buildDirectory(true, dual);

export async function assemble(
  snapshotPath,
  output = resolve('build/desktop'),
) {
  const dual =
    output === buildDirectory(false, true) ||
    output === sharedRuntimeOutput(true);
  const sharedRuntime = output === sharedRuntimeOutput(dual);
  if (!sharedRuntime && output !== buildDirectory(false, dual))
    throw new Error('Assembly output must be a fixed build directory');
  const started = performance.now();
  const timings = {
    cacheVerificationMs: 0,
    copyMs: 0,
    metadataMs: 0,
    finalVerificationMs: 0,
    inventoryMs: 0,
  };
  const beforeCopy = createReadPhase('assembly-before-copy');
  const raw = await readFile(snapshotPath);
  const snapshot = JSON.parse(raw);
  if (
    snapshot.schemaVersion !== (dual ? 2 : 1) ||
    (snapshot.sharedRuntime === true) !== sharedRuntime ||
    snapshot.version !== (await json('package.json')).version ||
    snapshot.assemblerSha256 !==
      hash(await readFile('tools/build/assemble.mjs'))
  )
    throw new Error('Incompatible build snapshot');
  if (dual) await verifyFrozenSnapshot(snapshot, snapshotPath, raw);
  const expected = [
    'platform-runtime',
    'platform-box',
    'platform-server',
    'platform-worker',
    ...(sharedRuntime ? [] : ['platform-node', 'platform-native']),
    ...snapshot.modules.flatMap((item) =>
      [
        'rules',
        'bot',
        'web',
        'metadata',
        ...snapshot.units
          .filter((unit) => unit.id.startsWith(`game-${item.id}-resources-`))
          .map((unit) => unit.id.slice(`game-${item.id}-`.length)),
      ].map((part) => `game-${item.id}-${part}`),
    ),
  ];
  if (
    new Set(snapshot.units.map((unit) => unit.id)).size !== expected.length ||
    snapshot.units.length !== expected.length ||
    expected.some((id) => !snapshot.units.some((unit) => unit.id === id))
  )
    throw new Error('Incomplete build snapshot');
  for (const unit of snapshot.units)
    if (
      resolve(unit.directory) !==
        resolve(
          '.cache/build-modules/v1',
          unitDirectory(unit.id, dual),
          unit.fingerprint,
        ) ||
      (unit.inputs.profile === 'dual-v2') !== dual
    )
      throw new Error('Invalid snapshot cache path');
  const metadataHelper = 'packages/game-sdk/src/metadata.mjs';
  const metadataHelperSha256 = hash(await readFile(metadataHelper));
  for (const module of snapshot.modules) {
    const metadataUnit = snapshot.units.find(
      (unit) => unit.id === `game-${module.id}-metadata`,
    );
    if (
      metadataUnit?.inputs.files.find((file) => file.path === metadataHelper)
        ?.sha256 !== metadataHelperSha256
    )
      throw new Error('Snapshot metadata projector changed');
  }
  return lock('assemble-' + output, async () => {
    await assertIdle();
    const staging = output + '.staging-' + process.pid,
      previous = output + '.previous-' + process.pid;
    if (dual) {
      await verifyOutputParent(output);
      await mkdir(dirname(output), { recursive: true });
    }
    await mkdir(staging, { recursive: !dual });
    const claims = new Set();
    const expectedBytes = new Map();
    const parents = new Map();
    const platformFiles = new Set();
    const copy = async (from, to, file) => {
      const target = to.replaceAll('\\', '/');
      if (dual) {
        claimPath(claims, target);
        expectedBytes.set(target, file.sha256);
      } else if (
        target.includes('..') ||
        target.startsWith('/') ||
        claims.has(target.toLowerCase())
      )
        throw new Error('Output collision or invalid path: ' + target);
      claims.add(target.toLowerCase());
      const parent = dirname(join(staging, target));
      if (!parents.has(parent))
        parents.set(parent, mkdir(parent, { recursive: true }));
      await parents.get(parent);
      await copyFile(from, join(staging, target));
    };
    const generate = async (path, data) => {
      if (dual) {
        const target = path.slice(staging.length + 1).replaceAll('\\', '/');
        if (target !== 'web/index.html') claimPath(claims, target);
        expectedBytes.set(target, hash(data));
      }
      await writeFile(path, data);
    };
    try {
      for (const unit of snapshot.units) {
        const validationStarted = performance.now();
        const validated = await validateCached(unit.directory, beforeCopy);
        timings.cacheVerificationMs += performance.now() - validationStarted;
        if (
          validated.id !== unit.id ||
          validated.fingerprint !== unit.fingerprint ||
          JSON.stringify(validated.files) !== JSON.stringify(unit.files)
        )
          throw new Error('Snapshot changed: ' + unit.id);
        const copyStarted = performance.now();
        await eachFile(unit.files, dual, async (file) => {
          let target = file.path;
          if (unit.id === 'platform-box') target = 'web/' + file.path;
          else if (unit.id === 'platform-runtime')
            target = 'web/runtime/v1/' + file.path;
          else if (unit.id.startsWith('game-')) {
            const game = snapshot.modules.find((item) =>
              [
                'rules',
                'bot',
                'web',
                'metadata',
                'resources-common',
                'resources-variant',
              ].some((part) => unit.id === `game-${item.id}-${part}`),
            );
            if (!game) throw new Error('Unknown game output');
            const part = unit.id.slice(('game-' + game.id + '-').length);
            if (part === 'metadata') {
              if (!['details.json', 'cover.webp'].includes(file.path))
                throw new Error('Unexpected game metadata output');
              target = `web/games/${game.id}/${file.path === 'details.json' ? 'web' : 'metadata'}/${file.path}`;
            } else if (part === 'web')
              target = `web/games/${game.id}/web/${file.path}`;
            else if (part.startsWith('resources-'))
              target = `web/games/${game.id}/resources/${game.id}/${file.path}`;
            else target = `${part === 'rules' ? 'games' : 'bots'}/${file.path}`;
          }
          await copy(join(unit.directory, 'files', file.path), target, file);
          if (unit.id === 'platform-node' || unit.id === 'platform-native')
            platformFiles.add(target.replaceAll('\\', '/'));
        });
        timings.copyMs += performance.now() - copyStarted;
      }
      const metadataStarted = performance.now();
      const modules = snapshot.modules.map((item) => {
        if (!compatibleManifest(item))
          throw new Error('Incompatible module ' + item.id);
        const web = snapshot.units.find(
          (unit) => unit.id === `game-${item.id}-web`,
        );
        if (!web) throw new Error('Missing web unit');
        return projectGameRuntime(item, {
          cover: item.cover ? `/games/${item.id}/metadata/cover.webp` : null,
          entries: {
            rules: `games/${item.id}.cjs`,
            bot: `bots/${item.id}.cjs`,
            web: `/games/${item.id}/web/entry.js`,
          },
          styles: web.files
            .filter((file) => file.path.endsWith('.css'))
            .map((file) => `/games/${item.id}/web/${file.path}`),
          details: `/games/${item.id}/web/details.json`,
        });
      });
      for (const item of snapshot.modules) {
        const metadata = await json(
          join(staging, `web/games/${item.id}/web/details.json`),
        );
        if (
          JSON.stringify(metadata) !== JSON.stringify(projectGameDetails(item))
        )
          throw new Error('Snapshot metadata changed');
        const require = createRequire(import.meta.url);
        const rulesPath = join(staging, 'games', item.id + '.cjs'),
          botPath = join(staging, 'bots', item.id + '.cjs');
        delete require.cache[require.resolve(rulesPath)];
        delete require.cache[require.resolve(botPath)];
        const { rules } = require(rulesPath),
          { bot } = require(botPath),
          actual = rules.manifest;
        if (
          actual.id !== item.id ||
          actual.sdkVersion !== item.compatibility.sdk ||
          actual.rulesVersion !== item.compatibility.rulesVersion ||
          actual.gameVersion !== item.compatibility.gameVersion ||
          actual.stateVersion !== item.compatibility.stateVersion ||
          actual.players.min !== item.catalog.min ||
          actual.players.max !== item.catalog.max ||
          bot.version !== item.compatibility.strategyVersion ||
          bot.rulesVersion !== item.compatibility.rulesVersion
        )
          throw new Error('Incompatible compiled module ' + item.id);
      }
      for (const module of modules)
        await generate(
          join(staging, `web/games/${module.id}/web/module.json`),
          JSON.stringify(projectGameWeb(module)) + '\n',
        );
      await generate(
        join(staging, 'modules.json'),
        JSON.stringify(modules, null, 2) + '\n',
      );
      const catalog = modules.map((module) => projectGameCatalog(module));
      await generate(
        join(staging, 'web/catalog.json'),
        JSON.stringify(catalog) + '\n',
      );
      const runtime = snapshot.units.find(
        (unit) => unit.id === 'platform-runtime',
      );
      const links = runtime.files
        .filter((file) => file.path.endsWith('.css'))
        .map(
          (file) => `<link rel="stylesheet" href="/runtime/v1/${file.path}">`,
        )
        .join('');
      const index = join(staging, 'web/index.html');
      const originalIndex = await readFile(index, 'utf8');
      if (dual && hash(originalIndex) !== expectedBytes.get('web/index.html'))
        throw Error('Web entry changed during assembly');
      await generate(
        index,
        originalIndex.replace('</head>', links + '</head>'),
      );
      if (!sharedRuntime) {
        await generate(
          join(staging, 'package.json'),
          JSON.stringify(
            {
              name: 'tablemax-desktop',
              version: snapshot.version,
              buildVersion: snapshot.buildVersion ?? snapshot.version + '.0',
              private: true,
              desktopRuntime: 'net48-webview2',
              nodeVersion,
            },
            null,
            2,
          ) + '\n',
        );
        await generate(
          join(staging, '.tablemax-development.json'),
          JSON.stringify({
            version: 1,
            repositoryRoot: resolve('.'),
            outputDirectory: output,
          }) + '\n',
        );
        platformFiles.add('package.json');
        platformFiles.add('.tablemax-development.json');
      }
      timings.metadataMs = performance.now() - metadataStarted;
      const afterCopy = createReadPhase('assembly-after-copy');
      const finalVerificationStarted = performance.now();
      for (const unit of snapshot.units) {
        const final = await validateCached(unit.directory, afterCopy);
        if (dual) {
          if (
            final.id !== unit.id ||
            final.fingerprint !== unit.fingerprint ||
            JSON.stringify(final.files) !== JSON.stringify(unit.files)
          )
            throw Error('Cache changed during assembly: ' + unit.id);
          await validateInputs(unit, afterCopy);
        }
      }
      timings.finalVerificationMs =
        performance.now() - finalVerificationStarted;
      const inventoryStarted = performance.now();
      const payload = await inventory(staging, undefined, dual);
      if (dual) {
        if (
          payload.length !== expectedBytes.size ||
          payload.some((f) => expectedBytes.get(f.path) !== f.sha256)
        )
          throw Error('Staged bytes do not match the selected snapshot');
        await verifyFrozenSnapshot(snapshot, snapshotPath, raw);
        await verifyOutputParent(output);
      }
      const sharedFiles = payload.filter(
        (file) => !platformFiles.has(file.path),
      );
      timings.inventoryMs = performance.now() - inventoryStarted;
      const warnings = [];
      for (const game of modules) {
        const bytes = payload
          .filter(
            (file) =>
              file.path === `games/${game.id}.cjs` ||
              file.path === `bots/${game.id}.cjs` ||
              file.path === `bots/${game.id}.cjs.br` ||
              file.path.startsWith(`web/games/${game.id}/`),
          )
          .reduce((sum, file) => sum + file.bytes, 0);
        if (!game.budgets.payloadBytes || bytes > game.budgets.payloadBytes)
          warnings.push({
            gameId: game.id,
            metric: 'payloadBytes',
            actual: bytes,
            budget: game.budgets.payloadBytes,
            action: 'Rectify; do not increase budget automatically.',
          });
      }
      await mkdir(resolve('build/snapshots'), { recursive: true });
      await writeFile(
        resolve('build/snapshots', snapshot.id + '-assembly.json'),
        JSON.stringify(
          {
            snapshot: snapshot.id,
            durationMs: Math.round(performance.now() - started),
            timings,
            readPhases: [beforeCopy.stats, afterCopy.stats],
            files: payload,
            sha256: hash(JSON.stringify(payload)),
            sharedRuntime: {
              files: sharedFiles,
              sha256: hash(JSON.stringify(sharedFiles)),
            },
            warnings,
          },
          null,
          2,
        ) + '\n',
      );
      try {
        await access(output);
        await rename(output, previous);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      try {
        await rename(staging, output);
      } catch (error) {
        try {
          await rename(previous, output);
        } catch {
          /* Nothing existed. */
        }
        throw error;
      }
      await rm(previous, { recursive: true, force: true });
      console.log(
        JSON.stringify({ assembled: output, snapshot: snapshot.id, warnings }),
      );
      return output;
    } catch (error) {
      await rm(staging, { recursive: true, force: true });
      throw error;
    }
  });
}
if (isDirectExecution(import.meta.url)) {
  const path = process.argv
    .find((value) => value.startsWith('--snapshot='))
    ?.slice(11);
  if (!path)
    throw new Error('assemble:win requires --snapshot=<frozen manifest>');
  await assemble(resolve(path));
}
