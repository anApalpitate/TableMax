import { createHash, randomUUID } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  realpathSync,
} from 'node:fs';
import { resolve, relative, dirname, isAbsolute, sep } from 'node:path';
import { release } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';
import { verificationScopes } from '../registry/index.mjs';
import { nodeTarget } from '../../build/node-targets.mjs';
import { activeTask, recordOutputs } from '../../maintenance/task-outputs.mjs';

export const digest = (bytes) =>
  createHash('sha256').update(bytes).digest('hex');
export function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  return value;
}
export const keyOf = (value) => digest(JSON.stringify(canonical(value)));
export function appleEngineVersion() {
  if (process.platform !== 'darwin' || process.arch !== 'arm64')
    throw Error('Apple Silicon environment required');
  const value = execFileSync(
    '/usr/bin/plutil',
    [
      '-extract',
      'CFBundleVersion',
      'raw',
      '-o',
      '-',
      '/System/Library/Frameworks/WebKit.framework/Resources/Info.plist',
    ],
    { encoding: 'utf8', timeout: 15000 },
  ).trim();
  if (!value || /[\r\n]/.test(value)) throw Error('Missing WebKit version');
  return value;
}

export function createFingerprintStage() {
  return {
    cache: new Map(),
    graphs: new Map(),
    environmentCache: new Map(),
    metrics: {
      reads: 0,
      bytesRead: 0,
      environmentQueries: 0,
      environmentMs: 0,
    },
  };
}
function environmentFacts(providers, stage) {
  const facts = {};
  for (const provider of providers ?? []) {
    if (
      ![
        'webview2',
        'powershell',
        'wkwebview',
        'apple-sdk',
        'dotnet-sdk',
      ].includes(provider)
    )
      throw new Error('Unknown environment provider');
    const mac = provider === 'wkwebview' || provider === 'apple-sdk';
    if (mac && (process.platform !== 'darwin' || process.arch !== 'arm64'))
      throw new Error('Apple Silicon environment required');
    if (!mac && process.platform !== 'win32')
      throw new Error('Windows environment required');
    if (stage.environmentCache.has(provider)) {
      facts[provider] = stage.environmentCache.get(provider);
      continue;
    }
    const command =
      provider === 'powershell'
        ? '$PSVersionTable.PSVersion.ToString()'
        : "Get-ItemProperty 'HKCU:\\Software\\Microsoft\\EdgeUpdate\\Clients\\*','HKLM:\\Software\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\*','HKLM:\\Software\\Microsoft\\EdgeUpdate\\Clients\\*' -ErrorAction SilentlyContinue | Where-Object { $_.name -match 'WebView2' } | Select-Object -ExpandProperty pv -Unique; exit 0";
    const started = performance.now();
    const run = (program, args) =>
      execFileSync(program, args, {
        encoding: 'utf8',
        timeout: 15000,
        windowsHide: true,
      }).trim();
    const value =
      provider === 'dotnet-sdk'
        ? JSON.parse(
            run(process.execPath, [
              fileURLToPath(new URL('../../dev/local.mjs', import.meta.url)),
              'doctor',
            ]),
          ).facts.dotnet
        : mac
          ? (provider === 'wkwebview'
              ? [
                  run('/usr/bin/sw_vers', ['-buildVersion']),
                  appleEngineVersion(),
                ]
              : [
                  run('/usr/bin/xcrun', [
                    '--sdk',
                    'macosx',
                    '--show-sdk-version',
                  ]),
                  run('rustc', ['-vV']),
                  run('cargo', ['--version']),
                ]
            )
              .map((value) => {
                if (!value)
                  throw Error('Missing ' + provider + ' environment fact');
                return value;
              })
              .join('\n')
          : execFileSync(
              'powershell.exe',
              ['-NoProfile', '-NonInteractive', '-Command', command],
              { encoding: 'utf8', windowsHide: true, timeout: 15000 },
            ).trim();
    stage.metrics.environmentQueries++;
    stage.metrics.environmentMs += performance.now() - started;
    if (!value)
      throw new Error(
        'Necessary environment condition unavailable: ' + provider,
      );
    facts[provider] = value.split(/\r?\n/).sort();
    stage.environmentCache.set(provider, facts[provider]);
  }
  return facts;
}
export function localFile(root, path) {
  return checkedPath(realpathSync(root), path);
}

// Only consult the local, explicitly supported providers. A transferred
// record cannot name an arbitrary executable or request environment values.
export function matchesLocalEnvironment(environment) {
  if (
    !environment ||
    environment.node !== process.versions.node ||
    environment.platform !== process.platform ||
    environment.architecture !== process.arch ||
    environment.osRelease !== release() ||
    environment.sound !== 'off' ||
    Object.keys(environment.variables ?? {}).length
  )
    return false;
  const names = Object.keys(environment.providers ?? {});
  return (
    keyOf(environment.providers) ===
    keyOf(environmentFacts(names, createFingerprintStage()))
  );
}
function checkedPath(root, path, visited) {
  const absolute = resolve(root, path),
    name = relative(root, absolute);
  if (!name || name === '..' || name.startsWith('..' + sep) || isAbsolute(name))
    throw new Error('Input or evidence escapes workspace: ' + path);
  // Anchor parent traversal to the canonical root even on a case-insensitive
  // volume when a loader reports an absolute path with different casing.
  for (
    let cursor = resolve(root, name);
    cursor !== root;
    cursor = dirname(cursor)
  ) {
    if (visited?.has(cursor)) break;
    if (lstatSync(cursor, { throwIfNoEntry: false })?.isSymbolicLink())
      throw new Error('Linked input or evidence rejected: ' + path);
    visited?.add(cursor);
  }
  return absolute;
}
export function atomicJson(root, path, value) {
  const target = localFile(root, path);
  mkdirSync(dirname(target), { recursive: true });
  const temporary = target + '.' + randomUUID() + '.tmp';
  writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', {
    flag: 'wx',
  });
  renameSync(temporary, target);
}
export function fileRecord(root, path) {
  const absolute = localFile(root, path);
  if (!lstatSync(absolute).isFile())
    throw new Error('Expected regular file: ' + path);
  const bytes = readFileSync(absolute);
  return {
    path: relative(root, absolute).replaceAll('\\', '/'),
    bytes: bytes.length,
    sha256: digest(bytes),
  };
}

// One inventory per planning pass; imports are expanded, runtime-loaded data is declared explicitly.
export function fingerprint(root, item, options = {}) {
  const stage = options.stage ?? createFingerprintStage();
  if (options.cache) stage.cache = options.cache;
  const { cache } = stage;
  const started = performance.now(),
    files = new Map(),
    gaps = [];
  const metricsBefore = { ...stage.metrics };
  // Validate every unique path, but traverse a common parent only once
  // within this fingerprint call. These checks also run for cached bytes.
  const physicalRoot = realpathSync(root);
  const visited = new Set();
  function read(path) {
    const absolute = checkedPath(physicalRoot, path, visited);
    if (!cache.has(absolute)) {
      if (!lstatSync(absolute).isFile())
        throw new Error('Expected regular file: ' + path);
      const bytes = readFileSync(absolute);
      stage.metrics.reads++;
      stage.metrics.bytesRead += bytes.length;
      cache.set(absolute, {
        record: {
          path: relative(root, absolute).replaceAll('\\', '/'),
          bytes: bytes.length,
          sha256: digest(bytes),
        },
        source: /\.(?:[cm]?js|tsx?|json)$/.test(absolute)
          ? bytes.toString('utf8')
          : undefined,
      });
    }
    return cache.get(absolute);
  }
  const settings = existsSync(resolve(root, 'tsconfig.json'))
    ? read('tsconfig.json')
    : null;
  // The import graph belongs to this synchronous read phase. Separate plans
  // and the two sides of each execution never share it. Keys distinguish
  // the workspace and compiler configuration even in a mixed test fixture.
  const graphId = JSON.stringify([physicalRoot, settings?.record.sha256]);
  let graph = stage.graphs.get(graphId);
  if (!graph) {
    const options = settings
      ? ts.convertCompilerOptionsFromJson(
          JSON.parse(settings.source).compilerOptions,
          root,
        ).options
      : {};
    options.moduleResolution = ts.ModuleResolutionKind.Bundler;
    graph = {
      options,
      imports: new WeakMap(),
      resolutions: ts.createModuleResolutionCache(
        physicalRoot,
        ts.sys.useCaseSensitiveFileNames ? (s) => s : (s) => s.toLowerCase(),
        options,
      ),
    };
    stage.graphs.set(graphId, graph);
  }
  function importsOf(absolute, entry) {
    const known = graph.imports.get(entry);
    if (known) return known;
    const { record, source } = entry;
    const requests = new Set(
      ts
        .preProcessFile(source, true, true)
        .importedFiles.map((spec) => spec.fileName),
    );
    for (const match of source.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g))
      requests.add(match[1]);
    const edges = [];
    for (const request of requests) {
      if (request.startsWith('node:')) continue;
      const found = ts.resolveModuleName(
        request,
        absolute,
        graph.options,
        ts.sys,
        graph.resolutions,
      ).resolvedModule?.resolvedFileName;
      if (found && !found.includes('node_modules')) edges.push({ path: found });
      if (request.startsWith('.')) {
        const literal = resolve(dirname(absolute), request.split('?')[0]);
        if (existsSync(literal) && lstatSync(literal).isFile())
          edges.push({ path: literal });
        else if (!found)
          edges.push({
            gap: 'Unresolved import: ' + record.path + ' -> ' + request,
          });
      } else if (!found && request.startsWith('@tablemax/'))
        edges.push({ gap: 'Unresolved workspace dependency: ' + request });
    }
    graph.imports.set(entry, edges);
    return edges;
  }
  function visit(path) {
    const absolute = resolve(physicalRoot, path);
    if (files.has(absolute)) return;
    const entry = read(absolute);
    files.set(absolute, entry.record);
    if (!/\.(?:[cm]?js|tsx?)$/.test(absolute)) return;
    for (const edge of importsOf(absolute, entry)) {
      if (edge.path) visit(edge.path);
      else gaps.push(edge.gap);
    }
  }
  function tree(path) {
    const directory = localFile(root, path);
    if (!lstatSync(directory).isDirectory())
      throw new Error('Expected input directory: ' + path);
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort(
      (a, b) => a.name.localeCompare(b.name),
    )) {
      if (entry.name === '.git' || entry.name === 'node_modules')
        throw new Error(
          'Nested repository or dependencies in declared input tree',
        );
      const child = resolve(directory, entry.name);
      if (entry.isDirectory()) tree(child);
      else visit(child);
    }
  }
  visit(item.script);
  if (item.delivery) {
    if (!['full', 'box'].includes(item.delivery.edition))
      throw new Error('Invalid delivery edition');
    const pointer =
      item.delivery.pointer ??
      'artifacts/package-payloads/v' +
        JSON.parse(read('package.json').source).version +
        '/current.json';
    visit(pointer);
    const index = JSON.parse(read(pointer).source);
    const delivery = index.deliveries.find(
      (value) => value.edition === item.delivery.edition,
    );
    if (!delivery) throw new Error('Delivery edition not present');
    for (const path of [
      delivery.executable.path,
      delivery.archivePath,
      delivery.manifestPath,
    ])
      visit(path);
    if (
      read(delivery.executable.path).record.sha256 !==
        delivery.executable.sha256 ||
      read(delivery.archivePath).record.sha256 !==
        delivery.executable.payloadSha256
    )
      throw new Error('Current delivery bytes do not match pointer');
  }
  for (const path of item.inputs?.files ?? []) visit(path);
  for (const path of item.inputs?.directories ?? []) tree(path);
  for (const path of [
    'package.json',
    'pnpm-lock.yaml',
    'tsconfig.json',
    '.node-version',
    'global.json',
  ])
    if (existsSync(resolve(root, path))) visit(path);
  if (item.inputs?.complete !== true)
    gaps.push('Runtime data/resource dependency declaration is incomplete');
  if (item.nativeHost !== undefined) {
    const providers = {
      winforms: ['webview2'],
      'tauri-windows': ['webview2'],
      'tauri-macos': ['wkwebview', 'apple-sdk'],
    };
    if (!Object.hasOwn(providers, item.nativeHost))
      throw Error('Unknown native host');
    const apple = item.nativeHost === 'tauri-macos';
    const target = apple ? 'darwin-arm64' : 'win32-x64';
    const binary =
      item.nativeHost === 'winforms'
        ? 'TableMax.exe'
        : apple
          ? 'tablemax-tauri-prototype'
          : 'tablemax-tauri-prototype.exe';
    if (process.platform + '-' + process.arch !== target)
      gaps.push('Native host does not match this machine');
    if (
      !Array.isArray(item.runtimeFiles) ||
      !item.runtimeFiles.some(
        (f) => f.replaceAll('\\', '/').split('/').at(-1) === binary,
      ) ||
      !providers[item.nativeHost].every((x) =>
        item.environmentProviders?.includes(x),
      )
    )
      gaps.push('Native host needs its binary and environment binding');
    if (
      !item.resultFile ||
      verificationScopes[item.script]?.nativeHost !== item.nativeHost ||
      item.script.endsWith('.test.mjs') ||
      item.runtime === 'vitest'
    )
      gaps.push(
        'Native verification needs a dedicated host check with refreshed evidence',
      );
    if (
      item.nativeHost === 'winforms' &&
      !(item.environmentProviders ?? []).includes('dotnet-sdk')
    )
      gaps.push('WinForms verification needs the matching .NET SDK');
    if (item.nativeHost.startsWith('tauri-'))
      visit('apps/desktop/tauri-prototype/Cargo.lock');
    if (item.nativeHost === 'winforms') {
      visit('tools/dev/doctor.mjs');
      visit('tools/build/setup-desktop.mjs');
    }
  }
  if (item.delivery && !(item.environmentProviders ?? []).includes('webview2'))
    gaps.push(
      'Actual EXE evidence requires current WebView2 environment binding',
    );
  if (
    item.runtime === 'powershell' &&
    !(item.environmentProviders ?? []).includes('powershell')
  )
    gaps.push('PowerShell version binding is missing');
  const value = {
    format: 1,
    method: [
      'evidence.mjs',
      'plan.mjs',
      'run-plan.mjs',
      'source-receipts.mjs',
      ...(item.nativeHost
        ? [
            '../registry/index.mjs',
            '../registry/windows.mjs',
            '../registry/macos.mjs',
          ]
        : []),
    ].map((name) => {
      const path = fileURLToPath(new URL(name, import.meta.url));
      const within = relative(root, path);
      if (!within.startsWith('..' + sep) && !isAbsolute(within))
        return { name, sha256: read(path).record.sha256 };
      const methodKey = 'method:' + path;
      if (!cache.has(path) && !cache.has(methodKey)) {
        const bytes = readFileSync(path);
        stage.metrics.reads++;
        stage.metrics.bytesRead += bytes.length;
        cache.set(methodKey, { record: { sha256: digest(bytes) } });
      }
      return {
        name,
        sha256: (cache.get(path) ?? cache.get(methodKey)).record.sha256,
      };
    }),
    command: {
      runtime: item.runtime,
      script: item.script.replaceAll('\\', '/'),
      args: item.args,
      nodeArgs: item.nodeArgs ?? [],
    },
    combination: item.combination ?? {},
    evidenceRequirements: {
      resultFile: item.resultFile ?? null,
      files: item.evidence ?? [],
    },
    files: [...files.values()].sort((a, b) => a.path.localeCompare(b.path)),
    environment: {
      nativeHost: item.nativeHost,
      declared: item.environment ?? {},
      providers: environmentFacts(item.environmentProviders, stage),
      node: process.versions.node,
      platform: process.platform,
      architecture: process.arch,
      osRelease: release(),
      sound: 'off',
      runtimeFiles: (item.runtimeFiles ?? []).map((path) => ({
        path,
        sha256: digest(
          readFileSync(item.nativeHost ? localFile(root, path) : path),
        ),
      })),
      variables: Object.fromEntries(
        (item.envKeys ?? []).map((key) => [key, process.env[key] ?? null]),
      ),
    },
    gaps,
  };
  return {
    key: keyOf(value),
    value,
    durationMs: performance.now() - started,
    metrics: Object.fromEntries(
      Object.keys(stage.metrics).map((key) => [
        key,
        stage.metrics[key] - metricsBefore[key],
      ]),
    ),
    reusable: gaps.length === 0,
  };
}

// The index describes images, but its own hash does not cover their availability.
function evidenceRecord(root, path) {
  const record = fileRecord(root, path);
  if (/(?:^|\/)screenshot-index\.json$/.test(record.path)) {
    const index = JSON.parse(readFileSync(localFile(root, record.path)));
    if (
      index.schemaVersion !== 1 ||
      !Array.isArray(index.records) ||
      !index.records.length
    )
      throw new Error('Incomplete screenshot index');
    for (const member of index.records) {
      if (!/^(?:process\/)?[\w.-]+\.(?:png|webp)$/.test(member.path))
        throw new Error('Invalid screenshot member');
      const image = fileRecord(
        root,
        resolve(root, dirname(record.path), member.path),
      );
      if (image.bytes !== member.bytes || image.sha256 !== member.sha256)
        throw new Error('Screenshot changed');
    }
  }
  return record;
}
// A green summary, script mock, wrong binary or different actual engine
// cannot establish that the reviewed native host completed this check.
export function validNativeReport(binding, report) {
  const { environment, combination, command } = binding.value;
  const host = environment.nativeHost;
  if (!host) return true;
  const engine =
    environment.providers[host === 'tauri-macos' ? 'wkwebview' : 'webview2'];
  const binary =
    host === 'winforms'
      ? 'TableMax.exe'
      : host === 'tauri-macos'
        ? 'tablemax-tauri-prototype'
        : 'tablemax-tauri-prototype.exe';
  return !!(
    verificationScopes[command.script]?.nativeHost === host &&
    report?.version === 1 &&
    report.kind === 'native-host' &&
    report.result === 'passed' &&
    !report.failures &&
    report.nativeHost === host &&
    report.target === environment.platform + '-' + environment.architecture &&
    report.target === (host === 'tauri-macos' ? 'darwin-arm64' : 'win32-x64') &&
    (host !== 'tauri-macos' ||
      (report.node === 'bundled-arm64' &&
        environment.providers['apple-sdk']?.length &&
        environment.runtimeFiles.some(
          (f) =>
            f.path.endsWith('/node') &&
            f.sha256 === nodeTarget('darwin-arm64').executableSha256,
        ) &&
        environment.runtimeFiles.some(
          (f) =>
            f.path.endsWith('/runtime-manifest.json') &&
            f.sha256 === report.assembly,
        ))) &&
    engine?.includes(report.engineVersion) &&
    environment.runtimeFiles.some(
      (f) =>
        f.path.replaceAll('\\', '/').split('/').at(-1) === binary &&
        f.sha256 === report.hostSha256,
    ) &&
    /^[a-f0-9]{64}$/.test(report.snapshot) &&
    report.snapshot === combination.snapshot &&
    /^[a-f0-9]{64}$/.test(report.assembly) &&
    report.assembly === combination.assembly &&
    Array.isArray(report.checks) &&
    report.checks.length &&
    Array.isArray(combination.variants) &&
    report.checks.length === combination.variants.length &&
    report.checks.every(
      (c, i) =>
        c.game + ':' + (c.variant ?? '') === combination.variants[i] &&
        /^[a-f0-9]{64}$/.test(c.release) &&
        c.drains === 2 &&
        /^[a-f0-9]{64}$/.test(c.identity) &&
        c.identity === report.checks[0].identity &&
        (host !== 'tauri-macos' ||
          (c.identity === report.assembly && c.serviceDrains === 2)) &&
        Number.isInteger(c.decisions) &&
        c.decisions >= 1 &&
        c.engineVersion === report.engineVersion,
    )
  );
}
function confirmNativeProof(root, binding, artifacts) {
  // Existing generic evidence can be an independent screenshot or an audit
  // without an environment block. Never interpret it as a native claim.
  if (!binding.value.environment?.nativeHost) return;
  const file = binding.value.evidenceRequirements.resultFile;
  const exact = artifacts.filter((a) => a.path.endsWith('/' + file));
  if (
    exact.length !== 1 ||
    !validNativeReport(
      binding,
      JSON.parse(readFileSync(localFile(root, exact[0].path))),
    )
  )
    throw Error('Missing or mismatched native result');
  const receipt = artifacts.find(
    (a) => a.path === exact[0].path.slice(0, -file.length) + 'execution.json',
  );
  if (!receipt) throw Error('Missing native execution record');
  const actual = JSON.parse(readFileSync(localFile(root, receipt.path)));
  if (
    actual.status !== 'passed' ||
    !actual.complete ||
    actual.code !== 0 ||
    actual.signal ||
    keyOf(actual.binding) !== binding.key ||
    !actual.artifacts?.some(
      (f) => f.path === exact[0].path && f.sha256 === exact[0].sha256,
    )
  )
    throw Error('Incomplete native execution record');
}
export class EvidenceIndex {
  constructor(root, directory) {
    this.root = root;
    this.task =
      !directory &&
      !process.env.TABLEMAX_TEST_HISTORY_DIR &&
      activeTask(root, process.env.TABLEMAX_TASK_ID);
    this.directory = directory ?? 'artifacts/maintenance/test-history/evidence';
  }
  find(binding) {
    if (!binding.reusable) return { reason: binding.value.gaps.join('; ') };
    const local =
      this.task && this.task.work + '/reuse/' + binding.key + '.json';
    const path =
      local && existsSync(localFile(this.root, local))
        ? local
        : `${this.directory}/${binding.key}.json`;
    try {
      const proof = JSON.parse(
        readFileSync(localFile(this.root, path), 'utf8'),
      );
      if (
        proof.format !== 1 ||
        proof.status !== 'passed' ||
        proof.complete !== true ||
        proof.key !== binding.key ||
        keyOf(proof.binding) !== binding.key
      )
        throw new Error('Incomplete or mismatched proof');
      if (!proof.artifacts?.length)
        throw new Error('Missing evidence artifacts');
      for (const artifact of proof.artifacts)
        if (
          JSON.stringify(evidenceRecord(this.root, artifact.path)) !==
          JSON.stringify(artifact)
        )
          throw new Error('Evidence content changed');
      confirmNativeProof(this.root, binding, proof.artifacts);
      return {
        proof,
        path,
        reason:
          'Relevant content, method, parameters, environment and evidence hashes match',
      };
    } catch (error) {
      return {
        reason:
          error.code === 'ENOENT'
            ? 'No complete hash-bound proof'
            : 'Rejected evidence: ' + error.message,
      };
    }
  }
  save(binding, artifacts, details = {}) {
    if (!binding.reusable) return;
    const proof = {
      format: 1,
      key: binding.key,
      binding: binding.value,
      status: 'passed',
      complete: true,
      finishedAt: new Date().toISOString(),
      artifacts: artifacts.map((path) => evidenceRecord(this.root, path)),
      details,
    };
    confirmNativeProof(this.root, binding, proof.artifacts);
    if (this.task && !details.importedAudit) {
      // Never overwrite someone else's proof, nor silently rebind an earlier
      // execution. A stale index is a cache miss until task close.
      const file = this.task.work + '/reuse/' + binding.key + '.json';
      const target = localFile(this.root, file);
      if (!existsSync(target)) {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, JSON.stringify(proof), { flag: 'wx' });
        recordOutputs(this.root, this.task.id, 'reuse', [file]);
      }
    } else
      atomicJson(this.root, `${this.directory}/${binding.key}.json`, proof);
    return proof;
  }
  importAudited(binding, path) {
    // A legacy summary or caller-supplied current fingerprint is not an audit.
    const audit = JSON.parse(readFileSync(localFile(this.root, path), 'utf8'));
    if (
      audit.format !== 1 ||
      audit.status !== 'passed' ||
      audit.complete !== true ||
      keyOf(audit.binding) !== binding.key ||
      !audit.artifacts?.length ||
      !audit.original
    )
      throw new Error(
        'Legacy audit cannot establish original inputs, method and environment',
      );
    const original = JSON.parse(
      readFileSync(localFile(this.root, audit.original), 'utf8'),
    );
    if (
      !['passed'].includes(original.status ?? original.result) ||
      original.complete !== true ||
      original.failures ||
      !original.binding ||
      keyOf(original.binding) !== binding.key ||
      !audit.artifacts.some((artifact) => artifact.path === audit.original)
    )
      throw new Error(
        'Original evidence does not establish the audited binding',
      );
    for (const artifact of audit.artifacts)
      if (
        JSON.stringify(evidenceRecord(this.root, artifact.path)) !==
        JSON.stringify(artifact)
      )
        throw new Error('Audited evidence hash mismatch');
    return this.save(
      binding,
      [path, ...audit.artifacts.map((file) => file.path)],
      { importedAudit: path },
    );
  }
}
