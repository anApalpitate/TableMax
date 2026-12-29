import assert from 'node:assert/strict';
import {
  readFile,
  writeFile,
  mkdir,
  mkdtemp,
  stat,
  realpath,
  rm,
  lstat,
} from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import test from 'node:test';
import {
  embeddedUninstallHelperInclude,
  installerSupportsMigration,
  moveNewInstaller,
} from './installation-package.mjs';
import { hash } from './installation-toolchain.mjs';

test('only installers starting at 1.1.6 expose version migration', () => {
  for (const version of [
    '1.0.0.0',
    '1.0.9.4',
    '1.0.65534.65534',
    '1.1.0.0',
    '1.1.5.65534',
  ])
    assert.equal(installerSupportsMigration(version), false);
  for (const version of ['1.1.6.0', '1.1.6.4', '1.2.0.0', '1.10.1.0'])
    assert.equal(installerSupportsMigration(version), true);
  for (const version of ['1.1.0', '1.1.0.', '1.1.0.1.0', '1.x.0.1'])
    assert.throws(() => installerSupportsMigration(version));
});

test(
  'move original installer without replacing an EXE or its sidecar',
  { skip: process.platform !== 'win32' },
  async (t) => {
    const temp = process.env.TABLEMAX_PACKAGE_TASK_ROOT ?? 'tmp';
    assert.match(temp, /^tmp(?:\/[a-z0-9][a-z0-9-]{0,95})?$/);
    const parent = await realpath(resolve(temp));
    assert.equal(parent, resolve(temp));
    const root = await mkdtemp(join(parent, 'installer-move-'));
    t.after(async () => {
      assert.equal(dirname(await realpath(root)), parent);
      assert.equal((await lstat(root)).isSymbolicLink(), false);
      await rm(root, { recursive: true, maxRetries: 3 });
    });
    const name = 'TableMax-1.0.9.3-installer-win-x64.exe';
    const source = join(root, 'tmp', name);
    await mkdir(dirname(source));
    const releases = join(root, 'artifacts/releases');
    await mkdir(releases, { recursive: true });
    const initial = 'candidate bytes';
    await writeFile(source, initial, { flag: 'wx' });
    const original = await stat(source, { bigint: true });
    const oldPath = join(releases, 'original', name);
    await mkdir(join(releases, 'original'));
    await writeFile(oldPath, 'accepted bytes', { flag: 'wx' });
    await assert.rejects(moveNewInstaller(source, oldPath, root));
    assert.equal(await readFile(source, 'utf8'), initial);
    assert.equal(await readFile(oldPath, 'utf8'), 'accepted bytes');
    await mkdir(join(releases, 'orphan'));
    const pending = join(releases, 'orphan', name);
    const manifest = pending.replace(/\.exe$/, '-manifest.json');
    await writeFile(manifest, 'prior sidecar', { flag: 'wx' });
    await assert.rejects(
      moveNewInstaller(source, pending, root),
      /manifest already exists/,
    );
    assert.equal(await readFile(manifest, 'utf8'), 'prior sidecar');
    await mkdir(join(releases, 'new build'));
    const target = join(releases, 'new build', name);
    await assert.rejects(
      moveNewInstaller(source, join(root, 'escape', name), root),
      /outside workspace/,
    );
    await moveNewInstaller(source, target, root);
    assert.equal(await readFile(target, 'utf8'), initial);
    assert.equal((await stat(target, { bigint: true })).ino, original.ino);
    await assert.rejects(stat(source), { code: 'ENOENT' });
  },
);

test('embedded helper round trips every byte and padding boundary as ASCII', () => {
  for (const bytes of [1, 2, 3, 256, 257, 258, 164864]) {
    const helper = Buffer.from(
      Array.from({ length: bytes }, (_, i) => i % 256),
    );
    const before = Buffer.from(helper);
    const { source, record } = embeddedUninstallHelperInclude(helper);
    const chunks = [...source.matchAll(/Result := Result \+ '([^']+)';/g)].map(
      (match) => match[1],
    );
    assert.ok(chunks.length > 0);
    for (const chunk of chunks) {
      assert.match(chunk, /^[A-Za-z0-9+/]+={0,2}$/);
      assert.ok(chunk.length <= 120 && chunk.length % 4 === 0);
    }
    const encoded = chunks.join('');
    assert.equal(encoded, helper.toString('base64'));
    assert.deepEqual(Buffer.from(encoded, 'base64'), helper);
    assert.deepEqual(helper, before);
    assert.equal(record.bytes, helper.length);
    assert.equal(record.sha256, hash(helper));
    assert.equal(record.encodedBytes, encoded.length);
    assert.equal(record.includeBytes, Buffer.byteLength(source));
    assert.equal(record.includeSha256, hash(Buffer.from(source)));
    assert.ok([...source].every((character) => character.charCodeAt(0) < 128));
    assert.ok(
      source.includes("EmbeddedUninstallHelperSHA256 = '" + hash(helper)),
    );
    assert.ok(source.includes('EmbeddedUninstallHelperBytes = ' + bytes + ';'));
    assert.deepEqual(embeddedUninstallHelperInclude(helper), {
      source,
      record,
    });
  }
});

test('embedded helper rejects missing bytes and changes its frozen identity with input', () => {
  assert.throws(() => embeddedUninstallHelperInclude('not binary'));
  assert.throws(() => embeddedUninstallHelperInclude(Buffer.alloc(0)));
  const original = embeddedUninstallHelperInclude(Buffer.from([0, 128, 255]));
  const changed = embeddedUninstallHelperInclude(Buffer.from([0, 129, 255]));
  assert.notEqual(original.record.sha256, changed.record.sha256);
  assert.notEqual(original.record.includeSha256, changed.record.includeSha256);
});

test('uninstall bootstrap validates its own binary before execution and only removes owned paths', async () => {
  const source = await readFile(
    'apps/desktop/installation/TableMax.iss',
    'utf8',
  );
  const uninstall = source.slice(
    source.indexOf('procedure CurUninstallStepChanged'),
  );
  assert.ok(source.includes('#include "uninstall-helper.iss"'));
  assert.doesNotMatch(uninstall, /\{app\}\\UpdateHelper\.exe|FileCopy|DelTree/);
  const memoryHash = uninstall.indexOf('GetSHA256OfString(Data)');
  const fileHash = uninstall.indexOf('GetSHA256OfFile(Temporary)');
  const execute = uninstall.indexOf('ExecAndLogOutput(Temporary,');
  assert.ok(memoryHash >= 0 && fileHash > memoryHash && execute > fileHash);
  assert.ok(uninstall.includes('if OwnFile then if not DeleteFile(Temporary)'));
  assert.ok(
    uninstall.includes('if OwnDirectory then if not RemoveDir(Directory)'),
  );
});
