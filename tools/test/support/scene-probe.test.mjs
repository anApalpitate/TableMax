import { test } from 'node:test';
import {
  lstat,
  mkdir,
  mkdtemp,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { materializeScene } from './scene-bundle.mjs';
import assert from 'node:assert/strict';
import {
  diagnoseScene,
  outerPoint,
  togetherRange,
  targetIssues,
} from './scene-probe.mjs';

test('only identical fresh web builds share their output, mutations invalidate it', async (t) => {
  const parent = resolve(process.env.TABLEMAX_TASK_TMP ?? 'tmp');
  assert(parent === resolve('tmp') || parent.startsWith(resolve('tmp') + sep));
  await mkdir(parent, { recursive: true });
  assert.equal(await realpath(parent), parent);
  const root = await mkdtemp(join(parent, 'scene-build-'));
  const before = await lstat(root, { bigint: true });
  t.after(async () => {
    const after = await lstat(root, { bigint: true });
    assert(
      after.isDirectory() &&
        after.dev === before.dev &&
        after.ino === before.ino,
    );
    assert.equal(await realpath(root), root);
    await rm(root, { recursive: true, maxRetries: 3 });
  });
  const build = (code) => ({
    output: [
      { type: 'asset', fileName: 'index.html', source: 'test' },
      { type: 'chunk', fileName: 'assets/application.js', code },
    ],
  });
  const competing = await Promise.all([
    materializeScene(root, build('concurrent')),
    materializeScene(root, build('concurrent')),
  ]);
  assert.equal(competing[0].webDir, competing[1].webDir);
  for (const run of competing) await run.verify();
  const first = await materializeScene(root, build('first'));
  assert.equal(first.binding.written, 9);
  const same = await materializeScene(root, build('first'));
  assert.equal(same.binding.written, 0);
  assert.equal(first.webDir, same.webDir);
  assert.notEqual(
    first.webDir,
    (await materializeScene(root, build('changed'))).webDir,
  );
  await writeFile(join(first.webDir, 'assets/application.js'), 'not the input');
  await assert.rejects(same.verify, /Changed output/);
  await assert.rejects(
    materializeScene(root, build('first')),
    /Changed output/,
  );
  await writeFile(join(first.webDir, 'extra.txt'), 'added');
  await assert.rejects(same.verify, /Unexpected or missing/);
  await assert.rejects(
    materializeScene(root, {
      output: [
        { type: 'asset', fileName: '../outside', source: 'not written' },
      ],
    }),
    /Invalid bundle/,
  );
});

const rect = { x: 20, y: 58, width: 44, height: 60 };
const recipe = [{ id: 'slot', inside: true, minTarget: 44, hit: true }];
function inspect(patch) {
  const viewport = { x: 0, y: 0, width: 390, height: 844 };
  const anchor = {
    id: 'slot',
    count: 1,
    visible: true,
    ink: rect,
    rect,
    stage: viewport,
    point: { x: 42, y: 88 },
    hit: true,
    ...patch,
  };
  return diagnoseScene(
    { anchors: [anchor], viewport, overflow: 0 },
    recipe,
  ).map((issue) => issue.reason);
}

test('the first divergence distinguishes the printed object, its control and hit recipient', () => {
  assert.deepEqual(inspect({}), []);
  assert.deepEqual(inspect({ count: 0 }), ['missing']);
  assert.deepEqual(inspect({ count: 2 }), ['ambiguous']);
  assert.deepEqual(inspect({ visible: false }), ['hidden']);
  assert.deepEqual(inspect({ ink: { ...rect, x: -20 } }), ['outside-stage']);
  assert.deepEqual(inspect({ rect: { ...rect, width: 32 } }), ['small-target']);
  assert.deepEqual(inspect({ point: { x: 64, y: 88 } }), ['wrong-coordinate']);
  assert.deepEqual(inspect({ point: { x: -1, y: 88 } }), ['offscreen']);
  assert.deepEqual(inspect({ hit: false }), ['occluded']);
  assert.deepEqual(inspect({ hit: false, receiver: 'next' }), ['wrong-target']);
});

test('frame offset and unequal presentation scales apply once in CSS coordinates', () => {
  assert.deepEqual(
    outerPoint(
      {
        pixelRatio: 3,
        origin: { x: 19, y: 5, sx: 0.75, sy: 0.5 },
        anchors: [{ id: 'token', point: { x: 40, y: 200 } }],
      },
      'token',
    ),
    { x: 49, y: 105 },
  );
});

test('distinguish a reachable scroll interval from clipped and stolen hits', () => {
  const a = { y: 300, height: 100 },
    b = { y: 680, height: 44 };
  assert.deepEqual(togetherRange([a, b], 0, 660, 500), {
    first: 64,
    last: 300,
  });
  assert.equal(togetherRange([a, b], 0, 660, 63), null);
  assert.equal(togetherRange([{ y: 76, height: 40 }, b], 0, 568, 600), null);
  assert.equal(togetherRange([a, b], 0, 420, 500), null);
  const t = {
    visible: true,
    hit: true,
    frameHit: true,
    rect: { x: 0, y: 6, width: 44, height: 44 },
    clip: { left: 0, top: 6, right: 44, bottom: 50 },
  };
  assert.deepEqual(targetIssues(t), []);
  assert.deepEqual(targetIssues({ ...t, hit: false, frameHit: false }), [
    'outer-occlusion',
    'wrong-receiver',
  ]);
  assert.deepEqual(
    targetIssues({ ...t, rect: { ...t.rect, y: 0, width: 40 } }),
    ['small-target', 'clipped'],
  );
});
