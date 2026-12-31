import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'vite';
import { retryChunks } from './retry-chunks.mjs';

test('only emitted local chunks with a literal import receive retry keys', () => {
  const wrap = retryChunks().renderChunk.handler;
  const chunk = {
    fileName: 'assets/entry.js',
    dynamicImports: [
      'assets/table.js',
      'assets/guide.js',
      'https://other.invalid/out.js',
      '../outside.js',
    ],
  };
  const original = [
    "// import('./table.js')",
    'const text = "import(\'./table.js\')";',
    "const foreign = () => import('https://other.invalid/out.js');",
    "const other = () => import('./unregistered.js');",
    "const queried = () => import('./table.js?other=1');",
    'const variable = (path) => import(path);',
  ].join('\n');
  assert.equal(wrap(original, chunk), undefined);
  const code =
    original +
    "\nconst open = () => import('./table.js'); const read = () => import(`./guide.js`);";
  assert.equal(wrap(code, { ...chunk, dynamicImports: [] }), undefined);
  const output = wrap(code, chunk).code;
  assert(output.includes(original));
  assert.equal(output.split('__tmImportAsset(').length - 1, 3);
  for (const path of ["'./table.js'", '`./guide.js`'])
    assert(
      output.includes('__tmImportAsset(' + path + ',()=>import(' + path + '))'),
    );
  assert.throws(
    () => wrap('const __tmImportRetries = 1;\n' + code, chunk),
    /Conflicting/,
  );
});

test('Vite retains lazy CSS and resolved chunk references in the final web output', async () => {
  const sources = new Map([
    ['virtual:entry', "export const open = () => import('virtual:table')"],
    [
      'virtual:table',
      "import 'virtual:table.css'; export const title = 'Test table'",
    ],
    ['virtual:table.css', '.test-table {color: teal}'],
  ]);
  const result = await build({
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    base: './',
    plugins: [
      {
        name: 'fixture-only',
        resolveId: (key) => (sources.has(key) ? key : null),
        load: (key) => sources.get(key) ?? null,
      },
      retryChunks(),
    ],
    build: {
      write: false,
      rolldownOptions: {
        input: 'virtual:entry',
        preserveEntrySignatures: 'strict',
        output: { entryFileNames: 'entry.js' },
      },
    },
  });
  const entry = result.output.find((p) => p.type === 'chunk' && p.isEntry);
  const table = result.output.find(
    (p) => p.type === 'chunk' && p.isDynamicEntry,
  );
  const style = result.output.find((p) => p.fileName.endsWith('.css'));
  assert.deepEqual(entry.dynamicImports, [table.fileName]);
  assert(entry.code.includes('?tablemax-retry='));
  assert(entry.code.includes(table.fileName));
  assert(entry.code.includes(style.fileName));
  assert(
    !entry.code.includes('__VITE_PRELOAD__') && !entry.code.includes('!~{'),
  );
  assert(!table.code.includes('?tablemax-retry='));
});
