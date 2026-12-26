import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs';
import {
  beginTask,
  recordOutputs,
  recordRuntime,
  recordScene,
  taskPaths,
  snapshot,
} from './task-outputs.mjs';
import { closeTask, recoverTasks } from './task-close.mjs';
import { auditTaskDelivery } from './task-delivery.mjs';
import { EvidenceIndex, keyOf } from '../test/runner/evidence.mjs';
import { captureReportScreenshot } from '../test/support/report-screenshots.mjs';

function fixture(t) {
  const base = resolve('tmp');
  const root = mkdtempSync(base + '/task-close-test-');
  t.after(() => {
    assert.equal(dirname(root), base);
    rmSync(root, { recursive: true, force: true });
  });
  const id = 'alpha';
  beginTask(root, id);
  const { work, output, control } = taskPaths(id);
  const put = (p, text = 'ok') => {
    const file = resolve(root, p);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const has = (p) => existsSync(resolve(root, p));
  const close = (args = {}) => closeTask(root, id, { apply: true, ...args });
  const delivery = {
    version: 1,
    taskId: id,
    type: 'change',
    temporary: { summary: control + '/summary.json' },
  };
  const path = work + '/scratch/report.log';
  put(path);
  const register = (disposable = false) =>
    recordOutputs(root, id, 'scratch', [path], { disposable });
  return {
    root,
    id,
    work,
    output,
    control,
    put,
    has,
    close,
    delivery,
    path,
    register,
  };
}
test('preview, immediate close, compact audit, single use and no claim on existing tasks', (t) => {
  const { root, id, control, path, register, close, delivery, has } =
    fixture(t);
  assert.throws(() => beginTask(root, id));
  register();
  assert.equal(close({ apply: false }).count, 1);
  assert(has(path));
  assert.equal(close().bytes, 2);
  assert(!has(path));
  assert(has(control + '/summary.json'));
  assert.equal(auditTaskDelivery(root, delivery).failed, false);
  assert.throws(() => close());
  assert.throws(() => recordOutputs(root, id, 'scratch', [path]));
});
test('cross-task and unlisted files stay, late changes block deletion before consumption', (t) => {
  const { root, id, work, path, control, register, put, has, delivery, close } =
    fixture(t);
  beginTask(root, 'beta');
  const other = 'tmp/beta/scratch/report.log';
  put(other);
  assert.throws(() => recordOutputs(root, id, 'scratch', [other]));
  assert.throws(() =>
    recordOutputs(root, id, 'scratch', [work + '/scratch/../other.log']),
  );
  register();
  assert.throws(() => close({ beforeApply: () => put(path, 'changed') }));
  assert(!has(control + '/consumed.json'));
  assert(has(path) && has(other));
  assert(auditTaskDelivery(root, delivery).failed);
});
test('explicit keep and unknown files are reported, mutation invalidates delivery', (t) => {
  const { root, path, work, register, close, delivery, has, put } = fixture(t);
  const unknown = work + '/user.sqlite';
  put(unknown);
  register();
  const result = close({ keep: [path] });
  assert.equal(result.status, 'remaining');
  assert(has(unknown) && has(path));
  assert.deepEqual(result.unknown, [unknown]);
  assert(!auditTaskDelivery(root, delivery).failed);
  put(path, 'changed');
  assert(auditTaskDelivery(root, delivery).failed);
});
test('junction and nested repository prevent retirement', (t) => {
  const { root, work, path, register, close, has, put } = fixture(t);
  register();
  const link = resolve(root, work, 'jump');
  symlinkSync(resolve(root, work, 'scratch'), link, 'junction');
  assert.throws(() => close());
  unlinkSync(link);
  put(work + '/scratch/.git');
  assert.throws(() => close());
  assert(has(path));
});
test('next start respects live producers, skips ordinary outputs, recovers orphan only once', (t) => {
  const { root, path, register, work, id, put, has, close } = fixture(t);
  register(true);
  const ordinary = work + '/scratch/required.txt';
  put(ordinary);
  recordOutputs(root, id, 'scratch', [ordinary]);
  assert.equal(recoverTasks(root, () => true).length, 0);
  assert(has(path));
  assert.equal(recoverTasks(root, () => false)[0].bytes, 2);
  assert(!has(path) && has(ordinary));
  assert.deepEqual(
    recoverTasks(root, () => false),
    [],
  );
  assert.equal(close().count, 1);
});
test('a consumed task never resumes automatic deletion', (t) => {
  const { root, path, register, control, put, close, has } = fixture(t);
  register(true);
  put(control + '/consumed.json', '{}');
  assert(recoverTasks(root, () => false)[0].blocked);
  assert.throws(() => close());
  assert(has(path));
});
test('visual handoff must be complete and independent before cleanup', (t) => {
  const { root, delivery, register, path, output, close, has, put } =
    fixture(t);
  const dir = output + '/delivery/',
    image = dir + 'view.png';
  const preview = {
    html: dir + 'review.html',
    limitations: 'simulated',
    before: 'prior',
    renderings: [
      { kind: 'actual-rendering', role: 'host', viewport: '800', path: image },
    ],
  };
  put(dir + 'preview.json', JSON.stringify(preview));
  put(preview.html, '<img src="../../../tmp/alpha/scratch/report.log">');
  register();
  assert.throws(() => close());
  assert(has(path));
  put(preview.html, '<img src="view.png">');
  put(image);
  close();
  assert(!has(path) && has(image));
  assert.equal(
    auditTaskDelivery(root, { ...delivery, type: 'visual-change', preview })
      .failed,
    false,
  );
});
test('matching index without matching pixels cannot substantiate reuse', (t) => {
  const { root, put } = fixture(t);
  const binding = { value: { test: 'example' }, reusable: true };
  binding.key = keyOf(binding.value);
  const file = 'shots/example.png',
    index = 'shots/screenshot-index.json';
  put(file);
  put(
    index,
    JSON.stringify({
      schemaVersion: 1,
      records: [{ ...snapshot(root, file), path: 'example.png' }],
    }),
  );
  const cache = new EvidenceIndex(root);
  cache.save(binding, [index]);
  assert(cache.find(binding).proof);
  put(file, 'changed');
  assert(!cache.find(binding).proof);
  unlinkSync(resolve(root, file));
  assert(!cache.find(binding).proof);
});
test('a registered playback follows the baseline, unrelated JPEG never enters the plan', (t) => {
  const { root, id, output, work, close, has, put, delivery } = fixture(t);
  const base = work + '/ui/batch/phone-film/',
    file = output + '/ui/batch/report.json';
  const frame = base + 'frame-0.jpg';
  put(frame);
  put(
    base + 'frames.json',
    JSON.stringify([
      { name: 'frame-0.jpg', sha256: snapshot(root, frame).sha256 },
    ]),
  );
  put(
    file,
    JSON.stringify({
      task: id,
      id: 'batch',
      result: 'passed',
      phoneFilm: {
        count: 1,
        index: snapshot(root, base + 'frames.json').sha256,
      },
    }),
  );
  recordOutputs(root, id, 'scene', [file], {
    run: 'batch',
    area: 'ui',
    status: 'passed',
  });
  put(base + 'my.jpg');
  const preview = close({ apply: false });
  assert.equal(preview.count, 3);
  assert.deepEqual(
    preview.unknown.sort(),
    [base + 'my.jpg', work + '/scratch/report.log'].sort(),
  );
  const result = close({ keep: [file] });
  assert.equal(result.count, 0);
  assert(has(frame));
  assert(!auditTaskDelivery(root, delivery).failed);
});
test('unregistered user files, sensitive names and aliases do not become scratch outputs', (t) => {
  const { root, id, work, put, register, path, close, has } = fixture(t);
  const secret = work + '/scratch/credentials.json';
  put(secret);
  assert.throws(() => recordOutputs(root, id, 'scratch', [secret]));
  register();
  const summary = close();
  assert.equal(summary.status, 'remaining');
  assert(has(secret) && !has(path));
});
test('an abandoned producer cannot erase a shared output or a replacement with the same name', (t) => {
  const { root, id, register, put, path, has } = fixture(t);
  register(true);
  recordOutputs(root, id, 'scratch', [path], { disposable: true });
  put(path, 'later');
  assert.deepEqual(
    recoverTasks(root, () => false),
    [],
  );
  assert(has(path));
});

test('studio and review collect only indexed passing captures after the last reader', (t) => {
  const { root, id, output, put, close, has } = fixture(t);
  for (const mode of ['studio', 'review', 'failed']) {
    const base = output + '/ui/' + mode + '/';
    const report = {
      task: id,
      id: mode,
      captures: [],
      result: mode === 'failed' ? 'failed' : 'passed',
    };
    if (mode === 'studio') {
      report.checks = { delta: { test: 1 } };
      report.editor = { hit: true };
      put(
        base + 'appearance.json',
        JSON.stringify(report.checks.delta, null, 2) + '\n',
      );
    } else report.review = { verified: true };
    put(base + 'studio.png');
    put(base + 'unlisted.png');
    const records = [
      {
        path: 'studio.png',
        sha256: snapshot(root, base + 'studio.png').sha256,
        purpose: 'key',
      },
    ];
    put(base + 'screenshot-index.json', JSON.stringify({ records }));
    put(base + 'report.json', JSON.stringify(report));
    recordScene(root, report, 'ui', new Set());
  }
  assert.equal(close({ apply: false }).count, 7);
  close();
  for (const mode of ['studio', 'review', 'failed']) {
    const base = output + '/ui/' + mode + '/';
    assert.equal(has(base + 'studio.png'), mode === 'failed');
    assert(has(base + 'unlisted.png'));
    assert(!has(base + 'appearance.json'));
  }
});
test('verified runtime copies require exact paths, hash and size and stay separate from saves', (t) => {
  const { root, id, work, put, close, has } = fixture(t);
  const copies = ['source-runtime-Ab34eD', 'delivery-session-azAZ09'];
  for (const dir of copies) {
    const base = work + '/' + dir + '/';
    const paths = [
      'app/node.exe',
      'app/web/index.html',
      'app/preinstalled-games/blobs/' + 'a'.repeat(64) + '.zip',
    ];
    const files = paths.map((path) => {
      put(base + path);
      return { ...snapshot(root, base + path), path };
    });
    const bad = (f) => assert.throws(() => recordRuntime(root, id, dir, [f]));
    bad({ ...files[0], bytes: 0 });
    bad({ ...files[0], sha256: '0'.repeat(64) });
    for (const path of [
      'app/user.exe',
      'data/room.sqlite',
      'app/saves/data.json',
    ]) {
      put(base + path);
      bad({ ...files[0], path });
    }
    assert.throws(() =>
      recordOutputs(root, id, 'runtime', [base + 'app/node.exe']),
    );
    assert.throws(() => recordRuntime(root, id, '../other', files));
    recordRuntime(root, id, dir, files);
  }
  const keep = [work + '/' + copies[1] + '/app/node.exe'];
  assert.equal(close({ apply: false, keep }).count, 3);
  const summary = close({ keep });
  assert.equal(summary.retained.length, 3);
  for (const dir of copies) {
    assert(has(work + '/' + dir + '/data/room.sqlite'));
    assert.equal(has(work + '/' + dir + '/app/node.exe'), dir === copies[1]);
  }
});
test('a changed extraction blocks the whole close before consumption', (t) => {
  const { root, id, work, put, close, has, control } = fixture(t);
  const dir = 'delivery-session-123456',
    path = 'app/.tablemax-release.json';
  const file = work + '/' + dir + '/' + path;
  put(file);
  recordRuntime(root, id, dir, [{ ...snapshot(root, file), path }]);
  assert.throws(() => close({ beforeApply: () => put(file, 'changed') }));
  assert(has(file) && !has(control + '/consumed.json'));
});

test('only verified temporary galleries retire and a referenced page blocks retirement', (t) => {
  const { root, id, output, work, put, close, has } = fixture(t);
  const page = work + '/draft.html',
    base = output + '/review/draft/';
  const config = work + '/draft.gallery.json';
  put(config);
  put(page);
  put(base + 'desktop.png');
  put(
    base + 'report.json',
    JSON.stringify({
      task: id,
      id: 'draft',
      result: 'passed',
      html: snapshot(root, page).sha256,
    }),
  );
  recordOutputs(
    root,
    id,
    'gallery',
    [page, base + 'desktop.png', base + 'report.json'],
    { run: 'draft' },
  );
  assert.throws(() => close({ keep: [page] }), /offline gallery/);
  assert(has(page));
  assert.equal(close().count, 3);
  assert(!has(page) && has(config));
});

test('report captures need a passing parent, never claim failures or delivery outputs', (t) => {
  const { root, id, put, has, output, close } = fixture(t);
  const run = '11111111-1111-1111-1111-111111111111';
  const report =
    'artifacts/maintenance/test-history/runs/' + run + '/results.json';
  put(report, JSON.stringify({ run: { id: run, state: 'passed' } }));
  recordOutputs(root, id, 'verification', [report], { run, state: 'passed' });
  for (const [name, owner] of [
    ['first', run],
    ['aborted', 'missing'],
  ]) {
    const path = output + '/' + name + '/screenshots/lobby.png';
    put(path);
    recordOutputs(root, id, 'run-capture', [path], { run: owner });
  }
  for (const name of [
    'delivery/chosen.png',
    'first/failure-host.png',
    'first/room.sqlite',
  ]) {
    put(output + '/' + name);
    assert.throws(() =>
      recordOutputs(root, id, 'run-capture', [output + '/' + name], { run }),
    );
  }
  close();
  assert(!has(output + '/first/screenshots/lobby.png'));
  assert(has(output + '/aborted/screenshots/lobby.png'));
});
test('formal screenshots preserve the exact caller options and return bytes', async () => {
  const options = { path: 'formal.png', fullPage: true };
  const bytes = Buffer.from('fixture');
  const target = {
    screenshot: async (opts) => {
      assert.deepEqual(opts, options);
      return bytes;
    },
  };
  assert.equal(await captureReportScreenshot(target, options, 'formal'), bytes);
});

test('a scoped producer records new report PNGs without overwriting existing files', (t) => {
  const { root, id, output, close, put, has } = fixture(t);
  const run = '22222222-2222-2222-2222-222222222222';
  const report =
    'artifacts/maintenance/test-history/runs/' + run + '/results.json';
  put(report, JSON.stringify({ run: { id: run, state: 'passed' } }));
  recordOutputs(root, id, 'verification', [report], { run, state: 'passed' });
  const path = output + '/sample/screenshots/frame.png';
  const module = new URL(
    '../test/support/report-screenshots.mjs',
    import.meta.url,
  );
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
    import assert from 'node:assert/strict';
    import {captureReportScreenshot} from ${JSON.stringify(module.href)};
    const bytes=Buffer.from('frame');
    const write=()=>captureReportScreenshot({screenshot:async opts=>{
      assert.deepEqual(opts,{fullPage:true,type:'png'});
      return bytes;
    }},{path:${JSON.stringify(path)},fullPage:true},'process');
    assert.equal(await write(),bytes);
    await assert.rejects(write,/fresh task capture/);
  `,
    ],
    {
      cwd: root,
      env: {
        ...process.env,
        TABLEMAX_TASK_ID: id,
        TABLEMAX_TEST_HISTORY_RUN_ID: run,
      },
      windowsHide: true,
    },
  );
  assert(has(path));
  close();
  assert(!has(path));
});
