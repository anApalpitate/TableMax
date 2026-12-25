import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyOf, digest } from '../runner/evidence.mjs';
import {
  compareSceneRuns,
  peerReason,
  verifyImage,
  verifySceneReceipt,
  verifySceneShot,
} from './scene-comparison.mjs';

test('a receipt must identify the registered script, reviewed arguments and a completed execution', () => {
  const command = {
    runtime: 'node',
    script: 'tools/test/games/ra/verify-bidding.mjs',
    nodeArgs: ['--import=tsx'],
    args: ['check', 'audit-bids', '--joint', '--matrix=risk'],
  };
  const exec = {
    status: 'passed',
    complete: true,
    code: 0,
    binding: { command },
  };
  const selection = {
    id: 'bids',
    fingerprint: keyOf(exec.binding),
    status: 'passed',
    complete: true,
    decision: 'execute',
  };
  const item = {
    ...command,
    id: 'bids',
    binding: { key: selection.fingerprint },
  };
  const entry = { script: command.script, jointArgs: ['--matrix=risk'] };
  const check = (s = {}, i = {}, x = {}, registered = {}) =>
    verifySceneReceipt(
      { ...selection, ...s },
      { ...item, ...i },
      { ...exec, ...x },
      { ...entry, ...registered },
      'check',
      true,
    );
  assert.equal(check().base, 'artifacts/maintenance/check/matrix/audit-bids/');
  for (const changed of [
    { decision: 'reuse' },
    { status: 'failed' },
    { complete: false },
    { fingerprint: 'wrong' },
  ])
    assert.throws(() => check(changed));
  assert.throws(() => check({}, { script: 'different' }));
  assert.throws(() => check({}, { args: ['other', 'audit-bids'] }));
  assert.throws(() => check({}, {}, { code: 1 }));
  assert.throws(() =>
    check({}, {}, { binding: { ...exec.binding, old: true } }),
  );
  assert.throws(() => check({}, {}, {}, { jointArgs: [] }));
});
test('a camera cannot move a private observation between clients or silently become a public scene', () => {
  const fixtures = [{ scene: 'opening', game: 'ra', seats: 4 }];
  const clients = [{ device: 'phone', scene: 'opening', seat: 2 }];
  const point = {
    scene: 'opening',
    game: 'ra',
    name: 'opening-phone-ready.png',
    label: 'ready',
    device: 'phone',
    seat: 2,
    clientNumber: 1,
    generation: 1,
    branch: 0,
    revision: 7,
    observation: {
      viewport: [390, 844],
      dpr: 1,
      interactions: { clicks: 1, keys: 0, pointers: 1, scrolls: 0, cancels: 0 },
    },
  };
  const read = (patch) =>
    verifySceneShot(
      { audit: { fixtures, clients } },
      { ...point, ...patch },
      true,
    );
  assert.equal(read({}).seats, 4);
  for (const patch of [
    { game: 'uno' },
    { device: 'host' },
    { seat: 0 },
    { seat: 3 },
    { branch: undefined },
    { generation: 0 },
    { clientNumber: 2 },
    { name: 'opening-host-ready.png' },
    { observation: null },
  ])
    assert.throws(() => read(patch));
});
test('hashed image descriptions reject missing bytes, wrong geometry and swapped PNGs', () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRj8AAAAASUVORK5CYII=',
    'base64',
  );
  const row = { width: 1, height: 1, bytes: png.length, sha256: digest(png) };
  verifyImage(png, row);
  for (const patch of [
    { width: 2 },
    { height: 2 },
    { bytes: 5 },
    { sha256: digest('other') },
  ])
    assert.throws(() => verifyImage(png, { ...row, ...patch }));
  assert.throws(() => verifyImage(png.subarray(1), row));
});
test('only like views pair, missing historical identities are not inferred and additions are separate', () => {
  const view = {
    check: 'epochs',
    scene: 'river',
    device: 'desktop',
    clientNumber: 2,
    name: 'river-desktop-won.png',
    width: 1280,
    height: 720,
    net: [1204, 690],
    dpr: 2,
    zoom: '1.25',
    seed: 3,
    seats: 4,
    revision: 67,
    path: 'host/old.png',
  };
  const measured = {
    ...view,
    game: 'ra',
    seat: 2,
    branch: 0,
    generation: 1,
    path: 'host/new.png',
  };
  assert.equal(peerReason(view, measured), null);
  for (const [key, value] of Object.entries({
    game: 'uno',
    seat: 1,
    branch: 3,
    generation: 4,
    dpr: 1,
    seed: 7,
    width: 1920,
    clientNumber: 3,
    revision: 1,
    net: [1204, 689],
  })) {
    assert.equal(peerReason(measured, { ...measured, [key]: value }), key);
  }
  const pair = compareSceneRuns(
    {
      shots: [
        view,
        { ...view, name: 'removed.png' },
        { ...view, name: 'stale.png' },
      ],
      cases: [],
    },
    {
      shots: [
        measured,
        { ...measured, name: 'new.png' },
        { ...measured, name: 'stale.png', revision: 2 },
      ],
      cases: [],
    },
  );
  assert.equal(pair.paired.length, 1);
  assert.equal(pair.paired[0].seatRecorded, false);
  assert.equal(pair.paired[0].branchRecorded, false);
  assert.equal(pair.additions.length, 1);
  assert.equal(pair.changed[0].reason, 'revision');
  assert.equal(pair.missing.length, 1);
});
