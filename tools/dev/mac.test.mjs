import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  rmSync,
  unlinkSync,
  linkSync,
  renameSync,
} from 'node:fs';
import {
  beginMacTask,
  withMacTask,
  requestMacStop,
  inspectMacRuntime,
} from './mac-task.mjs';
import { parseMacArgs, launch } from './mac.mjs';
import { verificationArgs } from './mac-installer.mjs';
import { paths } from '../build/stage-apple-silicon-runtime.mjs';
import { activeTask, safe } from '../maintenance/task-outputs.mjs';
import { closeTask } from '../maintenance/task-close.mjs';

const task = 'mac-fixture',
  id = 'b'.repeat(64);
const args = ['--task=' + task, '--runtime=/work/mac', '--sha256=' + id];
function fixture(t) {
  const root = process.cwd();
  const owner = activeTask(root, process.env.TABLEMAX_TASK_ID);
  assert(owner, 'Run inside an active task');
  const base = mkdtempSync(join(safe(root, owner.work), 'mac-contract-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  beginMacTask(base, task);
  return base;
}
test('CLI refuses implicit LAN, duplicate options, missing proof and mode mixing', () => {
  assert.equal(parseMacArgs(['app', ...args]).mode, 'development');
  assert.equal(
    parseMacArgs(['installer', '--task=mac-a', '--node-archive=local']).mode,
    'development',
  );
  assert.equal(parseMacArgs(['tables', ...args]).mode, 'development');
  assert.equal(
    parseMacArgs(['tables', '--task=' + task, '--node-archive=archive']).mode,
    'development',
  );
  assert.equal(parseMacArgs(['smoke', ...args, '--all']).all, true);
  assert.equal(parseMacArgs(['dev', ...args]).lan, undefined);
  assert.equal(parseMacArgs(['dev', ...args, '--lan']).lan, true);
  for (const input of [
    ['probe', ...args, '--lan'],
    ['app', ...args, '--lan'],
    ['installer', ...args],
    ['installer', '--task=mac-a'],
    ['installer', '--task=mac-a', '--node-archive=local', '--lan'],
    ['installer', '--task=mac-a', '--node-archive=local', '--mode=signed'],
    ['tables', ...args, '--lan'],
    ['tables', '--task=mac-test'],
    ['app', ...args, '--mode=signed'],
    ['smoke', ...args, '--all', '--all'],
    ['dev', ...args, '--node-archive=x'],
    ['stage', ...args, '--task=mac-other'],
    ['dev', '--task=mac-a', '--runtime=here'],
    ['stage', '--task=mac-a', '--mode=signed', '--node-archive=node'],
    ['task', 'close', '--task=mac-a'],
    ['stop', '--task=../bad'],
  ])
    assert.throws(() => parseMacArgs(input));
});
test('manual Mac disk checks require both trusted digests and a local build path', () => {
  const disk =
    'build/apple-silicon/local-x12EzZ/TableMax-1.0.9.4-macOS-arm64.dmg';
  const common = ['--task=mac-a', '--sha256=' + id, '--runtime-sha256=' + id];
  assert.equal(verificationArgs([...common, '--dmg=' + disk]).dmg, disk);
  for (const path of [
    '../' + disk,
    'tmp/elsewhere.dmg',
    disk + '.tmp',
    'https://example.invalid/other.dmg',
  ])
    assert.throws(() => verificationArgs([...common, '--dmg=' + path]));
  for (const input of [
    common,
    [...common, '--dmg=' + disk, '--dmg=' + disk],
    [...common.slice(0, 2), '--dmg=' + disk, '--task=mac-b'],
  ])
    assert.throws(() => verificationArgs(input));
});

test('runtime inventory rejects traversal, credentials, Windows binaries and equivalent names', () => {
  const file = (path) => ({ path, bytes: 1, sha256: id });
  for (const name of [
    '../escape',
    'x//y',
    'x/.',
    'd:/bad',
    'bin/host.DLL',
    'node.exe',
    'secret.pem',
  ])
    assert.throws(() => paths([file(name)]));
  for (const pair of [
    ['A/a', 'a/A'],
    ['é/a', 'e\u0301/a'],
  ])
    assert.throws(() => paths(pair.map(file)), /Duplicate/);
  assert.equal(paths([file('中文 空格/a')]).size, 1);
});
test('profile roots are isolated, preview is exact and closing cannot remove a changed member', async (t) => {
  const root = fixture(t);
  const guard = (fn) => withMacTask(root, task, fn);
  const paths = [];
  await guard(async (session) => {
    await assert.rejects(
      guard(() => {}),
      /EEXIST/,
    );
    for (const mode of ['development', 'signed']) {
      const dir = session.profile(mode, id);
      const marker = join(dir, '.tablemax-tauri-prototype');
      writeFileSync(marker, 'only in this test');
      paths.push(marker);
      session.seal(dir);
      assert.equal(session.profile(mode, id), dir);
    }
  });
  assert.notEqual(paths[0], paths[1]);
  const { digest } = await guard((s) => s.preview());
  await assert.rejects(
    guard((s) => s.close('bad')),
    /preview/,
  );
  writeFileSync(paths[0], 'outside change');
  await assert.rejects(
    guard((s) => s.close(digest)),
    /changed/,
  );
  assert.equal(readFileSync(paths[0], 'utf8'), 'outside change');
  assert(existsSync(paths[1]));
});
test('an untracked item or hard link prevents cleanup of the workspace', async (t) => {
  const root = fixture(t);
  await withMacTask(root, task, (session) => {
    const dir = session.profile('development', id);
    const file = join(dir, 'display-settings.json');
    writeFileSync(file, '{}');
    const other = join(session.work, 'unknown');
    linkSync(file, other);
    assert.throws(() => session.seal(dir), /exclusive/);
    unlinkSync(other);
    session.seal(dir);
    writeFileSync(other, 'unowned');
    assert.throws(
      () => session.close(session.preview().digest),
      /Unregistered/,
    );
    assert(existsSync(file));
  });
});

test('refuse identity files and unfamiliar data inside a Mac session before sealing', async (t) => {
  const root = fixture(t);
  await withMacTask(root, task, (s) => {
    const path = s.profile('development', id);
    mkdirSync(join(path, 'games'));
    const file = join(path, 'games', 'unrelated.sqlite');
    writeFileSync(file, 'unrelated');
    assert.throws(() => s.seal(path), /Unknown session member/);
    assert.equal(readFileSync(file, 'utf8'), 'unrelated');
    unlinkSync(file);
    const assets = join(path, 'games', 'uno', 'blobs', id, 'web');
    mkdirSync(assets, { recursive: true });
    const protectedPath = join(assets, 'Local State');
    writeFileSync(protectedPath, 'fixture');
    assert.throws(() => s.seal(path), /Unknown session member/);
    assert(existsSync(protectedPath));
  });
});
test('only the task holding the private pipe can request a graceful stop and retire its files', async (t) => {
  const root = fixture(t);
  const profile = await withMacTask(root, task, async (s) => {
    const dir = s.profile('development', id);
    const file = join(dir, 'display-settings.json');
    writeFileSync(file, '{}');
    const child = launch(
      process.execPath,
      [
        '-e',
        `process.stdin.resume();process.stdin.once('end',()=>console.log('service-stopped=drained'));`,
        '--',
      ],
      s,
      false,
    );
    assert.equal(requestMacStop(root, task).requested, true);
    await child;
    s.seal(dir);
    return file;
  });
  const preview = await withMacTask(root, task, (s) => s.preview());
  const closed = await withMacTask(root, task, (s) => s.close(preview.digest));
  assert.equal(closed.status, 'closed');
  assert.equal(existsSync(profile), false);
  await assert.rejects(
    withMacTask(root, task, () => {}),
    /closed/,
  );
});
test('a timed-out probe keeps its failure and only a reviewed disposable inventory can be retired', async (t) => {
  const root = fixture(t);
  const run = (fn) => withMacTask(root, task, fn);
  let path;
  await assert.rejects(
    run((s) =>
      s.probe((dir) => {
        path = dir;
        mkdirSync(join(dir, 'games', '.staging'), { recursive: true });
        writeFileSync(join(dir, 'games/index.json'), '{}');
        writeFileSync(join(dir, 'room.sqlite'), 'fixture');
        throw Error('Management page timed out');
      }),
    ),
    /timed out/,
  );
  const preview = await run((s) => s.preview());
  assert.equal(Object.keys(preview.items).length, 1);
  assert.deepEqual(preview.unknown, []);
  assert(existsSync(path));
  assert.equal((await run((s) => s.close(preview.digest))).status, 'closed');
  assert(!existsSync(path));
});

test('a failed probe never adopts an unrelated file or a replacement directory', async (t) => {
  const root = fixture(t);
  await withMacTask(root, task, async (s) => {
    for (const replace of [false, true]) {
      let file;
      await assert.rejects(
        s.probe((dir) => {
          if (replace) {
            renameSync(dir, dir + '-old');
            mkdirSync(dir);
          }
          file = join(dir, replace ? 'room.sqlite' : 'keep.txt');
          writeFileSync(file, 'user');
          throw Error('startup failed');
        }),
        (e) => {
          assert(e instanceof AggregateError);
          assert.match(e.errors[0].message, /startup failed/);
          assert.match(
            e.errors[1].message,
            replace ? /replaced/ : /Unknown session member/,
          );
          return true;
        },
      );
      assert.equal(readFileSync(file, 'utf8'), 'user');
    }
  });
});

test('a zero exit alone does not confirm a saved close or a passing probe', async (t) => {
  const root = fixture(t);
  await withMacTask(root, task, async (s) => {
    await assert.rejects(
      launch(
        process.execPath,
        [
          '-e',
          "for(let i=0;i<2;i++)console.log('service-stopped=drained')",
          '--',
        ],
        s,
        false,
      ),
      /shutdown exactly once/,
    );
    await assert.rejects(
      launch(process.execPath, ['-e', 'process.exit(0)', '--'], s, false),
      /shutdown/,
    );
    await assert.rejects(
      launch(
        process.execPath,
        ['-e', "console.log('service-stopped=drained')", '--'],
        s,
        true,
      ),
      /bridge/,
    );
  });
});

test('table confirmation must match the prepared room and include drain', async (t) => {
  const root = fixture(t);
  await withMacTask(root, task, async (s) => {
    const report = (id) =>
      launch(
        process.execPath,
        [
          '-e',
          `console.log("table-probe="+process.argv[1]);console.log("service-stopped=drained")`,
          '--',
          id,
        ],
        s,
        'uno',
      );
    await assert.rejects(report('ra'), /confirmation/);
    await report('uno');
  });
});

test('the Mac CLI keeps the Windows development entry points independent', () => {
  assert.equal(parseMacArgs(['smoke', ...args]).action, 'smoke');
  const scripts = JSON.parse(readFileSync('package.json')).scripts;
  assert.equal(scripts.dev, 'node tools/dev/dev.mjs');
  assert.equal(scripts.start, 'node tools/dev/launch.mjs');
  assert(
    !Object.keys(scripts).some((name) => name.startsWith('mac:')),
    'Mac tooling must stay out of the embedded root package manifest',
  );
});
test('a registered Mac web entry can be retired, unrelated HTML remains protected', async (t) => {
  const root = fixture(t);
  await withMacTask(root, task, (s) => {
    const dir = mkdtempSync(join(s.work, 'runtime-'));
    mkdirSync(join(dir, 'web'));
    writeFileSync(join(dir, 'web', 'index.html'), '<title>fixture</title>');
    s.seal(dir);
    const preview = s.preview();
    const other = join(s.work, 'unknown.html');
    writeFileSync(other, 'keep');
    assert.throws(() => s.close(preview.digest), /Move review/);
    assert(existsSync(other));
    unlinkSync(other);
    assert.equal(s.close(preview.digest).removedFiles, 1);
  });
});

test('a Mac close preserves a validated delivery and refuses stale or external resources', async (t) => {
  const root = fixture(t);
  const output = activeTask(root, task).output + '/delivery/';
  const path = join(root, output);
  mkdirSync(path);
  const image = join(path, 'view.png');
  const page = join(path, 'review.html');
  writeFileSync(image, 'local image fixture');
  writeFileSync(
    join(path, 'preview.json'),
    JSON.stringify({
      html: output + 'review.html',
      before: 'none',
      limitations: 'fixture',
      renderings: [
        {
          kind: 'actual-rendering',
          role: 'installer',
          viewport: '260',
          path: output + 'view.png',
        },
      ],
    }),
  );
  const run = (fn) => withMacTask(root, task, fn);
  await run((s) =>
    s.probe((dir) => writeFileSync(join(dir, 'room.sqlite'), 'test')),
  );
  writeFileSync(page, '<img src="https://example.invalid/view.png">');
  await assert.rejects(
    run((s) => s.preview()),
    /Remote preview/,
  );
  writeFileSync(page, '<img src="view.png">');
  const first = await run((s) => s.preview());
  assert.equal(first.retained.length, 3);
  writeFileSync(image, 'revised fixture');
  await assert.rejects(
    run((s) => s.close(first.digest)),
    /current preview/,
  );
  const final = await run((s) => s.preview());
  const closed = await run((s) => s.close(final.digest));
  assert.equal(closed.removedFiles, 1);
  assert.equal(closed.retained, 3);
  assert.equal(readFileSync(image, 'utf8'), 'revised fixture');
});

test('only registered Mac data roots can retire their empty cache directories', async (t) => {
  const root = fixture(t);
  const run = (fn) => withMacTask(root, task, fn);
  const dir = await run((s) => {
    const path = s.profile('development', id);
    assert.throws(
      () => closeTask(root, task, { apply: true }),
      /Mac session owner/,
    );
    for (const name of ['.staging', '.transactions'])
      mkdirSync(join(path, 'games', name), { recursive: true });
    writeFileSync(join(path, 'games/index.json'), '{}');
    writeFileSync(
      join(path, 'network-settings.json'),
      '{"externalJoinUrl":null}',
    );
    s.seal(path);
    return path;
  });
  const first = await run((s) => s.preview());
  const extra = join(dir, 'user-folder');
  mkdirSync(extra);
  await assert.rejects(
    run((s) => s.close(first.digest)),
    /Unknown empty/,
  );
  assert(existsSync(extra));
  rmSync(extra, { recursive: true });
  const current = await run((s) => s.preview());
  assert.equal((await run((s) => s.close(current.digest))).removedFiles, 2);
  assert(!existsSync(join(root, 'tmp', task)));
});

test('Mac verification preview sees only the sealed local runtime, refuses other modes, drift and concurrent use', async (t) => {
  const root = fixture(t);
  const snap = '7'.repeat(64);
  const { dir, manifest } = await withMacTask(root, task, (s) => {
    const dir = mkdtempSync(join(s.work, 'runtime-'));
    const manifest = join(dir, 'runtime-manifest.json');
    writeFileSync(manifest, '{}');
    s.seal(dir, { mode: 'development', manifestSha256: id, snapshot: snap });
    const signed = mkdtempSync(join(s.work, 'runtime-'));
    writeFileSync(join(signed, 'runtime-manifest.json'), '{}');
    s.seal(signed, {
      mode: 'signed',
      manifestSha256: id,
      snapshot: '9'.repeat(64),
    });
    assert.throws(() => inspectMacRuntime(root, task, snap), /active/);
    return { dir, manifest };
  });
  const metadata = join(
    root,
    'artifacts/maintenance/task-records',
    task,
    'mac.json',
  );
  const before = readFileSync(metadata);
  assert.equal(inspectMacRuntime(root, task, snap).output, dir);
  assert.deepEqual(readFileSync(metadata), before);
  assert.throws(() => inspectMacRuntime(root, 'win-other', snap));
  assert.throws(
    () => inspectMacRuntime(root, task, '9'.repeat(64)),
    /one local/,
  );
  assert.throws(
    () => inspectMacRuntime(root, task, '8'.repeat(64)),
    /one local/,
  );
  writeFileSync(manifest, 'changed');
  assert.throws(() => inspectMacRuntime(root, task, snap), /changed/);
});

test('strict host evidence requires one real local port and refuses a still-active listener or duplicate ready event', async (t) => {
  const { createServer } = await import('node:net');
  const { once } = await import('node:events');
  const root = fixture(t);
  const server = createServer((socket) => socket.destroy());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  const ready = 'service-ready-ms=25 port=' + port;
  const attempt = (lines) =>
    withMacTask(root, task, (s) =>
      launch(
        process.execPath,
        [
          '-e',
          'for(const line of JSON.parse(process.argv[1]))console.log(line)',
          '--',
          JSON.stringify([
            ...lines,
            'table-probe=uno',
            'service-stopped=drained',
          ]),
        ],
        s,
        'uno',
        true,
      ),
    );
  try {
    await assert.rejects(attempt([ready]), /Missing expected rejection/);
  } finally {
    server.close();
    await once(server, 'close');
  }
  await assert.rejects(attempt([]), /one native service ready/);
  await assert.rejects(attempt([ready, ready]), /one native service ready/);
  assert.equal(await attempt([ready]), 1);
});
