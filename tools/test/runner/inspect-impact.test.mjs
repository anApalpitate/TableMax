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
import {
  inspectGitImpact,
  inspectImpact,
  formatImpact,
} from './inspect-impact.mjs';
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

test('real computed loads need review, source snippets and comments do not', (t) => {
  const { root, write } = fixture(t);
  const file = 'games/uno/rules/engine.ts';
  for (const expression of [
    'import (name)',
    "require('./' + choice)",
    "import.meta.glob('./*.ts')",
  ]) {
    write(file, expression);
    assert.deepEqual(inspectImpact(root, { paths: [file] }).review, [file]);
  }
  write(file, '// import(variable)\nconst sample="require(guess)";');
  assert.deepEqual(inspectImpact(root, { paths: [file] }).review, []);
});

test('Git advice includes staged, unstaged, renamed, deleted and new paths, without changing the index', (t) => {
  const { root, write } = fixture(t);
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Fixture',
        '-c',
        'user.email=fixture@example.invalid',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'core.autocrlf=false',
        '-c',
        'core.hooksPath=' + join(root, 'disabled'),
        ...args,
      ],
      { cwd: root, encoding: 'utf8', windowsHide: true },
    ).trim();
  const engine = 'games/uno/rules/engine.ts';
  git('add', '--all');
  git('commit', '-qm', 'baseline');
  const base = git('rev-parse', 'HEAD');
  assert.throws(() => inspectGitImpact(root), /No Git changes/);
  write('docs/issue.md', '# 已提交');
  git('add', 'docs/issue.md');
  git('commit', '-qm', 'update manual');
  git(
    'mv',
    'games/modern-art/rules/rules.test.ts',
    'games/modern-art/rules/shared name.test.ts',
  );
  write(engine, 'export const x=3');
  git('add', engine);
  write(engine, 'export const x=4');
  write('docs/说明 未跟踪.md', '# 新文档');
  rmSync(join(root, 'apps/web/src/unknown.test.ts'));
  const status = git('status', '--short');
  const result = inspectGitImpact(root, { scope: 'game:uno', since: base });
  assert.deepEqual(result.documents, ['docs/issue.md', 'docs/说明 未跟踪.md']);
  assert.deepEqual(
    result.inputs.filter((i) => i.sha256 === null).map((i) => i.path),
    ['apps/web/src/unknown.test.ts', 'games/modern-art/rules/rules.test.ts'],
  );
  assert.equal(result.inputs.filter((item) => item.path === engine).length, 1);
  assert.equal(
    result.inputs.find((item) => item.path === engine).sha256,
    fileRecord(root, engine).sha256,
  );
  assert.deepEqual(result.suggestedScopes, [
    'box',
    'game:modern-art',
    'game:uno',
  ]);
  assert(
    result.outside.some((c) => c.script === 'apps/server/src/avatar.test.ts'),
  );
  assert(result.unknown.includes('games/modern-art/rules/rules.test.ts'));
  assert(
    result.inputs.some((item) => item.path.endsWith('shared name.test.ts')),
  );
  assert.match(formatImpact(result), /GIT .*review ownership/);
  assert.equal(git('status', '--short'), status);
  assert.equal(existsSync(join(root, 'artifacts')), false);
  assert.throws(
    () => inspectGitImpact(root, { since: '--help' }),
    /full local ancestor/,
  );
  assert.throws(
    () => inspectGitImpact(root, { paths: [engine] }),
    /without exact paths/,
  );
  write('secrets/example.pem', 'fixture');
  assert.throws(() => inspectGitImpact(root), /Private inputs/);
});

test('repeated plans see same-size changes, changed aliases and consumers that only just appeared', (t) => {
  const { root, write } = fixture(t);
  const script = 'games/uno/rules/rules.test.ts';
  const start = 'games/uno/rules/engine.ts';
  const check = () =>
    inspectImpact(root, { paths: [start] }).checks.map((c) => c.script);
  assert(check().includes(script));
  write(
    script,
    "import './remove'; throw Error('never execute the inspected code')",
  );
  assert(!check().includes(script));
  write('games/uno/rules/remove.ts', "export * from './engine';");
  assert(check().includes(script));
  write('games/uno/rules/remove.ts', "export * from '@tablemax/game-sdk';");
  assert(!check().includes(script));
  write(
    'packages/game-sdk/package.json',
    JSON.stringify({
      name: '@tablemax/game-sdk',
      exports: { '.': '../../games/uno/rules/engine.ts' },
    }),
  );
  assert(check().includes(script));
});

test('a typed consumer of JavaScript depends on its declaration and runtime independently', (t) => {
  const { root, write } = fixture(t);
  for (const ext of ['m', 'c', '']) {
    const source = 'games/uno/rules/utility.' + ext + 'js';
    const declaration = 'games/uno/rules/utility.d.' + ext + 'ts';
    write(source, 'export const score=1');
    write(declaration, 'export declare const score:number;');
    write(
      'games/uno/rules/engine.ts',
      "export {score} from './utility." + ext + "js';",
    );
    for (const file of [source, declaration]) {
      const info = inspectImpact(root, { paths: [file], scope: 'game:uno' });
      assert.equal(info.unknown.includes(file), false);
      assert.deepEqual(
        info.checks.map((c) => c.script),
        ['games/uno/rules/rules.test.ts'],
      );
      assert.equal(info.outside[0].script, 'apps/server/src/avatar.test.ts');
    }
  }
});
