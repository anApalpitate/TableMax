import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { dirname, posix, relative, resolve } from 'node:path';
import ts from 'typescript';
import { workingChanges } from './git-changes.mjs';
import {
  boundedLines,
  validateByteBudget,
} from '../../maintenance/markdown-source.mjs';
import {
  isDirectExecution,
  assertWorkspaceRoot,
} from '../../shared/workspace-root.mjs';
import { digest, fileRecord, localFile } from './evidence.mjs';
import { validateOwnedChanges } from './plan.mjs';
import { verificationScopes } from '../registry/index.mjs';
import {
  allowsScope,
  parseScope,
  presetCandidates,
  registeredScopes,
} from './scopes.mjs';

const pathsOf = (file) => file.replaceAll('\\', '/');
const source = /\.(?:[cm]?[jt]sx?|css)$/i;
const limitations =
  'Static imports and declared files only. Review dynamic loads, assets, product checks and unknowns. No tests executed or evidence reused.';

// A quoted example or comment is not an import. Parse only files with
// possible computed loads; keep malformed syntax in the manual review set.
function hasDynamicLoad(file, text) {
  if (
    !/\b(?:import|require)\s*(?:\(\s*(?:[^'"\s]|['"][^'"]*['"]\s*[^),\s])|\/\*|\.\s*meta\s*\.\s*glob)/.test(
      text,
    )
  )
    return false;
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const target = node.expression;
      if (
        target.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(target) && target.text === 'require')
      ) {
        if (!node.arguments.length || !ts.isStringLiteral(node.arguments[0]))
          return true;
      } else if (
        ts.isPropertyAccessExpression(target) &&
        ts.isMetaProperty(target.expression) &&
        target.name.text.startsWith('glob')
      )
        return true;
    }
    return ts.forEachChild(node, visit);
  }
  return tree.parseDiagnostics.length > 0 || Boolean(visit(tree));
}

// Repeated in-process plans often ask about different consumers of the same
// tree. Re-read every file and only reuse parsing of identical bytes. Module
// resolution, deleted inputs, aliases and scope authorization stay per plan.
const parsedSources = new Map();
function moduleRequests(file, text) {
  const hash = digest(text);
  const previous = parsedSources.get(file);
  if (previous?.hash === hash) return previous;
  const requests = new Set(
    file.endsWith('.css')
      ? []
      : ts
          .preProcessFile(text, true, true)
          .importedFiles.map((entry) => entry.fileName),
  );
  if (file.endsWith('.css'))
    for (const [, path] of text.matchAll(
      /(?:@import\s+|url\(\s*)['"]?([^'"\s)]+)/g,
    ))
      if (!/^(?:[a-z]+:|#|\/)/i.test(path))
        requests.add(path.startsWith('.') ? path : './' + path);
  const result = {
    hash,
    requests,
    dynamic: !file.endsWith('.css') && hasDynamicLoad(file, text),
  };
  if (parsedSources.size >= 2048)
    parsedSources.delete(parsedSources.keys().next().value);
  parsedSources.set(file, result);
  return result;
}

// Build the reverse index in memory, scoped to ordinary source files. Do not
// load application modules, walk dependency links, or create history/indexes.
function indexSources(root, inputs) {
  const inventory = execFileSync(
    'git',
    [
      '--no-optional-locks',
      'ls-files',
      '-z',
      '-co',
      '--exclude-standard',
      '--',
      'apps',
      'packages',
      'games',
      'assets',
      'tools',
    ],
    {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
      maxBuffer: 16 * 1024 * 1024,
    },
  )
    .split('\0')
    .filter(Boolean);
  const files = new Set([...inventory, ...inputs]);
  const edges = new Map(),
    aliases = new Map(),
    uncertain = new Set();
  const link = (target, file) => {
    if (!edges.has(target)) edges.set(target, new Set());
    edges.get(target).add(file);
  };
  // The synchronous scan checks each parent once and every leaf separately.
  // Its cache is local to this advisory read, never a verification fingerprint.
  const folders = new Set();
  function read(file) {
    const path = resolve(root, file),
      folder = dirname(path);
    if (!folders.has(folder)) {
      if (folder !== root) localFile(root, folder);
      folders.add(folder);
    }
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (!stat) return;
    if (!stat.isFile()) throw Error('Expected a regular source file: ' + file);
    return readFileSync(path, 'utf8');
  }
  for (const file of files) {
    if (!/^(?:games|packages|apps)\/[^/]+\/package\.json$/.test(file)) continue;
    const raw = read(file);
    if (raw === undefined) continue;
    const meta = JSON.parse(raw);
    if (!meta.name?.startsWith('@tablemax/')) continue;
    const entries =
      typeof meta.exports === 'string'
        ? { '.': meta.exports }
        : (meta.exports ?? {});
    for (const [suffix, entry] of Object.entries(entries))
      if (typeof entry === 'string') {
        const target = posix.join(posix.dirname(file), entry);
        aliases.set(meta.name + suffix.slice(1), target);
        link(file, target);
      }
  }
  // Resolve relative TS imports against the inventory, including an explicitly
  // declared deletion. This also handles .js imports backed by TypeScript.
  const host = {
    fileExists: (p) => files.has(pathsOf(relative(root, p))),
    readFile: () => undefined,
  };
  const options = {
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    resolveJsonModule: true,
    allowJs: true,
  };
  const cache = ts.createModuleResolutionCache(root, (s) => s, options);
  let scanned = 0;
  for (const file of files) {
    if (!source.test(file)) continue;
    const text = read(file);
    if (text === undefined) continue;
    scanned++;
    const { requests, dynamic } = moduleRequests(file, text);
    if (dynamic) uncertain.add(file);
    for (const request of requests) {
      const spec = request.split('?')[0];
      if (!spec.startsWith('.') && !spec.startsWith('@tablemax/')) continue;
      let target = aliases.get(spec);
      if (spec.startsWith('.')) {
        const literal = posix.join(posix.dirname(file), spec);
        if (files.has(literal)) target = literal;
        else {
          const found = ts.resolveModuleName(
            spec,
            resolve(root, file),
            options,
            host,
            cache,
          ).resolvedModule;
          if (found) target = pathsOf(relative(root, found.resolvedFileName));
        }
      }
      if (target && files.has(target)) {
        link(target, file);
        // A typed consumer reads the declaration while the runtime still
        // loads the JavaScript implementation. Keep both dependency edges.
        if (/\.[cm]?tsx?$/.test(file) && /\.[cm]?js$/.test(target)) {
          const declaration = target.replace(/\.([cm]?)js$/, '.d.$1ts');
          if (files.has(declaration)) link(declaration, file);
        }
      } else uncertain.add(file);
    }
  }
  return { edges, link, uncertain, scanned };
}

// Git discovery is advisory. It can include work owned by another task and
// must never produce an executable plan or automatically expand permission.
export function inspectGitImpact(root, { since, scope, ...options } = {}) {
  if (options.paths?.length || options.changes !== undefined)
    throw Error('Use Git selection without exact paths or --changes');
  const { head, paths, since: base } = workingChanges(root, since);
  if (!paths.length) throw Error('No Git changes to inspect');
  const files = paths.map((path) => {
    if (
      /(^|\/)(?:secrets?|\.env(?:\..*)?|[^/]*\.(?:key|pem|pfx|p12))($|\/)/i.test(
        path,
      )
    )
      throw Error(
        'Private inputs require a separate review; select exact source paths',
      );
    return existsSync(localFile(root, path))
      ? fileRecord(root, path)
      : { path, sha256: null };
  });
  const result = inspectImpact(root, {
    scope,
    changes: { version: 1, files },
    includePlatforms: true,
  });
  const end = workingChanges(root, since);
  if (
    end.head !== head ||
    end.paths.length !== paths.length ||
    end.paths.some((p, i) => paths[i] !== p)
  )
    throw Error('Git selection changed during inspection');
  return { ...result, git: { head, since: base } };
}

export function inspectImpact(
  root,
  { paths = [], changes, scope = 'full', includePlatforms = false },
) {
  root = resolve(root);
  const allowed = parseScope(scope);
  if (changes !== undefined && paths.length)
    throw Error('Choose exact paths or --changes, not both');
  if (changes === undefined && !paths.length)
    throw Error('Specify one or more exact source paths');
  const manifest = validateOwnedChanges(
    root,
    changes === undefined
      ? {
          version: 1,
          files: paths.map((file) => fileRecord(root, file)),
        }
      : changes,
  );
  const result = {
    inputs: manifest.files.map(({ path, sha256 }) => ({
      path: pathsOf(relative(root, localFile(root, path))),
      sha256,
    })),
    scope,
    scanned: 0,
    suggestedScopes: [],
    references: [],
    documents: [],
    consumers: [],
    checks: [],
    manual: [],
    outside: [],
    unknown: [],
    review: [],
    limitations,
  };
  const inputs = [];
  for (const { path, sha256 } of result.inputs) {
    if (!sha256) result.unknown.push(path);
    if (/\.md$/i.test(path)) result.documents.push(path);
    else inputs.push(path);
  }
  const specs = new Set(['docs/reference/validation.md']);
  for (const { path } of result.inputs) {
    const game = path.match(
      /^(?:assets\/|tools\/test\/)?games\/([^/]+)\//,
    )?.[1];
    if (game) specs.add('docs/games/' + game + '/README.md');
    if (path.startsWith('tools/test/'))
      specs.add('tools/test/runner/README.md');
    if (path.startsWith('tools/'))
      specs.add(path.split('/').slice(0, 2).join('/') + '/README.md');
    if (path.startsWith('apps/') || path.startsWith('packages/'))
      specs.add('docs/reference/architecture.md');
    if (path.endsWith('.md')) specs.add('tools/maintenance/README.md');
  }
  result.references = [...specs].filter((file) =>
    existsSync(resolve(root, file)),
  );
  if (!inputs.length) return result;
  const { edges, link, uncertain, scanned } = indexSources(root, inputs);
  result.scanned = scanned;
  const registry = new Map();
  for (const check of presetCandidates(root, { includePlatforms })) {
    registry.set(check.script, check.scopes);
    for (const file of check.inputs.files ?? []) link(file, check.script);
  }
  // C# harnesses and similar explicit readers are selected as obligations
  // only. Their arguments and execution remain under the original scope rules.
  for (const [script, entry] of Object.entries(verificationScopes)) {
    if (entry.reads && existsSync(localFile(root, script)))
      for (const file of entry.reads) link(file, script);
  }
  const seen = new Set(inputs);
  const deleted = new Set(
    result.inputs
      .filter((file) => file.sha256 === null)
      .map((file) => file.path),
  );
  const queue = inputs.map((file) => [file]);
  // Breadth first, with one shortest witness per consumer even on cyclic imports.
  for (const via of queue) {
    const file = via.at(-1);
    if (uncertain.has(file)) result.review.push(file);
    if (via.length > 1) result.consumers.push(file);
    const required = registry.get(file) ?? registeredScopes(file);
    if (required && !deleted.has(file)) {
      const outside = !allowsScope(allowed, required);
      const candidate = { script: file, scopes: required, via };
      if (!registry.has(file) && !file.endsWith('.test.mjs'))
        result.manual.push({ ...candidate, outside });
      else (outside ? result.outside : result.checks).push(candidate);
    } else if (
      /\.test\.[cm]?[jt]sx?$/.test(file) ||
      (!edges.has(file) && via.length === 1)
    )
      result.unknown.push(file);
    for (const consumer of edges.get(file) ?? []) {
      if (!seen.has(consumer)) {
        seen.add(consumer);
        queue.push([...via, consumer]);
      }
    }
  }
  result.unknown = [...new Set(result.unknown)].sort();
  result.suggestedScopes = [
    ...new Set(
      [...result.checks, ...result.outside, ...result.manual].flatMap(
        (c) => c.scopes,
      ),
    ),
  ].sort();
  for (const list of [result.checks, result.outside, result.manual])
    list.sort((a, b) => a.script.localeCompare(b.script));
  validateOwnedChanges(root, manifest);
  return result;
}

export function formatImpact(result, maxBytes = 4096) {
  validateByteBudget(maxBytes);
  const {
    inputs,
    scope,
    consumers,
    checks,
    manual,
    outside,
    unknown,
    review,
    documents,
  } = result;
  return boundedLines(
    [
      limitations,
      `scope=${scope} inputs=${inputs.length} consumers=${consumers.length} checks=${checks.length} outside=${outside.length} manual=${manual.length} unknown=${unknown.length} review=${review.length}`,
      ...(result.git
        ? [
            'GIT ' +
              result.git.head +
              ' + worktree; review ownership before execution',
          ]
        : []),
      ...(result.suggestedScopes.length
        ? [
            'SUGGESTED scopes (including manual/outside): ' +
              result.suggestedScopes.join(','),
          ]
        : []),
      ...unknown.map((path) => 'UNKNOWN ' + path),
      ...review.map((file) => 'REVIEW imports ' + file),
      ...documents.map((path) => 'DOC ' + path),
      ...result.references.map((path) => 'READ ' + path),
      ...manual.map(
        (c) =>
          'MANUAL ' +
          (c.outside ? 'OUTSIDE ' : '') +
          c.scopes.join(',') +
          ' ' +
          c.script,
      ),
      ...outside.map((c) => 'OUTSIDE ' + c.scopes.join(',') + ' ' + c.script),
      ...checks.map((c) => 'CHECK ' + c.scopes.join(',') + ' ' + c.script),
      ...consumers
        .filter(
          (file) =>
            !checks.some((c) => c.script === file) &&
            !manual.some((c) => c.script === file) &&
            !outside.some((c) => c.script === file),
        )
        .map((file) => 'USES ' + file),
    ],
    maxBytes,
    '\nTRUNCATED: use --json for all paths, hashes and dependency chains\n',
  ).text;
}

if (isDirectExecution(import.meta.url)) {
  try {
    assertWorkspaceRoot();
    const args = process.argv.slice(2),
      root = process.cwd(),
      options = { paths: [] };
    if (args.length === 1 && args[0] === '--help') {
      console.log(
        'node tools/test/runner/inspect-impact.mjs [--scope=scope] [--json] <file ... | --changes=owned.json | --git | --since=full-ancestor-sha>\n' +
          limitations,
      );
      process.exit(0);
    }
    let json = false,
      fromGit = false;
    for (const arg of args) {
      if (arg === '--json' && !json) json = true;
      else if (arg === '--git' && !fromGit) fromGit = true;
      else if (arg.startsWith('--since=') && !fromGit) {
        fromGit = true;
        options.since = arg.slice(8);
      } else if (arg.startsWith('--scope=') && options.scope === undefined)
        options.scope = arg.slice(8);
      else if (arg.startsWith('--changes=') && options.changes === undefined)
        options.changes = JSON.parse(
          readFileSync(localFile(root, arg.slice(10)), 'utf8'),
        );
      else if (arg.startsWith('-'))
        throw Error('Unknown or duplicate option: ' + arg);
      else options.paths.push(arg);
    }
    const result = fromGit
      ? inspectGitImpact(root, options)
      : inspectImpact(root, options);
    process.stdout.write(
      json ? JSON.stringify(result) + '\n' : formatImpact(result),
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
