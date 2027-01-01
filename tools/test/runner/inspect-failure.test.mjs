import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  readdirSync,
} from 'node:fs';
import { resolve, join, sep } from 'node:path';
import test from 'node:test';

const id = '00000000-0000-0000-0000-000000000001';
function fixture(t, log) {
  const base = resolve(process.env.TABLEMAX_TASK_TMP ?? 'tmp');
  assert.ok(base === resolve('tmp') || base.startsWith(resolve('tmp') + sep));
  mkdirSync(base, { recursive: true });
  const root = mkdtempSync(join(base, 'failure-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, 'artifacts/maintenance/test-history/runs', id);
  const tool = 'tools/test/runner/inspect-failure.py';
  mkdirSync(join(root, 'tools/test/runner'), { recursive: true });
  copyFileSync(tool, join(root, tool));
  mkdirSync(join(dir, '0'), { recursive: true });
  const path = join(dir, '0/stdout.log');
  writeFileSync(path, log);
  const report = {
    run: {
      id,
      started: 'before',
      finished: 'after',
      failure_limit: 10,
      state: 'failed',
      failures: 1,
    },
    unexecuted: ['next'],
    cases: [
      {
        id: 'A',
        kind: 'verification',
        name: 'check-one',
        file: 'tools/one.test.mjs',
        status: 'failed',
        details: { logs: [path] },
      },
    ],
  };
  const file = join(dir, 'results.json');
  const save = () => writeFileSync(file, JSON.stringify(report));
  save();
  const listing = () => readdirSync(root, { recursive: true });
  const run = (...args) =>
    spawnSync(
      process.platform === 'win32' ? 'python' : 'python3',
      ['-I', '-B', '-X', 'utf8', tool, ...args],
      {
        cwd: root,
        encoding: 'utf8',
        windowsHide: true,
        timeout: 10000,
      },
    );
  return { report, file, save, run, listing };
}
test('node:test output identifies the failed subtest, reason and first relevant frame even after a long log', (t) => {
  const f = fixture(
    t,
    'ok 1 - 通过\n'.repeat(8000) +
      "not ok 2 - 边界条件\n  ---\n  location: 'example.test.mjs:1:1'\n  error: 'missing original entry'\n  name: 'TypeError'\n  stack: |-\n    read (file:///game/example.mjs:25:9)\n  ...\n",
  );
  const original = f.listing();
  const result = f.run(id);
  assert.equal(result.status, 0, result.stderr);
  const [record] = JSON.parse(result.stdout);
  assert.equal(record.failures.length, 1);
  const message = record.failures[0].excerpt.join(' ');
  assert.match(message, /边界条件/);
  assert.match(message, /missing original entry/);
  assert.match(message, /example.mjs:25/);
  assert.deepEqual(f.listing(), original);
});
test('brief view binds the same report and stays within a UTF-8 budget including truncation', (t) => {
  const f = fixture(t, 'Error: password=HIDDEN\n');
  f.report.cases[0].details.error = 'Error: cookie=HIDDEN';
  f.report.cases.push({
    ...f.report.cases[0],
    name: '游戏'.repeat(500),
    details: { error: 'failure' },
  });
  f.report.run.failures = 2;
  f.save();
  const original = f.listing();
  const r = f.run('--brief', '--max-bytes=512', f.file);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(Buffer.byteLength(r.stdout) <= 512);
  assert.match(r.stdout, /2\/10/);
  assert.match(r.stdout, /unexecuted=1/);
  assert.match(r.stdout, /TRUNCATED/);
  assert.doesNotMatch(r.stdout, /HIDDEN|�/);
  assert.deepEqual(f.listing(), original);
});
test('does not infer a passed run, reuse a foreign log index, or read arbitrary result paths', (t) => {
  const f = fixture(t, 'Error: foreign evidence');
  f.report.cases[0].details.logs = ['outside/0/stdout.log'];
  f.save();
  const r = f.run(id);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /foreign evidence/);
  assert.notEqual(f.run('results.json').status, 0);
  f.report.run.finished = null;
  f.save();
  assert.notEqual(f.run(id).status, 0);
  f.report.run.id = 'other';
  f.report.run.finished = 'after';
  f.save();
  assert.notEqual(f.run(id).status, 0);
});
