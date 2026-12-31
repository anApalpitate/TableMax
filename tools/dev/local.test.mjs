import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import {
  existsSync,
  writeFileSync,
  readFileSync,
  unlinkSync,
  linkSync,
  mkdirSync,
  symlinkSync,
} from 'node:fs';
import { rm } from 'node:fs/promises';
import { createEfficiencyFixture } from '../build/efficiency-fixture.mjs';
import { closeTask } from '../maintenance/task-close.mjs';
import { requirements, localTarget } from './doctor.mjs';
import { parseLocal } from './local.mjs';
import { sessionEnvironment, runManaged } from './windows-local.mjs';
import {
  beginWindowsTask,
  requestWindowsStop,
  withWindowsTask,
} from './windows-session.mjs';

const task = 'win-fixture',
  id = 'f'.repeat(64);
async function fixture(t) {
  const root = await createEfficiencyFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  beginWindowsTask(root, task);
  return { root, run: (action) => withWindowsTask(root, task, action) };
}
test('open only the correct target, reject partial builds, inherited profiles and implicit LAN', () => {
  assert.throws(() => localTarget('darwin', 'x64'));
  assert.throws(() => localTarget('linux', 'x64'));
  assert.throws(() => parseLocal(['dev'], 'darwin-x64'));
  assert.throws(() => parseLocal(['tables'], 'win32-x64'), /Windows tables/);
  assert(parseLocal(['tables'], 'darwin-arm64').task.startsWith('mac-'));
  assert.throws(() => parseLocal(['tables', '--lan'], 'darwin-arm64'));
  for (const [target, prefix] of [
    ['darwin-arm64', 'mac-'],
    ['win32-x64', 'win-'],
  ]) {
    const dev = parseLocal(['dev'], target);
    assert(dev.create && dev.task.startsWith(prefix) && !dev.lan);
    assert(parseLocal(['dev', '--lan'], target).lan);
    for (const args of [
      ['dev', '--only=platform'],
      ['dev', '--runtime=old'],
      ['dev', '--task=../x'],
      ['dev', '--lan', '--lan'],
      ['doctor', '--task=x'],
      ['probe', '--lan'],
      ['close', '--task=' + dev.task],
      ['stop'],
    ])
      assert.throws(() => parseLocal(args, target));
  }
  assert.throws(() => parseLocal(['dev', '--task=mac-one'], 'win32-x64'));
  const env = sessionEnvironment(
    {
      TABLEMAX_HOST: '0.0.0.0',
      TABLEMAX_DATA_DIR: 'formal',
      node_options: 'x',
      TABLEMAX_PROTOTYPE_URL: 'url',
      WEBVIEW2_USER_DATA_FOLDER: 'secret',
    },
    'test',
  );
  assert.equal(env.TABLEMAX_HOST, '127.0.0.1');
  assert.equal(env.TABLEMAX_DATA_DIR, 'test');
  assert.equal(env.WEBVIEW2_USER_DATA_FOLDER, undefined);
  assert.equal(env.TABLEMAX_PROTOTYPE_URL, undefined);
  assert.equal(env.node_options, undefined);
});
test('doctor refuses mismatched tools and never requires the other native driver', () => {
  const common = {
    node: '22.14.0',
    pin: '22.14.0',
    engine: '>=22.14.0 <23',
    packageManager: 'pnpm@10.12.1',
    pnpm: '10.12.1',
    dependencies: [],
    archive: 'verified',
  };
  const mac = {
    ...common,
    platform: 'darwin',
    arch: 'arm64',
    rust: 'host: aarch64-apple-darwin',
    cargo: 'installed',
    sdk: '27.3',
  };
  const win = {
    ...common,
    platform: 'win32',
    arch: 'x64',
    expectedSdk: '9.0.102',
    dotnet: '9.0.102',
    webview2: 'enabled',
  };
  for (const facts of [win, mac]) {
    assert(requirements(facts).ready);
    for (const change of [
      { node: '22.13.0' },
      { pnpm: '10.0.0' },
      { dependencies: ['esbuild'] },
      { archive: 'mismatch' },
    ])
      assert(!requirements({ ...facts, ...change }).ready);
  }
  for (const key of ['sdk', 'rust', 'cargo', 'archive'])
    assert(!requirements({ ...mac, [key]: null }).ready);
  for (const key of ['dotnet', 'webview2'])
    assert(!requirements({ ...win, [key]: null }).ready);
});

test('a session can resume only its exact build, veto stale preview, refuse other tasks and hard links', async (t) => {
  const { root, run } = await fixture(t);
  let file;
  await run(async (s) => {
    const p = s.start(id);
    file = join(p, 'display-settings.json');
    writeFileSync(file, '{}');
    s.seal();
    await assert.rejects(
      run(() => assert.fail('second writer')),
      /EEXIST/,
    );
    assert.throws(() => requestWindowsStop(root, 'win-other'));
    requestWindowsStop(root, task);
    assert(s.stopped());
  });
  const preview = await run((s) => s.preview());
  await assert.rejects(
    run((s) => s.start('e'.repeat(64))),
    /different build/,
  );
  await assert.rejects(
    run((s) => s.start(id, 'probe')),
    /different mode/,
  );
  assert.throws(() => closeTask(root, task, { apply: true }), /session owner/);
  await assert.rejects(
    run((s) => s.close('wrong')),
    /preview/,
  );
  await run((s) => {
    assert(!s.stopped());
    s.start(id);
    writeFileSync(file, '{"x":1}');
    s.seal();
  });
  await assert.rejects(
    run((s) => s.close(preview.digest)),
    /preview/,
  );
  const next = await run((s) => s.preview());
  const other = join(root, 'private');
  linkSync(file, other);
  await assert.rejects(
    run((s) => s.close(next.digest)),
    /exclusive/,
  );
  unlinkSync(other);
  const extra = join(file, '../unknown.txt');
  writeFileSync(extra, 'unknown');
  await assert.rejects(
    run((s) => s.close(next.digest)),
    /Unknown/,
  );
  assert.equal(readFileSync(extra, 'utf8'), 'unknown');
  unlinkSync(extra);
  assert.equal((await run((s) => s.close(next.digest))).status, 'closed');
  assert(!existsSync(file));
});
test('unconfirmed exit protects data and cannot be sealed by a later invocation', async (t) => {
  const { run } = await fixture(t);
  const path = await run((s) => s.start(id));
  await assert.rejects(
    run((s) => s.seal()),
    /not started/,
  );
  await assert.rejects(
    run((s) => s.preview()),
    /did not complete/,
  );
  await assert.rejects(
    run((s) => s.start(id)),
    /did not complete/,
  );
  assert(existsSync(path));
});

test('unknown, signed or substituted game caches are never usable as disposable development data', async (t) => {
  for (const mode of ['foreign', 'missing', 'changed']) {
    const { run } = await fixture(t);
    await run((s) => {
      const p = join(s.start(id), 'games');
      const code = '1'.repeat(64);
      const dir = join(p, 'uno', 'blobs', code, 'games');
      mkdirSync(dir, { recursive: true });
      const member = join(dir, 'uno.cjs');
      const index = join(p, 'index.json');
      const write = (development = true) =>
        writeFileSync(
          index,
          JSON.stringify({
            schemaVersion: 1,
            releases: {
              one: {
                gameId: 'uno',
                code,
                resources: [],
                releaseTag: 'development',
                development,
              },
            },
            blobs: {
              [code]: {
                id: code,
                releaseTag: 'development',
                files: [
                  { path: 'games/uno.cjs', sha256: '0'.repeat(64), size: 1 },
                ],
              },
            },
          }),
        );
      write(mode !== 'foreign');
      if (mode === 'changed') writeFileSync(member, 'x');
      const expected = {
        foreign: /Non-development/,
        missing: /Missing development/,
        changed: /Unexpected development bytes/,
      };
      assert.throws(() => s.seal(), expected[mode]);
      assert.throws(() => s.seal(), /not started/);
      assert(existsSync(index));
      assert.equal(existsSync(member), mode === 'changed');
    });
  }
});

test('an additional file inside a legitimate game tree cannot be claimed by name alone', async (t) => {
  const { run } = await fixture(t);
  await run((s) => {
    const p = join(s.start(id), 'games');
    mkdirSync(p);
    writeFileSync(
      join(p, 'index.json'),
      JSON.stringify({ schemaVersion: 1, releases: {}, blobs: {} }),
    );
    writeFileSync(join(p, 'user.save'), 'belongs to someone else');
    assert.throws(() => s.seal(), /Unknown session file/);
    assert.equal(
      readFileSync(join(p, 'user.save'), 'utf8'),
      'belongs to someone else',
    );
  });
});
test('retain foreign files, nested links, stale locks and unpublished journals', async (t) => {
  const { root, run } = await fixture(t);
  const dir = await run((s) => {
    const p = s.start(id, 'probe');
    mkdirSync(join(p, 'logs'));
    s.seal();
    return p;
  });
  const a = await run((s) => s.preview());
  const external = join(root, 'real-data');
  mkdirSync(external);
  writeFileSync(join(external, 'room.sqlite'), 'private');
  const link = join(dir, 'games');
  symlinkSync(
    external,
    link,
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  await assert.rejects(
    run((s) => s.close(a.digest)),
    /Redirected/,
  );
  assert.equal(readFileSync(join(external, 'room.sqlite'), 'utf8'), 'private');
  unlinkSync(link);
  const control = join(root, 'artifacts/maintenance/task-records', task);
  const lock = join(control, 'windows.lock');
  writeFileSync(lock, '{}');
  await assert.rejects(
    run((s) => s.close(a.digest)),
    /EEXIST/,
  );
  unlinkSync(lock);
  const journal = join(control, 'partial.pending');
  writeFileSync(journal, 'pending');
  await assert.rejects(
    run((s) => s.close(a.digest)),
    /interrupted/,
  );
  unlinkSync(journal);
  const userFile = join(root, 'artifacts/maintenance', task, 'never-delete');
  writeFileSync(userFile, 'unrelated');
  await assert.rejects(
    run((s) => s.close(a.digest)),
    /Unrelated/,
  );
  assert.equal(readFileSync(userFile, 'utf8'), 'unrelated');
  unlinkSync(userFile);
  assert.equal((await run((s) => s.close(a.digest))).status, 'closed');
  assert(!existsSync(join(root, 'tmp', task)));
  assert(existsSync(external));
});
test('cancel before launch can close the unused empty task without granting access to an existing profile', async (t) => {
  const { run } = await fixture(t);
  const a = await run((s) => s.preview());
  assert.equal(a.count, 0);
  assert.equal(a.build, null);
  assert.equal((await run((s) => s.close(a.digest))).removed, 0);
});
test('private EOF requests drain once; exit 0 alone and repeated confirmations fail', async () => {
  const fake = (count) => (file, args, options) =>
    spawn(
      process.execPath,
      [
        '-e',
        `process.stdin.resume();process.stdin.once('end',()=>{for(let n=0;n<${count};n++)console.error('Service shutdown: drained')})`,
      ],
      options,
    );
  await runManaged('unused', process.env, () => true, fake(1));
  for (const n of [0, 2])
    await assert.rejects(
      runManaged('unused', process.env, () => true, fake(n)),
      /confirmation/,
    );
});
