import { posix } from 'node:path';
import ts from 'typescript';

// Keep the literal first import so Vite can still resolve CSS, module
// preloads and chunk hashes. Only a subsequent call after a failed import
// gets a different module-map key. A release shares its new path across
// subsequent imports so the table and guide agree on static dependencies.
const helper = String.raw`const __tmImportRetries = new Map();
function __tmImportAsset(path, first) {
  const cached = __tmImportRetries.get(path);
  if (cached) return cached;
  const url = new URL(path, import.meta.url);
  const part = /^(\/game-packages\/[a-f0-9]{64}\/web\/)(?:~retry-(\d+)\/)?(.+)$/.exec(url.pathname);
  const group = part ? part[1] : '?'+path;
  const n = __tmImportRetries.get(group) || 0;
  if (part && n) url.pathname = part[1] + '~retry-' + (Number(part[2] || 0) + n) + '/' + part[3];
  const result = n ? import(part ? url.href : path + '?tablemax-retry=' + n) : first();
  const pending = result.catch(error => {
    __tmImportRetries.delete(path);
    if ((__tmImportRetries.get(group) || 0) === n) __tmImportRetries.set(group, n + 1);
    throw error;
  });
  __tmImportRetries.set(path, pending);
  return pending;
}
`;

function wrapImports(code, chunk) {
  if (!chunk.dynamicImports.length) return;
  // Match only the bundler's own relative JavaScript chunk names, while
  // hash placeholders are still live. Never turn an arbitrary URL or a
  // variable import into a new request.
  const directory = posix.dirname(chunk.fileName);
  const paths = new Set();
  for (const name of chunk.dynamicImports) {
    if (
      !name.endsWith('.js') ||
      /[:?#\\]/.test(name) ||
      name.split('/').some((part) => !part || part === '.' || part === '..')
    )
      continue;
    const relative = posix.relative(directory, name);
    paths.add(relative.startsWith('../') ? relative : './' + relative);
  }
  if (!paths.size) return;
  const source = ts.createSourceFile(
    'chunk.js',
    code,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.JS,
  );
  const edits = [];
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1
    ) {
      const arg = node.arguments[0];
      if (ts.isStringLiteralLike(arg) && paths.has(arg.text)) {
        edits.push({
          start: node.getStart(source),
          end: node.end,
          literal: arg.getText(source),
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (!edits.length) return;
  if (/\b(?:__tmImportAsset|__tmImportRetries)\b/.test(code))
    throw Error('Conflicting lazy import helper in ' + chunk.fileName);
  for (const { start, end, literal } of edits.reverse()) {
    const call = code.slice(start, end);
    code =
      code.slice(0, start) +
      '__tmImportAsset(' +
      literal +
      ',()=>' +
      call +
      ')' +
      code.slice(end);
  }
  return { code: helper + code, map: null };
}

export function retryChunks() {
  return {
    name: 'tablemax-retry-chunks',
    apply: 'build',
    enforce: 'post',
    renderChunk: { order: 'post', handler: wrapImports },
  };
}
