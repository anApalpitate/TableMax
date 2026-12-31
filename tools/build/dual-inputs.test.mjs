import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { productInput } from '../../apps/server/src/product-input.mjs';
import { assertNodePin, nodeTarget, nodeVersion } from './node-targets.mjs';
import { projectDigest, serviceVersionPlugin } from './dual-inputs.mjs';
import { createReadPhase } from './read-phase.mjs';
import { inputsFor, validateInputs } from './module-build.mjs';

const raw = await readFile('package.json', 'utf8');
const alter = (fn) => {
  const data = JSON.parse(raw);
  fn(data);
  return JSON.stringify(data);
};
const alias = alter((p) => {
  p.scripts['dev:local'] = 'node tools/dev/local.mjs';
});
const withRoot = (value) => {
  const phase = createReadPhase('fixture');
  return {
    ...phase,
    read: (file) =>
      file === 'package.json' ? Buffer.from(value) : phase.read(file),
  };
};
test('reviewed aliases alone are transparent; lifecycle, unknown scripts and metadata stay bound', async () => {
  assert.deepEqual(productInput(raw), productInput(alias));
  for (const f of [
    (p) => (p.version = '1.2.3'),
    (p) => (p.scripts.install = 'setup'),
    (p) => (p.scripts['dev:other'] = 'x'),
    (p) => (p.extra = { foo: true }),
    (p) => (p.packageManager = 'pnpm@1'),
  ]) {
    assert.notEqual(productInput(alter(f)).input, productInput(raw).input);
  }
  assert.throws(() => productInput('{"version":"1.0.0","scripts":null}'));
  assert.throws(() => productInput(alter((p) => (p.scripts.doctor = {}))));
  const inputs = await inputsFor({
    id: 'platform-server',
    kind: 'node',
    inputs: ['apps/server/src/entry.ts'],
    dual: true,
  });
  const root = inputs.files.find((f) => f.path === 'package.json');
  assert.equal(root.sha256, await projectDigest(withRoot(alias)));
  const record = { id: 'platform-server', inputs };
  await validateInputs(record, withRoot(alias));
  await assert.rejects(
    validateInputs(record, withRoot(alter((p) => (p.scripts.build = 'bad')))),
    /Projected inputs changed/,
  );
  root.projection = 'unknown';
  await assert.rejects(validateInputs(record), /Projected inputs changed/);
});

test('only the selected version reaches the CJS service, with unrelated imports refused', async () => {
  const props = {
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    logLevel: 'silent',
    metafile: true,
    plugins: [serviceVersionPlugin('1.222.333')],
  };
  const built = await build({
    ...props,
    entryPoints: ['apps/server/src/entry.ts'],
  });
  assert(!Object.hasOwn(built.metafile.inputs, 'package.json'));
  const text = built.outputFiles[0].text;
  assert(text.includes('1.222.333'));
  assert(!text.includes('tools/dev/dev.mjs'));
  await assert.rejects(
    build({
      ...props,
      stdin: {
        resolveDir: process.cwd(),
        contents: 'import p from "./package.json";console.log(p)',
      },
    }),
    /Undeclared root manifest import/,
  );
});

test('Node pin, runtime, target and archive stay coupled', () => {
  const engine = JSON.parse(raw).engines.node;
  assertNodePin(nodeVersion, engine);
  for (const [pin, e, actual] of [
    ['22.14.1', engine, nodeVersion],
    [nodeVersion, '>=22', nodeVersion],
    [nodeVersion, engine, '22.14.1'],
  ])
    assert.throws(() => assertNodePin(pin, e, actual), /version mismatch/);
  assert.throws(() => nodeTarget('darwin-x64'));
  assert.throws(() => nodeTarget('win32-x64', '22.14.1'));
  const win = nodeTarget('win32-x64'),
    mac = nodeTarget('darwin-arm64');
  assert.notEqual(win.sha256, mac.sha256);
  assert.equal(win.name, 'node-v' + nodeVersion + '-win-x64.zip');
  assert.equal(mac.name, 'node-v' + nodeVersion + '-darwin-arm64.tar.xz');
  assert.match(mac.executableSha256, /^[0-9a-f]{64}$/);
});

test('the product input declaration resolves for the same server import as the runtime projection', async () => {
  const { default: ts } = await import('typescript');
  const { resolve } = await import('node:path');
  const result = ts.resolveModuleName(
    './product-input.mjs',
    resolve('apps/server/src/data-compatibility.ts'),
    {
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      module: ts.ModuleKind.ESNext,
    },
    ts.sys,
  );
  assert.equal(
    resolve(result.resolvedModule.resolvedFileName),
    resolve('apps/server/src/product-input.d.mts'),
  );
});
