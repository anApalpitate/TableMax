import { test } from 'node:test';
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
  taskPaths,
  snapshot,
} from './task-outputs.mjs';
import { closeTask, recoverTasks } from './task-close.mjs';
import { auditTaskDelivery } from './task-delivery.mjs';
import { EvidenceIndex, keyOf } from '../test/runner/evidence.mjs';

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
