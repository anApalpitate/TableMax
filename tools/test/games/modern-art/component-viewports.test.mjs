import assert from 'node:assert/strict';
import test from 'node:test';
import { componentViewports, targetedSizes } from './component-viewports.mjs';

const host = {
  device: 'host',
  legacy: [
    [1280, 720],
    [1920, 1080],
    [2560, 1600],
    [960, 540],
    [3840, 2160],
  ],
  additional: [
    [2560, 1440],
    [3440, 1440],
  ],
};
const desktop = {
  device: 'desktop',
  legacy: [
    [1280, 720],
    [844, 390],
    [712, 336],
  ],
};

test('component menus only apply core sizes for their own role', () => {
  assert.deepEqual(componentViewports({ ...desktop, args: [] }).sizes, [
    [1280, 720],
  ]);
  assert.deepEqual(componentViewports({ ...host, args: [] }).sizes, [
    [1280, 720],
    [1920, 1080],
  ]);
  for (const sample of [desktop, host])
    assert.deepEqual(
      componentViewports({ ...sample, args: ['--matrix=legacy'] }).sizes,
      sample.legacy,
    );
});

test('component risk selections supplement the core and exact subsets never expand', () => {
  assert.deepEqual(
    componentViewports({ ...desktop, args: ['--risk=844x390'] }).sizes,
    [
      [1280, 720],
      [844, 390],
    ],
  );
  assert.deepEqual(
    componentViewports({ ...desktop, args: ['--matrix=risk'] }).sizes,
    desktop.legacy,
  );
  assert.deepEqual(
    componentViewports({ ...host, args: ['--risk=all'] }).sizes,
    [...host.legacy, ...host.additional],
  );
  assert.deepEqual(
    componentViewports({ ...host, args: ['--risk=3440x1440,960x540'] }).sizes,
    [
      [1280, 720],
      [1920, 1080],
      [960, 540],
      [3440, 1440],
    ],
  );
  assert.deepEqual(targetedSizes('960x540', host.legacy), [[960, 540]]);
});

test('ambiguous and unavailable selections are rejected before rendering', () => {
  for (const args of [
    ['--risk=390x660'],
    ['--risk=712x336'],
    ['--risk=960x540,960x540'],
    ['--risk='],
    ['--matrix=compare'],
    ['--boundary=host:500x200'],
    ['--matrix=legacy', '--risk=960x540'],
    ['--matrix=legacy', '--matrix=core'],
  ])
    assert.throws(() => componentViewports({ ...host, args }));
  assert.throws(() =>
    componentViewports({ ...desktop, args: ['--matrix=risk'], targeted: true }),
  );
  for (const arg of ['', '960x540,960x540', '960x540x1', '390x660'])
    assert.throws(() => targetedSizes(arg, host.legacy));
});
