import {
  assertWorkspaceRoot,
  isDirectExecution,
  workspaceRoot,
} from '../shared/workspace-root.mjs';
if (isDirectExecution(import.meta.url)) assertWorkspaceRoot();

import ts from 'typescript';
import { dependencyViolation } from './dependency-boundaries.mjs';
import { validateResourcePolicies } from './resource-policy.mjs';
import { godotWebPlugin } from './godot-web.mjs';
import { retryChunks } from './retry-chunks.mjs';
import { verifyScenePack } from './pack-table.mjs';
import {
  mediaFile,
  gameResourcesPlugin,
  discoverGameMedia,
} from './game-resources.mjs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { applicationVersion } from '../shared/application-version.mjs';
import { compatibleManifest } from '../../packages/game-sdk/src/compatibility.mjs';
import {
  readFile,
  writeFile,
  readdir,
  mkdir,
  stat,
  lstat,
  copyFile,
  rename,
  rm,
  open,
  access,
  realpath,
} from 'node:fs/promises';
import { resolve, join, relative, dirname, isAbsolute } from 'node:path';
import { nodeVersion, nodeTarget } from './node-targets.mjs';
import { nodeRuntimeInputs } from './node-runtime-inputs.mjs';
import { packService } from './service-brotli.mjs';
import { projectGameDetails } from '../../packages/game-sdk/src/metadata.mjs';
import { createReadPhase } from './read-phase.mjs';
import {
  eachFile,
  productManifest,
  projectDigest,
  serviceVersionPlugin,
  unitDirectory,
  verifyToolchain,
} from './dual-inputs.mjs';
import { productInput } from '../../apps/server/src/product-input.mjs';

export const root = workspaceRoot;
const cache = resolve('.cache/build-modules/v1');
const require = createRequire(import.meta.url);
const { globSync } = createRequire(require.resolve('vite/package.json'))(
  'tinyglobby',
);
const hash = (value) => createHash('sha256').update(value).digest('hex');
const compressedNodeUnits = new Set([
  'platform-server',
  'game-pokemon-encounters-bot',
]);
const posix = (value) => value.replaceAll('\\', '/');

/** Metadata diagrams belong to their game's frozen resource unit. */
export async function introductionResourceInputs(item, workspace = root) {
  const prefix = `assets/games/${item.id}/`;
  const assetRoot = resolve(workspace, 'assets/games', item.id);
  const introductions = [
    item.introduction,
    ...(item.variants ?? []).map((variant) => variant.introduction),
  ];
  const files = new Set();
  for (const introduction of introductions) {
    for (const step of introduction?.steps ?? []) {
      const path = step.illustration;
      if (path === undefined) continue;
      if (
        typeof path !== 'string' ||
        !path.startsWith(prefix) ||
        !/^assets\/games\/[a-z][a-z0-9-]*\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:svg|png|jpg|jpeg|webp|gif)$/.test(
          path,
        )
      )
        throw new Error('Invalid introduction illustration: ' + path);
      const file = resolve(workspace, path);
      const info = await lstat(file);
      if (!info.isFile() || info.isSymbolicLink())
        throw new Error(
          'Introduction illustration must be a regular image: ' + path,
        );
      if (
        !posix(await realpath(file)).startsWith(
          posix(await realpath(assetRoot)) + '/',
        )
      )
        throw new Error(
          'Introduction illustration escapes game assets: ' + path,
        );
      files.add(path);
    }
  }
  return [...files].sort();
}
const external = [
  'react',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
  'react-dom',
  'react-dom/client',
  '@tablemax/web-host',
  '@tablemax/web-host/platform',
];
const runtimeNames = {
  react: 'react',
  'react/jsx-runtime': 'jsx-runtime',
  'react/jsx-dev-runtime': 'jsx-dev-runtime',
  'react-dom': 'react-dom',
  'react-dom/client': 'react-dom-client',
  '@tablemax/web-host': 'web-host',
  '@tablemax/web-host/platform': 'web-host',
};
const runtimePaths = Object.fromEntries(
  external.map((id) => [id, `/runtime/v1/${runtimeNames[id]}.js`]),
);
export function assertGameImport(gameId, file, request) {
  const location = posix(relative(root, file));
  if (
    !location.startsWith(`games/${gameId}/`) &&
    !location.startsWith(`assets/games/${gameId}/`)
  )
    return;
  const reason = dependencyViolation(file, request, root);
  if (reason)
    throw new Error(
      `Private or cross-game import rejected: ${location} -> ${request} (${reason})`,
    );
}
export async function json(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}
export async function inventory(
  directory,
  phase = createReadPhase('inventory'),
  parallel = false,
) {
  const records = [];
  const files = [];
  async function visit(folder) {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      if (entry.isSymbolicLink())
        throw new Error('Linked output rejected: ' + entry.name);
      const file = join(folder, entry.name);
      if (entry.isDirectory()) await visit(file);
      else if (entry.isFile()) files.push(file);
      else throw Error('Special output rejected: ' + file);
    }
  }
  await visit(directory);
  await eachFile(files, parallel, async (file) => {
    records.push({
      path: posix(relative(directory, file)),
      bytes: parallel
        ? (await phase.read(file)).length
        : (await stat(file)).size,
      sha256: await phase.sha(file),
    });
  });
  return records.sort((a, b) => a.path.localeCompare(b.path, 'en'));
}
// Node can reject a Windows cache-directory rename that the native move accepts.
async function renameCache(from, to, taskCache = cache) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await rename(from, to);
      return;
    } catch (error) {
      if (
        process.platform !== 'win32' ||
        !['EPERM', 'EBUSY'].includes(error.code) ||
        attempt >= 5
      ) {
        if (process.platform === 'win32' && error.code === 'EPERM') {
          const { execute } = await import('./setup-desktop.mjs');
          await execute('powershell.exe', [
            '-NoProfile',
            '-NonInteractive',
            '-File',
            resolve('tools/build/Move-BuildCache.ps1'),
            '-Source',
            resolve(from),
            '-Destination',
            resolve(to),
            '-CacheRoot',
            taskCache,
          ]);
          return;
        }
        throw error;
      }
      await new Promise((resolveWait) =>
        setTimeout(resolveWait, 100 * 2 ** attempt),
      );
    }
  }
}
export async function discover(gameId) {
  const items = [];
  for (const entry of await readdir('games', { withFileTypes: true })) {
    if (gameId && entry.name !== gameId) continue;
    const file = resolve('games', entry.name, 'game-module.json');
    if (!entry.isDirectory()) continue;
    try {
      await access(file);
    } catch {
      continue;
    }
    const item = await json(file);
    if (
      item.schemaVersion !== 1 ||
      item.id !== entry.name ||
      !/^[a-z][a-z0-9-]*$/.test(item.id) ||
      item.catalog.id !== item.id ||
      !compatibleManifest(item)
    )
      throw new Error('Invalid or incompatible module ' + entry.name);
    for (const [part, input] of Object.entries(item.entries))
      if (
        !input.startsWith(`games/${item.id}/`) ||
        input.includes('..') ||
        input.includes('\\') ||
        !['rules', 'bot', 'web'].includes(part)
      )
        throw new Error('Invalid source entry ' + input);
    if (
      item.cover &&
      (!item.cover.startsWith(`assets/games/${item.id}/`) ||
        item.cover.includes('..') ||
        item.cover.includes('\\'))
    )
      throw new Error('Invalid catalog cover');
    if (
      !['rules', 'bot', 'web'].every(
        (part) => typeof item.entries[part] === 'string',
      )
    )
      throw new Error('Incomplete game entries');
    if (typeof item.compatibility.strategyVersion !== 'string')
      throw new Error('Missing strategy compatibility');
    for (const key of [
      'payloadBytes',
      'serviceHeapBytes',
      'desktopHeapBytes',
      'phoneHeapBytes',
      'privateIncrementBytes',
      'workerOldGenerationMiB',
    ])
      if (!Number.isSafeInteger(item.budgets?.[key]) || item.budgets[key] <= 0)
        throw new Error('Game budgets must be declared: ' + item.id);
    items.push(item);
  }
  return items.sort((a, b) => a.order - b.order);
}
export async function lock(name, operation) {
  await mkdir(cache, { recursive: true });
  if (name !== 'build-cache-maintenance') {
    try {
      await access(join(cache, hash('build-cache-maintenance') + '.lock'));
      throw new Error('Build cache maintenance busy');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  const path = join(cache, hash(name) + '.lock');
  let handle;
  try {
    handle = await open(path, 'wx');
  } catch (error) {
    if (error.code === 'EEXIST')
      throw new Error('Build unit busy: ' + name, { cause: error });
    throw error;
  }
  try {
    await handle.writeFile(JSON.stringify({ pid: process.pid, name }));
    return await operation();
  } finally {
    await handle.close();
    await rm(path);
  }
}
function parseImports(file, source, dual) {
  // The full syntax tree is used only for type-only import clauses and
  // import.meta.glob. Keep parsing escapes, comments between keywords and
  // all potential glob references. preProcessFile still runs on every source.
  const syntax =
    !dual || /\bimport\s*(?:type\b|\/)|glob|\\u/.test(source)
      ? ts.createSourceFile(file, source, ts.ScriptTarget.Latest, !dual)
      : undefined;
  const { importedFiles } = ts.preProcessFile(source, true, true);
  const typeOnly = new Set(
    (syntax?.statements ?? [])
      .filter(
        (node) => ts.isImportDeclaration(node) && node.importClause?.isTypeOnly,
      )
      .map((node) => node.moduleSpecifier.text),
  );
  const requests = importedFiles
    .map((item) => item.fileName)
    .filter((item) => !typeOnly.has(item));
  for (const match of source.matchAll(
    /(?:@import\s+|url\()\s*['"]?([^'"\s)]+)['"]?/g,
  ))
    if (!match[1].startsWith('data:') && !match[1].startsWith('#'))
      requests.push(match[1]);

  const calls = [];
  const scan = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'glob' &&
      ts.isMetaProperty(node.expression.expression)
    )
      calls.push(node);
    ts.forEachChild(node, scan);
  };
  if (syntax) scan(syntax);

  return { importedFiles, requests, calls };
}

async function resolveImport(request, file, options) {
  const resolved = ts.resolveModuleName(request, file, options, ts.sys)
    .resolvedModule?.resolvedFileName;
  const paths = [];
  if (resolved && !resolved.includes('node_modules')) paths.push(resolved);
  // A declaration and the literal runtime file can both be inputs.
  if (request.startsWith('.')) {
    const literal = resolve(dirname(file), request.split('?')[0]);
    if (literal !== resolved) {
      try {
        if ((await stat(literal)).isFile()) paths.push(literal);
      } catch (error) {
        if (!['ENOENT', 'ENOTDIR', 'EINVAL'].includes(error.code)) throw error;
      }
    }
  }
  return paths;
}

// Track source imports, type-only dependencies, CSS and each newly expanded glob.
export async function inputsFor(unit, phase = createReadPhase('inputs')) {
  if (unit.dual) await verifyToolchain(phase);
  if (unit.kind === 'runtime')
    return {
      ...(unit.dual ? { profile: 'dual-v2' } : {}),
      ...(await nodeRuntimeInputs({
        version: nodeVersion,
        archiveSha256: nodeTarget('win32-x64').sha256,
        read: (path) => phase.read(path),
      })),
    };
  const files = new Set(),
    globs = [];
  if (unit.resourceDiscovery) {
    const discovery = unit.resourceDiscovery;
    const matches = await resourceDirectoryMatches(discovery);
    if (JSON.stringify(matches) !== JSON.stringify(discovery.matches))
      throw new Error('Game media changed during unit discovery: ' + unit.id);
    globs.push({ ...discovery, matches });
  }
  const options = {
    ...ts.convertCompilerOptionsFromJson(
      (await phase.json('tsconfig.json')).compilerOptions,
      root,
    ).options,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    resolveJsonModule: true,
  };
  async function visit(file) {
    file = resolve(file);
    if (files.has(file)) return;
    files.add(file);
    if (!/\.(tsx?|jsx?|mjs|css)$/.test(file)) {
      // The hashing pass below reads all other non-source inputs.
      if (unit.module && ['node', 'web'].includes(unit.kind) && mediaFile(file))
        await access(file);
      return;
    }
    let source = (await phase.read(file)).toString('utf8');
    if (
      unit.dual &&
      unit.id === 'platform-box' &&
      file === resolve(root, 'apps/web/src/game-clients/introduction-source.ts')
    )
      source = productionIllustrations;
    if (
      unit.id === 'platform-box' &&
      file.endsWith('game-clients' + require('node:path').sep + 'registry.ts')
    )
      source = removeDevelopmentClients(source);
    if (
      unit.id === 'platform-box' &&
      file.endsWith('game-clients' + require('node:path').sep + 'details.ts')
    )
      source = removeDevelopmentDetails(source);
    if (
      unit.id === 'platform-box' &&
      file.endsWith('catalog.ts') &&
      file.includes('apps' + require('node:path').sep + 'web')
    )
      return;
    const { importedFiles, requests, calls } = phase.parse(file, source, () =>
      parseImports(file, source, unit.dual),
    );
    if (unit.module && ['node', 'web'].includes(unit.kind)) {
      for (const item of importedFiles)
        assertGameImport(unit.module.id, file, item.fileName);
    }
    for (const item of importedFiles) {
      const reason = dependencyViolation(file, item.fileName, root);
      if (reason) throw new Error(`${reason}: ${file} -> ${item.fileName}`);
    }
    for (const request of requests) {
      // Only omit the dispatcher's own edges. Imports from a consumer
      // always win, including direct reads of a formerly optional recipe.
      if (
        unit.dual &&
        file === resolve(root, 'tools/build/module-build.mjs') &&
        ((request === './setup-desktop.mjs' && unit.kind !== 'native') ||
          (request === './service-brotli.mjs' &&
            !compressedNodeUnits.has(unit.id)) ||
          (request === './godot-web.mjs' && unit.id !== 'platform-runtime') ||
          (request === './retry-chunks.mjs' &&
            !(unit.kind === 'web' && unit.module)) ||
          (request === './node-runtime-inputs.mjs' && unit.kind !== 'runtime'))
      )
        continue;
      if (
        request.startsWith('node:') ||
        (external.includes(request) && unit.id !== 'platform-runtime')
      )
        continue;
      const targets = await phase.resolveImport(file, request, () =>
        resolveImport(request, file, options),
      );
      if (
        unit.dual &&
        targets.includes(resolve(root, 'package.json')) &&
        file !== resolve(root, 'apps/server/src/data-compatibility.ts')
      ) {
        throw Error('Undeclared root manifest import: ' + file);
      }
      for (const target of targets) await visit(target);
    }
    for (const call of calls) {
      const argument = call.arguments[0];
      const literals =
        argument && ts.isArrayLiteralExpression(argument)
          ? argument.elements
          : [argument];
      if (
        !literals.length ||
        literals.some((item) => !item || !ts.isStringLiteralLike(item))
      )
        throw new Error('Glob must use literal strings: ' + file);
      const patterns = literals.map((item) => {
        const value = item.text,
          negative = value.startsWith('!'),
          pattern = negative ? value.slice(1) : value;
        return (
          (negative ? '!' : '') +
          posix(
            resolve(
              pattern.startsWith('/')
                ? unit.id === 'platform-box'
                  ? resolve('apps/web')
                  : root
                : dirname(file),
              pattern.startsWith('/') ? pattern.slice(1) : pattern,
            ),
          )
        );
      });
      const matches = globSync(patterns, {
        absolute: true,
        onlyFiles: true,
      }).sort();
      globs.push({
        patterns: patterns.map((pattern) =>
          pattern.startsWith('!')
            ? '!' + posix(relative(root, pattern.slice(1)))
            : posix(relative(root, pattern)),
        ),
        matches: matches.map((file) => posix(relative(root, file))),
      });
      for (const matchFile of matches) await visit(matchFile);
    }
  }
  for (const file of unit.inputs) {
    // webBuild sets configFile:false. The local preview config imports
    // the whole Godot pipeline, which is built by platform-runtime.
    if (
      unit.dual &&
      unit.id === 'platform-box' &&
      file === 'apps/web/vite.config.ts'
    )
      continue;
    await visit(file);
  }
  for (const file of unit.resourceManifests ?? []) await visit(file);
  if (compressedNodeUnits.has(unit.id))
    await visit('tools/build/service-brotli.mjs');
  if (unit.kind === 'metadata')
    await visit('packages/game-sdk/src/metadata.mjs');
  if (unit.id === 'platform-runtime') {
    await visit('tools/build/godot-web.mjs');
    await visit('tools/build/scene-worker.js');
  }
  if (
    unit.kind === 'resources' &&
    unit.inputs.some((file) => file.endsWith('.pck'))
  )
    await visit('tools/build/pack-table.mjs');
  for (const file of [
    'pnpm-lock.yaml',
    '.node-version',
    'package.json',
    'tsconfig.json',
    ...(!unit.dual || unit.kind === 'native'
      ? ['global.json', 'tools/build/setup-desktop.mjs']
      : []),
    'tools/build/module-build.mjs',
    'tools/build/game-resources.mjs',
    'tools/build/dependency-boundaries.mjs',
    'tools/build/resource-policy.mjs',
    ...(!unit.dual ? ['tools/build/Move-BuildCache.ps1'] : []),
    'packages/game-sdk/src/index.ts',
    'packages/protocol/src/index.ts',
    'packages/web-host/src/types.ts',
  ])
    await visit(file);
  if (unit.id === 'platform-native') {
    for (const file of globSync(
      [
        'apps/desktop/native/**/*',
        'apps/desktop/installation-runtime/**/*.cs',
        'assets/platform/app-icon.ico',
      ],
      { onlyFiles: true, ignore: ['**/bin/**', '**/obj/**'] },
    ))
      await visit(file);
  }
  const entries = [];
  for (const file of [...files].sort()) {
    if (unit.dual && file === resolve(root, 'package.json')) {
      entries.push({
        path: 'package.json',
        projection: productManifest,
        sha256: await projectDigest(phase),
      });
      continue;
    }
    entries.push({
      path: posix(relative(root, file)),
      sha256:
        ['web', 'node'].includes(unit.kind) && unit.module && mediaFile(file)
          ? 'resource-independent'
          : await phase.sha(file),
    });
  }
  return {
    ...(unit.dual ? { profile: 'dual-v2' } : {}),
    files: entries,
    mediaPaths: [...files]
      .filter(mediaFile)
      .map((file) => posix(relative(root, file)))
      .sort(),
    globs,
    compatibility: unit.module?.compatibility,
    toolchain: {
      node: process.versions.node,
      platform: process.platform,
      architecture: process.arch,
      repository: unit.id === 'platform-native' ? root : undefined,
    },
  };
}
export async function validateCached(
  directory,
  phase = createReadPhase('cache-verification'),
) {
  const manifest = await phase.json(join(directory, 'manifest.json'));
  if (
    manifest.schemaVersion !== 1 ||
    hash(JSON.stringify(manifest.inputs)) !== manifest.fingerprint ||
    !directory.endsWith(manifest.fingerprint)
  )
    throw new Error('Invalid cache manifest: ' + directory);
  if (
    JSON.stringify(
      await inventory(
        join(directory, 'files'),
        phase,
        manifest.inputs.profile === 'dual-v2',
      ),
    ) !== JSON.stringify(manifest.files)
  )
    throw new Error('Corrupt build cache: ' + directory);
  return manifest;
}
export async function validateInputs(
  record,
  phase = createReadPhase('input-verification'),
) {
  const dual = record.inputs.profile === 'dual-v2';
  if (dual) await verifyToolchain(phase);
  await eachFile(record.inputs.files, dual, async (file) => {
    if (
      file.projection !== undefined ||
      (dual && file.path === 'package.json')
    ) {
      if (
        !dual ||
        file.projection !== productManifest ||
        file.path !== 'package.json' ||
        file.sha256 !== (await projectDigest(phase))
      )
        throw Error('Projected inputs changed before snapshot: ' + record.id);
      return;
    }
    if (
      file.sha256 !== 'resource-independent' &&
      (await phase.sha(resolve(root, file.path))) !== file.sha256
    )
      throw new Error('Inputs changed before snapshot: ' + record.id);
  });
  for (const item of record.inputs.globs) {
    const matches = item.mediaNamespace
      ? await resourceDirectoryMatches(item)
      : globSync(
          (item.patterns ?? [item.pattern]).map((pattern) =>
            pattern.startsWith('!')
              ? '!' + posix(resolve(root, pattern.slice(1)))
              : posix(resolve(root, pattern)),
          ),
          {
            absolute: true,
            onlyFiles: true,
          },
        )
          .sort()
          .map((file) => posix(relative(root, file)));
    if (JSON.stringify(matches) !== JSON.stringify(item.matches))
      throw new Error('Glob changed before snapshot: ' + record.id);
  }
}
const productionIllustrations = 'export const commonSourceIllustrations = {};';
const catalogPlugin = {
  name: 'assembled-catalog',
  enforce: 'pre',
  transform(code, id) {
    if (posix(id).endsWith('/apps/web/src/catalog.ts'))
      return `const response=await fetch('/catalog.json');if(!response.ok)throw new Error('Game catalog unavailable');export const moduleCatalog=await response.json();export const moduleFor=id=>moduleCatalog.find(item=>item.id===id);`;
    if (posix(id).endsWith('/apps/web/src/game-clients/registry.ts'))
      return removeDevelopmentClients(code);
    if (posix(id).endsWith('/apps/web/src/game-clients/details.ts'))
      return removeDevelopmentDetails(code);
    if (posix(id).endsWith('/apps/web/src/game-clients/introduction-source.ts'))
      return productionIllustrations;
  },
};
// Discovery and Vite must see the same source. Replace only the designated
// top-level declaration, even when it contains several development globs.
function removeDevelopmentMap(code, next) {
  const file = ts.createSourceFile('client.ts', code, ts.ScriptTarget.Latest);
  const declares = (node, name) =>
    node &&
    ts.isVariableStatement(node) &&
    (node.declarationList.flags & ts.NodeFlags.Const) !== 0 &&
    node.declarationList.declarations.length === 1 &&
    node.declarationList.declarations[0].name.getText(file) === name;
  const index = file.statements.findIndex((node) =>
    declares(node, 'development'),
  );
  if (index === -1 || !declares(file.statements[index + 1], next))
    throw new Error('Missing development map boundary before ' + next);
  const declaration = file.statements[index];
  return (
    code.slice(0, declaration.getStart(file)) +
    'const development={};' +
    code.slice(declaration.end)
  );
}
export const removeDevelopmentDetails = (code) =>
  removeDevelopmentMap(code, 'cached');
export const removeDevelopmentClients = (code) =>
  removeDevelopmentMap(code, 'loaded');
async function webBuild(unit, out) {
  const [{ build: vite }, { default: react }] = await Promise.all([
    import('vite'),
    import('@vitejs/plugin-react'),
  ]);
  const webRequire = createRequire(resolve('apps/web/package.json'));
  const aliases =
    unit.id === 'platform-runtime'
      ? external
          .filter((id) => !id.startsWith('@tablemax/web-host'))
          .map((id) => ({
            find: new RegExp('^' + id.replaceAll('/', '\\/') + '$'),
            replacement: webRequire.resolve(id),
          }))
      : [];
  const shared = {
    configFile: false,
    plugins: [
      react(),
      ...(unit.id === 'platform-runtime' ? [godotWebPlugin('')] : []),
      ...(unit.module ? [gameResourcesPlugin(root), retryChunks()] : []),
      ...(unit.id === 'platform-box' ? [catalogPlugin] : []),
    ],
    resolve: { alias: aliases },
    logLevel: 'warn',
    base: './',
    build: {
      outDir: out,
      emptyOutDir: true,
      target: ['chrome110', 'safari16'],
      assetsInlineLimit: 0,
      manifest: true,
      cssCodeSplit: true,
      rolldownOptions: {
        external: unit.id === 'platform-runtime' ? [] : external,
        preserveEntrySignatures: 'strict',
        output: {
          paths: runtimePaths,
          ...(unit.module ? { assetFileNames: '[name]-[hash][extname]' } : {}),
        },
      },
    },
  };
  if (unit.id === 'platform-box')
    return vite({ ...shared, base: '/', root: resolve('apps/web') });
  const entry =
    unit.id === 'platform-runtime'
      ? Object.fromEntries(
          Object.entries(runtimeNames)
            .filter(([id]) => id !== '@tablemax/web-host/platform')
            .map(([id, name]) => [
              name,
              id === '@tablemax/web-host'
                ? join(unit.temp, 'entries', 'web-host.ts')
                : join(unit.temp, 'entries', name + '.ts'),
            ]),
        )
      : unit.entry;
  if (unit.id === 'platform-runtime') {
    await mkdir(join(unit.temp, 'entries'), { recursive: true });
    await writeFile(
      join(unit.temp, 'entries', 'web-host.ts'),
      `export * from ${JSON.stringify(resolve('packages/web-host/src/index.tsx').replaceAll('\\', '/'))};export * from ${JSON.stringify(resolve('packages/web-host/src/platform.ts').replaceAll('\\', '/'))};`,
    );
    for (const [id, name] of Object.entries(runtimeNames))
      if (!id.startsWith('@tablemax/web-host')) {
        const names = Object.keys(webRequire(id)).filter(
          (key) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) && key !== 'default',
        );
        await writeFile(
          join(unit.temp, 'entries', name + '.ts'),
          `import runtime from '${id}';export const {${names.join(',')}}=runtime;${id === 'react' ? 'export default runtime;' : ''}`,
        );
      }
  }
  shared.build.rolldownOptions.input = entry;
  shared.build.rolldownOptions.output.entryFileNames =
    unit.id === 'platform-runtime' ? '[name].js' : 'entry.js';
  return vite({ ...shared, root });
}
async function compile(unit, out, version) {
  if (unit.kind === 'resources') {
    for (const file of unit.inputs) {
      const target = join(
        out,
        posix(
          relative(
            resolve(unit.resourceRoot ?? `assets/games/${unit.module.id}`),
            resolve(file),
          ),
        ),
      );
      await mkdir(dirname(target), { recursive: true });
      await copyFile(resolve(file), target);
    }
    return;
  }
  if (unit.kind === 'web') return webBuild(unit, out);
  if (unit.kind === 'node') {
    const { build: esbuild } = await import('esbuild');
    const result = await esbuild({
      entryPoints: [unit.entry],
      outfile: join(out, unit.output),
      bundle: true,
      minify: true,
      platform: 'node',
      format: 'cjs',
      target: 'node22',
      ...(unit.dual ? { plugins: [serviceVersionPlugin(version)] } : {}),
      metafile: true,
      logLevel: 'warning',
    });
    if (compressedNodeUnits.has(unit.id))
      await packService(join(out, unit.output));
    return result;
  }
  if (unit.kind === 'metadata') {
    const item = unit.module;
    if (
      JSON.stringify(
        await json(resolve('games', item.id, 'game-module.json')),
      ) !== JSON.stringify(item)
    )
      throw new Error('Module descriptor changed during build: ' + item.id);
    await writeFile(
      join(out, 'details.json'),
      JSON.stringify(projectGameDetails(item), null, 2) + '\n',
    );
    if (item.cover)
      await copyFile(resolve(item.cover), join(out, 'cover.webp'));
    return;
  }
  if (unit.kind === 'runtime') {
    const { prepareDesktop, nodeRuntime } = await import('./setup-desktop.mjs');
    await lock('desktop-tools', prepareDesktop);
    for (const file of ['node.exe', 'LICENSE'])
      await copyFile(
        join(nodeRuntime, file),
        join(out, file === 'LICENSE' ? 'Node-LICENSE.txt' : file),
      );
    return;
  }
  if (unit.kind === 'native') {
    const { prepareDesktop } = await import('./setup-desktop.mjs');
    await lock('desktop-tools', async () => {
      const runDotnet = await prepareDesktop();
      const intermediate = join(unit.temp, 'obj') + '/';
      const application = await applicationVersion();
      await runDotnet([
        'build',
        resolve('apps/desktop/native/TableMax.csproj'),
        '--configuration',
        'Release',
        '--source',
        resolve('.cache/nuget-downloads'),
        '-p:RestoreLockedMode=true',
        '-p:IncludeSourceRevisionInInformationalVersion=false',
        `-p:Version=${application.releaseVersion}`,
        `-p:AssemblyVersion=${application.buildVersion}`,
        `-p:FileVersion=${application.buildVersion}`,
        `-p:OutputPath=${out}/`,
        `-p:BaseIntermediateOutputPath=${intermediate}`,
      ]);
      for (const file of ['LICENSE.txt', 'NOTICE.txt'])
        await copyFile(
          resolve('.cache/nuget/microsoft.web.webview2/1.0.4258.31', file),
          join(out, 'WebView2-' + file),
        );
      const loader = join(out, 'runtimes/win-x64/native/WebView2Loader.dll');
      await copyFile(loader, join(out, 'WebView2Loader.dll'));
      const keep = new Set([
        'TableMax.exe',
        'TableMax.exe.config',
        'Microsoft.Web.WebView2.Core.dll',
        'Microsoft.Web.WebView2.WinForms.dll',
        'WebView2Loader.dll',
        'WebView2-LICENSE.txt',
        'WebView2-NOTICE.txt',
      ]);
      for (const item of await readdir(out))
        if (!keep.has(item))
          await rm(join(out, item), { recursive: true, force: true });
    });
  }
}
export async function buildUnit(
  unit,
  full = false,
  { inputPhase = createReadPhase('build-inputs'), cacheRoot = cache } = {},
) {
  if (!/^[a-z][a-z0-9-]*$/.test(unit.id))
    throw new Error('Invalid build unit id');
  const taskCache = resolve(cacheRoot);
  if (taskCache !== cache) {
    const tmp = resolve('tmp'),
      base = resolve(process.env.TABLEMAX_TASK_TMP ?? tmp);
    const taskId = relative(tmp, base);
    if (
      (taskId && !/^[a-z0-9][a-z0-9-]{0,95}$/.test(taskId)) ||
      !/^efficiency-build-[A-Za-z0-9]{6}(?:\/|$)/.test(
        posix(relative(base, taskCache)),
      )
    )
      throw new Error(
        'Isolated cache must remain inside an efficiency-build fixture',
      );
    for (let ancestor = taskCache; ; ancestor = dirname(ancestor)) {
      try {
        const item = await lstat(ancestor);
        if (!item.isDirectory() || item.isSymbolicLink())
          throw new Error('Linked isolated cache ancestor rejected');
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      if (ancestor === resolve('tmp')) break;
    }
  }
  const totalStarted = performance.now();
  const inputs = await inputsFor(unit, inputPhase),
    fingerprint = hash(JSON.stringify(inputs)),
    directory = join(taskCache, unitDirectory(unit.id, unit.dual), fingerprint);
  const timings = {
    inputMs: performance.now() - totalStarted,
    cacheVerificationMs: 0,
    compileMs: 0,
    postInputVerificationMs: 0,
    outputInventoryMs: 0,
    publishMs: 0,
  };
  const complete = (manifest, cached) => ({
    ...manifest,
    directory,
    cached,
    originalBuildDurationMs: manifest.durationMs,
    currentDurationMs: performance.now() - totalStarted,
    timings,
  });
  return lock(unit.id, async () => {
    const cacheStarted = performance.now();
    if (!full)
      try {
        const manifest = await validateCached(directory);
        if (manifest.id !== unit.id || manifest.fingerprint !== fingerprint)
          throw new Error('Cache identity mismatch: ' + unit.id);
        timings.cacheVerificationMs = performance.now() - cacheStarted;
        return complete(manifest, true);
      } catch {
        /* Continue independently. */
      }
    timings.cacheVerificationMs = performance.now() - cacheStarted;
    const temp = join(
      taskCache,
      'work',
      unit.id + '-' + process.pid + '-' + Date.now(),
    );
    if (!resolve(temp).startsWith(taskCache + require('node:path').sep))
      throw new Error('Temporary output outside build cache');
    await mkdir(join(temp, 'files'), { recursive: true });
    unit.temp = temp;
    const started = performance.now();
    try {
      const compileStarted = performance.now();
      await compile(
        unit,
        join(temp, 'files'),
        unit.dual && unit.kind === 'node'
          ? productInput(await inputPhase.read('package.json')).version
          : undefined,
      );
      timings.compileMs = performance.now() - compileStarted;
      await rm(join(temp, 'files', '.vite'), { recursive: true, force: true });
      const verificationStarted = performance.now();
      if (hash(JSON.stringify(await inputsFor(unit))) !== fingerprint)
        throw new Error('Inputs changed during build: ' + unit.id);
      timings.postInputVerificationMs = performance.now() - verificationStarted;
      const inventoryStarted = performance.now();
      const files = await inventory(join(temp, 'files'));
      timings.outputInventoryMs = performance.now() - inventoryStarted;
      const manifest = {
        schemaVersion: 1,
        id: unit.id,
        compatibility: unit.module?.compatibility,
        fingerprint,
        inputs,
        files,
        durationMs: Math.round(performance.now() - started),
      };
      const publishStarted = performance.now();
      await writeFile(
        join(temp, 'manifest.json'),
        JSON.stringify(manifest, null, 2) + '\n',
      );
      await mkdir(dirname(directory), { recursive: true });
      // A successful forced rebuild replaces the same key only after validation.
      const previous = directory + '.previous-' + process.pid;
      try {
        await renameCache(directory, previous, taskCache);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      try {
        await renameCache(temp, directory, taskCache);
      } catch (error) {
        try {
          await renameCache(previous, directory, taskCache);
        } catch {
          /* No previous cache. */
        }
        throw error;
      }
      await rm(previous, { recursive: true, force: true });
      timings.publishMs = performance.now() - publishStarted;
      return complete(manifest, false);
    } catch (error) {
      await rm(temp, { recursive: true, force: true });
      throw error;
    }
  });
}
export async function unitsFor(
  modules,
  phase = createReadPhase('unit-discovery'),
  { production = false, dual = false } = {},
) {
  const units = [
    {
      id: 'platform-runtime',
      kind: 'web',
      inputs: [
        'packages/web-host/src/index.tsx',
        'packages/web-host/src/platform.ts',
      ],
    },
    {
      id: 'platform-box',
      kind: 'web',
      inputs: [
        'apps/web/src/main.tsx',
        'apps/web/index.html',
        'apps/web/vite.config.ts',
      ],
    },
    {
      id: 'platform-server',
      kind: 'node',
      entry: 'apps/server/src/entry.ts',
      output: 'server.cjs',
      inputs: ['apps/server/src/entry.ts'],
    },
    {
      id: 'platform-worker',
      kind: 'node',
      entry: 'apps/server/src/bot-worker.ts',
      output: 'bot-worker.cjs',
      inputs: ['apps/server/src/bot-worker.ts'],
    },
    {
      id: 'platform-node',
      kind: 'runtime',
      inputs: ['tools/build/setup-desktop.mjs'],
    },
    {
      id: 'platform-native',
      kind: 'native',
      inputs: [
        'apps/desktop/native/TableMax.csproj',
        'packages/protocol/src/default-service-port.json',
        'build-version.json',
        'tools/shared/application-version.mjs',
      ],
    },
  ];
  for (const item of modules) {
    for (const part of ['rules', 'bot', 'web'])
      units.push({
        id: `game-${item.id}-${part}`,
        kind: part === 'web' ? 'web' : 'node',
        entry: item.entries[part],
        output: `${item.id}.cjs`,
        module: item,
        inputs: [item.entries[part], `games/${item.id}/package.json`],
      });
    units.push({
      id: `game-${item.id}-metadata`,
      kind: 'metadata',
      module: item,
      inputs: [
        `games/${item.id}/game-module.json`,
        ...(item.cover ? [item.cover] : []),
      ],
    });
  }
  for (const item of modules) {
    const web = units.find((unit) => unit.id === `game-${item.id}-web`);
    const media = [
      ...new Set([
        ...(await inputsFor(dual ? { ...web, dual } : web, phase)).mediaPaths,
        ...(await introductionResourceInputs(item)),
      ]),
    ];
    units.push(
      ...(await gameResourceUnits(item, media, root, {
        includeUnreferenced: !production,
      })),
    );
  }
  return units;
}

async function resourceDirectoryMatches(discovery) {
  const workspace = resolve(root, discovery.workspace);
  return (await discoverGameMedia({ id: discovery.mediaNamespace }, workspace))
    .map((path) => posix(relative(root, resolve(workspace, path))))
    .filter(
      (path) =>
        resourcePart(path, discovery.mediaNamespace, workspace) ===
        discovery.part,
    )
    .sort();
}

function resourcePart(file, gameId, workspace) {
  const path = posix(
    relative(resolve(workspace, 'assets/games', gameId), resolve(root, file)),
  );
  return path.split('/').slice(0, -1).includes('expansion')
    ? 'variant'
    : 'common';
}

/** Resource units share production discovery with isolated future-module fixtures. */
export async function gameResourceUnits(
  item,
  importedMedia = [],
  workspace = root,
  { includeUnreferenced = true } = {},
) {
  const namespace = resolve(workspace, 'assets/games', item.id);
  const discovered = (await discoverGameMedia(item, workspace)).map((path) =>
    posix(relative(root, resolve(workspace, path))),
  );
  const media = [
    ...new Set([...importedMedia, ...(includeUnreferenced ? discovered : [])]),
  ].sort();
  for (const file of media) {
    const location = relative(namespace, resolve(root, file));
    if (
      isAbsolute(location) ||
      location === '..' ||
      location.startsWith('..\\') ||
      location.startsWith('../')
    )
      throw new Error('Resource belongs to another game: ' + file);
  }
  const parts = [];
  for (const part of ['common', 'variant']) {
    const inputs = media.filter(
      (path) => resourcePart(path, item.id, workspace) === part,
    );
    if (inputs.length) {
      const resourceManifests = await validateResourcePolicies(
        inputs,
        namespace,
        root,
      );
      const packs = inputs.filter((file) => file.endsWith('.pck'));
      if (packs.length) {
        if (
          packs.length !== 1 ||
          resolve(root, packs[0]) !== resolve(namespace, 'table.pck')
        )
          throw new Error('Expected one verified table.pck for ' + item.id);
        const validated = await verifyScenePack(workspace, item.id);
        resourceManifests.push(
          ...validated.map((file) => posix(relative(root, file))),
        );
      }
      parts.push({
        id: `game-${item.id}-resources-${part}`,
        kind: 'resources',
        module: item,
        inputs,
        resourceManifests,
        resourceRoot: posix(relative(root, namespace)),
        ...(includeUnreferenced
          ? {
              resourceDiscovery: {
                mediaNamespace: item.id,
                workspace: posix(relative(root, resolve(workspace))) || '.',
                part,
                matches: discovered.filter(
                  (path) => resourcePart(path, item.id, workspace) === part,
                ),
              },
            }
          : {}),
      });
    }
  }
  return parts;
}
