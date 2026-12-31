import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';
import { build } from 'vite';

const config = resolve('apps/web/vite.config.ts');
const specifier = '../../tools/build/retry-chunks.mjs';

test('the web configuration resolves the retry plugin declaration', async () => {
  const source = ts.createSourceFile(
    config,
    await readFile(config, 'utf8'),
    ts.ScriptTarget.Latest,
  );
  assert(
    source.statements.some(
      (node) =>
        ts.isImportDeclaration(node) && node.moduleSpecifier.text === specifier,
    ),
  );
  const result = ts.resolveModuleName(
    specifier,
    config,
    {
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    },
    ts.sys,
  ).resolvedModule;
  assert(result);
  assert.equal(
    relative(process.cwd(), result.resolvedFileName).replaceAll('\\', '/'),
    'tools/build/retry-chunks.d.mts',
  );
  const program = ts.createProgram([config], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ESNext,
    resolveJsonModule: true,
    skipLibCheck: true,
    types: ['node'],
    noEmit: true,
    strict: true,
  });
  assert(program.getSourceFile(result.resolvedFileName));
  const diagnostics = ts.getPreEmitDiagnostics(
    program,
    program.getSourceFile(config),
  );
  assert.deepEqual(
    diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' ')),
    [],
  );
});

test('the real browser build wraps lazy imports and emits all referenced modules', async () => {
  let hooks = 0;
  const result = await build({
    configFile: config,
    envFile: false,
    // As in source-table, load the source catalog. The offline desktop
    // bundle loads separately built games through their release manifests.
    define: { 'import.meta.env.PROD': 'false' },
    logLevel: 'error',
    plugins: [
      {
        name: 'check-game-retry',
        configResolved(c) {
          hooks = c.plugins.filter(
            (p) => p.name === 'tablemax-retry-chunks',
          ).length;
        },
      },
    ],
    build: { write: false },
  });
  assert.equal(hooks, 1);
  const scripts = new Set(
    result.output.filter((p) => p.type === 'chunk').map((p) => p.fileName),
  );
  const lazy = result.output.filter(
    (p) => p.type === 'chunk' && p.dynamicImports.length,
  );
  assert(lazy.length > 0);
  for (const part of lazy) {
    assert(part.code.includes('?tablemax-retry='), part.fileName);
    for (const file of part.dynamicImports) assert(scripts.has(file), file);
  }
});
