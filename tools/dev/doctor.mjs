import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { nodeTarget, assertNodePin } from '../build/node-targets.mjs';

export function localTarget(platform = process.platform, arch = process.arch) {
  const target = platform + '-' + arch;
  if (!['win32-x64', 'darwin-arm64'].includes(target))
    throw Error('Unsupported development target: ' + target);
  return target;
}

function output(command, args) {
  const p = spawnSync(command, args, {
    encoding: 'utf8',
    timeout: 15000,
    windowsHide: true,
    env: {
      ...process.env,
      COREPACK_ENABLE_NETWORK: '0',
      COREPACK_ENABLE_DOWNLOAD_PROMPT: '0',
      DOTNET_CLI_TELEMETRY_OPTOUT: '1',
      DOTNET_NOLOGO: '1',
      DOTNET_SKIP_FIRST_TIME_EXPERIENCE: '1',
    },
  });
  return p.status === 0 ? p.stdout.trim() : null;
}

function pnpmVersion() {
  const agent = process.env.npm_config_user_agent?.match(/^pnpm\/([^ ]+)/);
  if (agent) return agent[1];
  if (process.platform !== 'win32') return output('pnpm', ['--version']);
  const base = join(dirname(process.execPath), 'node_modules');
  for (const cli of [
    join(base, 'pnpm/bin/pnpm.cjs'),
    join(base, 'corepack/dist/pnpm.js'),
  ])
    if (existsSync(cli)) return output(process.execPath, [cli, '--version']);
  return output('pnpm.exe', ['--version']);
}

export function requirements(facts) {
  const missing = [];
  const target = localTarget(facts.platform, facts.arch);
  try {
    assertNodePin(facts.pin, facts.engine, facts.node);
  } catch {
    missing.push('Node ' + facts.pin + ' (.node-version and engines.node)');
  }
  if ('pnpm@' + facts.pnpm !== facts.packageManager)
    missing.push(facts.packageManager);
  if (facts.dependencies.length) missing.push('pnpm install --frozen-lockfile');
  if (target === 'win32-x64') {
    if (facts.dotnet !== facts.expectedSdk)
      missing.push('.NET SDK ' + facts.expectedSdk);
    if (!facts.webview2) missing.push('WebView2 Runtime');
  } else {
    if (!facts.sdk) missing.push('macOS SDK / Command Line Tools');
    if (!facts.rust?.includes('host: aarch64-apple-darwin') || !facts.cargo)
      missing.push('Native Rust and Cargo');
    if (facts.archive !== 'verified')
      missing.push('Verified Darwin Node archive');
  }
  if (facts.archive === 'mismatch')
    missing.push('Node archive digest mismatch');
  return { target, ready: missing.length === 0, missing, facts };
}

export function localArchive(target) {
  const { version, name } = nodeTarget(target);
  return target === 'win32-x64'
    ? resolve('.cache/node', version, name)
    : resolve('.cache', name);
}

export async function diagnose() {
  const target = localTarget(),
    root = JSON.parse(readFileSync('package.json', 'utf8'));
  const require = createRequire(import.meta.url);
  const dependencies = ['vite', 'esbuild', 'typescript'].filter((name) => {
    try {
      require.resolve(name);
      return false;
    } catch {
      return true;
    }
  });
  const archive = localArchive(target);
  const facts = {
    platform: process.platform,
    arch: process.arch,
    node: process.versions.node,
    pin: readFileSync('.node-version', 'utf8').trim(),
    engine: root.engines.node,
    packageManager: root.packageManager,
    pnpm: pnpmVersion(),
    dependencies,
    archive: !existsSync(archive)
      ? 'absent'
      : createHash('sha256').update(readFileSync(archive)).digest('hex') ===
          nodeTarget(target).sha256
        ? 'verified'
        : 'mismatch',
    engineCache: existsSync(
      '.cache/godot-web/4.8-stable/web_nothreads_release.zip',
    ),
  };
  if (target === 'win32-x64') {
    const { findDesktopDotnet } = await import('../build/setup-desktop.mjs');
    facts.expectedSdk = JSON.parse(
      readFileSync('global.json', 'utf8'),
    ).sdk.version;
    facts.dotnet = await findDesktopDotnet(process.env, async (cmd) =>
      output(cmd, ['--version']),
    ).then(
      () => facts.expectedSdk,
      () => null,
    );
    facts.webview2 = output('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      "Get-ItemProperty 'HKCU:\\Software\\Microsoft\\EdgeUpdate\\Clients\\*','HKLM:\\Software\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\*','HKLM:\\Software\\Microsoft\\EdgeUpdate\\Clients\\*' -ErrorAction SilentlyContinue | Where-Object { $_.name -match 'WebView2' } | Select-Object -ExpandProperty pv -Unique; exit 0",
    ]);
  } else {
    facts.rust = output('rustc', ['-vV']);
    facts.cargo = output('cargo', ['--version']);
    facts.sdk = output('xcrun', ['--sdk', 'macosx', '--show-sdk-version']);
    facts.system = output('sw_vers', ['-productVersion']);
  }
  return requirements(facts);
}
