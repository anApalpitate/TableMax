import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import test from 'node:test';
import { inspectImpact, formatImpact } from './inspect-impact.mjs';
import { fileRecord } from './evidence.mjs';
import { selectUnitTests } from './scopes.mjs';

function fixture(t) {
  const parent = resolve(process.env.TABLEMAX_TASK_TMP ?? 'tmp');
  assert.ok(
    parent === resolve('tmp') || parent.startsWith(resolve('tmp') + sep),
  );
  mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'impact-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  execFileSync('git', ['init', '-q'], { cwd: root });
  const write = (file, s) => {
    mkdirSync(join(root, dirname(file)), { recursive: true });
    writeFileSync(join(root, file), s);
  };
  write(
    'packages/game-sdk/package.json',
    JSON.stringify({
      name: '@tablemax/game-sdk',
      exports: { '.': './src/index.ts' },
    }),
  );
  write('packages/game-sdk/src/index.ts', "export * from './types.js'");
  write('packages/game-sdk/src/types.ts', 'export type A=number');
  write(
    'games/uno/rules/engine.ts',
    "import type {A} from '@tablemax/game-sdk'; export const x:A=1",
  );
  write(
    'games/uno/rules/rules.test.ts',
    "import './engine'; throw Error('never execute the inspected code')",
  );
  write(
    'apps/server/src/avatar.test.ts',
    "import '../../../games/uno/rules/engine.js'",
  );
  write(
    'apps/web/src/unknown.test.ts',
    "import '../../../games/uno/rules/engine.ts'",
  );
  write('games/modern-art/rules/rules.test.ts', 'export {}');
  write('tools/test/runner/test-scoped.mjs', 'throw Error()');
  write('tools/test/runner/scopes.test.mjs', 'export {}');
  write('docs/issue.md', '# 问题');
  return { root, write };
}

test('reverse paths include shared type exports, without selecting unrelated or out-of-scope tests', (t) => {
  const { root } = fixture(t);
  const input = 'packages/game-sdk/src/types.ts';
  const output = inspectImpact(root, { paths: [input], scope: 'game:uno' });
  const script = 'games/uno/rules/rules.test.ts';
  assert.deepEqual(
    output.checks.map((c) => c.script),
    selectUnitTests(root, 'game:uno', [script]).selected,
  );
  assert.deepEqual(output.checks[0].via, [
    input,
    'packages/game-sdk/src/index.ts',
    'games/uno/rules/engine.ts',
    script,
  ]);
  assert.deepEqual(
    output.outside.map((c) => c.script),
    ['apps/server/src/avatar.test.ts'],
  );
  assert.ok(output.unknown.includes('apps/web/src/unknown.test.ts'));
  assert.equal(existsSync(join(root, 'artifacts')), false);
  assert.ok(Buffer.byteLength(formatImpact(output, 512)) <= 512);
});

test('explicit runner inputs, Markdown and unclassified changes stay distinct', (t) => {
  const { root, write } = fixture(t);
  write('apps/desktop/native/Other.cs', '');
  const result = inspectImpact(root, {
    paths: [
      'tools/test/runner/test-scoped.mjs',
      'docs/issue.md',
      'apps/desktop/native/Other.cs',
    ],
  });
  assert.deepEqual(
    result.checks.map((c) => c.script),
    ['tools/test/runner/scopes.test.mjs'],
  );
  assert.deepEqual(result.documents, ['docs/issue.md']);
  assert.ok(result.unknown.includes('apps/desktop/native/Other.cs'));
  assert.equal(inspectImpact(root, { paths: ['docs/issue.md'] }).scanned, 0);
});

test('a registered product probe remains a manual check with its own scope, never a guessed command', (t) => {
  const { root, write } = fixture(t);
  const script = 'tools/test/games/uno/verify-circle.mjs';
  write(
    script,
    "import '../../../../games/uno/rules/engine.ts'; throw Error('do not run')",
  );
  const result = inspectImpact(root, {
    paths: ['games/uno/rules/engine.ts'],
    scope: 'game:uno',
  });
  assert.deepEqual(result.manual, [
    {
      script,
      scopes: ['game:uno', 'shared'],
      via: ['games/uno/rules/engine.ts', script],
      outside: true,
    },
  ]);
  assert.match(
    formatImpact(result),
    /MANUAL OUTSIDE game:uno,shared tools\/test\/games\/uno\/verify-circle/,
  );
  assert.ok(!result.checks.some((c) => c.script === script));
});

test('no guessing deleted paths, stale input, or ambiguous scope', (t) => {
  const { root, write } = fixture(t);
  const path = 'games/uno/rules/engine.ts',
    files = [fileRecord(root, path)];
  const changes = { version: 1, files };
  assert.throws(() => inspectImpact(root, { paths: ['games/uno/no.test.ts'] }));
  assert.throws(() =>
    inspectImpact(root, { paths: [path], scope: 'game:unknown' }),
  );
  assert.throws(() => inspectImpact(root, { paths: [path], changes }));
  assert.throws(() => inspectImpact(root, { paths: ['../other.ts'] }));
  assert.throws(() => inspectImpact(root, { paths: [] }));
  write(path, 'export const x=0');
  assert.throws(() => inspectImpact(root, { changes }), /stale/);
  rmSync(join(root, path));
  const deleted = inspectImpact(root, {
    changes: { version: 1, files: [{ path, sha256: null }] },
  });
  assert.ok(
    deleted.checks.some((c) => c.script === 'games/uno/rules/rules.test.ts'),
  );
  assert.ok(deleted.unknown.includes(path));
});

test('cycles, computed imports, CSS URLs and unavailable checks remain reviewable', (t) => {
  const { root, write } = fixture(t);
  write(
    'games/uno/ui/main.ts',
    "import './a.css'; import './nested'; import(path);",
  );
  write('games/uno/ui/nested.ts', "import './main';");
  write('games/uno/ui/a.css', "p{background:url('./chip.svg?theme')}");
  write('games/uno/ui/chip.svg', '<svg/>');
  const info = inspectImpact(root, { paths: ['games/uno/ui/chip.svg'] });
  assert.deepEqual(info.consumers, [
    'games/uno/ui/a.css',
    'games/uno/ui/main.ts',
    'games/uno/ui/nested.ts',
  ]);
  assert.deepEqual(info.review, ['games/uno/ui/main.ts']);
  assert.match(formatImpact(info), /REVIEW imports/);
  assert.throws(() => inspectImpact(root, { changes: null }));
  assert.throws(() =>
    inspectImpact(root, { paths: ['docs/issue.md', 'docs/./issue.md'] }),
  );
  const deleted = 'tools/test/runner/scopes.test.mjs';
  rmSync(join(root, deleted));
  const removed = inspectImpact(root, {
    changes: { version: 1, files: [{ path: deleted, sha256: null }] },
  });
  assert.deepEqual(removed.checks, []);
  assert.deepEqual(removed.unknown, [deleted]);
});
