import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { prepareHandoffFixture, record } from './handoff-fixture.mjs';
import { fixtureSourcePointer } from '../../../release/installation-fixture.mjs';

async function fixture(t) {
  await mkdir(resolve('tmp'), { recursive: true });
  const work = await mkdtemp(resolve('tmp/handoff-prepare-unit-'));
  t.after(() => rm(work, { recursive: true, force: true }));
  const nativeTemplate = join(work, 'template');
  await mkdir(nativeTemplate);
  for (const name of [
    'TableMax.exe.config',
    'Microsoft.Web.WebView2.Core.dll',
    'Microsoft.Web.WebView2.WinForms.dll',
    'WebView2Loader.dll',
  ])
    await writeFile(
      join(nativeTemplate, name),
      'Synthetic compile input; never loaded.',
    );
  return {
    repository: resolve('.'),
    work,
    report: {},
    nativeTemplate,
    serverDirectory: work,
    webDirectory: work,
  };
}

test('failed fixture compilation retains the original failure and never invokes packaging', async (t) => {
  const input = await fixture(t);
  const commands = [];
  const version = JSON.parse(await readFile('package.json', 'utf8')).version;
  let packages = 0;
  const prepared = await prepareHandoffFixture({
    ...input,
    execute: async (executable, args, label) => {
      commands.push({ executable, args, label });
      return { code: 23, log: 'retained-compile-log' };
    },
    createPackage: async () => {
      packages++;
      throw new Error('Packaging must not start');
    },
  });
  assert.equal(
    commands.length,
    0,
    'Factory initialization must not compile or run a PE',
  );
  await assert.rejects(
    prepared.fixture(prepared.oldBuild, false),
    /retained-compile-log/,
  );
  assert.equal(prepared.oldBuild, version + '.60000');
  assert.equal(prepared.newBuild, version + '.60001');
  assert.equal(commands.length, 1);
  assert.equal(commands[0].executable, 'dotnet');
  assert.ok(commands[0].args.includes('/define:TABLEMAX_INSTALLATION_TEST'));
  // The alternate Main still calls the production Program. Its embedded
  // resources must follow the project, with only the fixture trust substituted.
  const desktop = 'apps/desktop/native';
  const project = await readFile(join(desktop, 'TableMax.csproj'), 'utf8');
  const linkedSources = Array.from(
    project.matchAll(/<Compile\s+Include="([^"]+\.cs)"/g),
    ([, path]) => resolve(desktop, path),
  );
  assert.ok(
    linkedSources.includes(
      resolve('apps/desktop/installation-runtime/DataCompatibility.cs'),
    ),
  );
  for (const source of linkedSources) {
    assert.ok(
      commands[0].args.includes(source),
      'Missing fixture input: ' + source,
    );
    const path = Object.keys(input.report.sourceHashes).find(
      (name) => resolve(name) === source,
    );
    assert.equal(
      input.report.sourceHashes[path],
      (await record(source)).sha256,
    );
  }
  const resources = Array.from(
    project.matchAll(
      /<EmbeddedResource Include="([^"]+)"(?: LogicalName="([^"]+)")?\s*\/>/g,
    ),
    ([, path, name]) => {
      const file =
        path === 'ApplicationUpdateKeys.json'
          ? prepared.trust
          : resolve(desktop, path);
      return '/resource:' + file + ',' + (name ?? 'TableMax.Desktop.' + path);
    },
  );
  assert.ok(resources.length > 0);
  assert.deepEqual(
    commands[0].args.filter((arg) => arg.startsWith('/resource:')).sort(),
    resources.sort(),
  );
  for (const path of [
    'packages/protocol/src/default-service-port.json',
    'apps/desktop/native/Bridge.js',
  ]) {
    assert.equal(input.report.sourceHashes[path], (await record(path)).sha256);
  }
  assert.equal(packages, 0);
  const trust = JSON.parse(await readFile(prepared.trust, 'utf8'));
  assert.equal(trust.schemaVersion, 1);
  assert.ok(!JSON.stringify(trust).includes('PRIVATE'));
});

test('prepared public trust bytes must match before any compiler or package operation', async (t) => {
  const input = await fixture(t);
  const publicFile = join(input.work, 'original-public.json');
  await writeFile(publicFile, '{"schemaVersion":1,"keys":{}}');
  const original = await record(publicFile);
  await assert.rejects(
    prepareHandoffFixture({
      ...input,
      prepared: { fixturePublicKey: { ...original, sha256: '0'.repeat(64) } },
      execute: () => {
        throw new Error('Must not execute');
      },
    }),
    assert.AssertionError,
  );
  assert.deepEqual(await record(publicFile), original);
});

test('prepared verification rejects an incomplete method dependency closure', async (t) => {
  const input = await fixture(t);
  const publicFile = join(input.work, 'original-public.json');
  await writeFile(publicFile, '{"schemaVersion":1,"keys":{}}');
  const prepared = await prepareHandoffFixture({
    ...input,
    prepared: { fixturePublicKey: await record(publicFile), sourceHashes: {} },
    execute: () => {
      throw new Error('Must not execute');
    },
  });
  assert.ok(
    Object.hasOwn(
      input.report.sourceHashes,
      'tools/test/installation/scenarios/application-handoff.mjs',
    ),
  );
  await assert.rejects(
    prepared.verifyPrepared(),
    /Prepared method dependency declaration changed/,
  );
});

test('fixture source accepts an explicit frozen candidate without inventing current', () => {
  const pointer = { version: '1.0.8', buildVersion: '1.0.8.2' };
  assert.equal(fixtureSourcePointer(pointer), pointer);
  assert.equal(
    fixtureSourcePointer({
      schemaVersion: 1,
      kind: 'installation-candidate',
      baseCurrentSha256: null,
      pointer,
    }),
    pointer,
  );
  assert.equal(
    fixtureSourcePointer({
      schemaVersion: 1,
      kind: 'installation-candidate',
      baseCurrentSha256: 'a'.repeat(64),
      pointer,
    }),
    pointer,
  );
  for (const invalid of [
    {
      schemaVersion: 2,
      kind: 'installation-candidate',
      baseCurrentSha256: null,
      pointer,
    },
    {
      schemaVersion: 1,
      kind: 'other-record',
      baseCurrentSha256: null,
      pointer,
    },
    {
      schemaVersion: 1,
      kind: 'installation-candidate',
      baseCurrentSha256: 'stale',
      pointer,
    },
    {
      schemaVersion: 1,
      kind: 'installation-candidate',
      baseCurrentSha256: null,
      pointer: [],
    },
  ])
    assert.throws(() => fixtureSourcePointer(invalid), assert.AssertionError);
});
