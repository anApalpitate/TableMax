import test from 'node:test';
import assert from 'node:assert/strict';
import { hash } from '../../maintenance/task-outputs.mjs';
import { sharedMembers } from '../../dev/runtime-manifest.mjs';
import { handoffSummary } from './runtime-handoff.mjs';

const commit = 'b'.repeat(40);
function fixture(onlyShared = false) {
  const file = (path) => ({
    path,
    bytes: Buffer.byteLength(path),
    sha256: hash(path),
  });
  const portable = [
    'modules.json',
    'bot-worker.cjs',
    'server.cjs',
    'server.cjs.br',
    'web/index.html',
    'web/catalog.json',
    'games/uno.cjs',
    'bots/uno.cjs.br',
    'web/games/uno/resources/示例.webp',
  ].map(file);
  const units = onlyShared
    ? []
    : [
        { id: 'platform-native', files: [file('TableMax.exe')] },
        { id: 'platform-node', files: [file('node.exe')] },
      ];
  const files = onlyShared
    ? portable
    : [
        ...portable,
        ...units.flatMap((u) => u.files),
        file('.tablemax-development.json'),
        file('package.json'),
      ];
  const snapshot = {
    id: (onlyShared ? '0' : '1').repeat(64),
    units,
    buildVersion: '1.0.9.4',
    modules: [
      { id: 'uno' },
      { id: 'avalon', variants: [{ id: 'configured' }] },
    ],
    ...(onlyShared ? { sharedRuntime: true } : {}),
  };
  const assembly = {
    snapshot: snapshot.id,
    files,
    sha256: hash(JSON.stringify(files)),
    sharedRuntime: {
      files: structuredClone(portable),
      sha256: hash(JSON.stringify(portable)),
    },
  };
  return { snapshot, assembly, files: structuredClone(files), portable };
}

test('compare exact shared bytes across two packaging modes without accepting a local snapshot as host proof', () => {
  const desktop = fixture(),
    shared = fixture(true);
  for (const { snapshot, assembly, files, portable } of [desktop, shared])
    assert.deepEqual(sharedMembers(snapshot, assembly, files), portable);
  const win = handoffSummary(desktop, commit);
  const other = handoffSummary(shared, commit, {
    peer: win.reference,
    detail: true,
  });
  assert.equal(other.comparison, 'same-payload');
  assert.deepEqual(other.variants, ['avalon:configured', 'uno']);
  assert.equal(other.shared.files, 9);
  assert.equal(other.groups['game/uno'].files, 3);
  assert.equal(other.groups['server.cjs.br'].files, 1);
  assert.equal(other.groups['bot-worker.cjs'].files, 1);
  assert(!other.verified);
  assert.notEqual(other.snapshot, win.snapshot);
  assert.equal(other.reference, win.reference);
  assert(!JSON.stringify(other).includes('示例.webp'));
  assert.throws(() => handoffSummary(shared, null));
  assert.throws(() =>
    handoffSummary(shared, commit, { peer: '--command=anything' }),
  );
  assert.equal(
    handoffSummary(shared, 'c'.repeat(40), { peer: win.reference }).comparison,
    'different-commit',
  );
  shared.snapshot.buildVersion = '1.0.9.5';
  assert.equal(
    handoffSummary(shared, commit, { peer: win.reference }).comparison,
    'different-build',
  );
  shared.snapshot.buildVersion = '1.0.9.4';
  shared.portable[3].sha256 = hash('new service');
  shared.assembly.sharedRuntime.sha256 = hash(JSON.stringify(shared.portable));
  assert.equal(
    handoffSummary(shared, commit, { peer: win.reference }).comparison,
    'different-payload',
  );
});

test('neither a stale inventory nor a reduced, rehashed portable subset is accepted', () => {
  for (const change of [
    (x) => x.files.pop(),
    (x) => x.files.reverse(),
    (x) => x.snapshot.units.pop(),
    (x) => (x.assembly.snapshot = '9'.repeat(64)),
    (x) => (x.assembly.sha256 = '0'.repeat(64)),
    (x) => (x.assembly.sharedRuntime.sha256 = '0'.repeat(64)),
    (x) => (x.snapshot.sharedRuntime = true),
    (x) => (x.snapshot.units[0].files[0].sha256 = hash('later')),
    (x) => {
      const s = x.assembly.sharedRuntime;
      s.files = s.files.filter((f) => f.path !== 'server.cjs.br');
      s.sha256 = hash(JSON.stringify(s.files));
    },
    (x) => {
      x.files.push({ ...x.files[0], path: 'MODULES.json' });
      x.assembly.files = structuredClone(x.files);
      x.assembly.sha256 = hash(JSON.stringify(x.files));
    },
    (x) => {
      const f = x.files.find((f) => f.path === 'TableMax.exe');
      f.sha256 = hash('changed');
      x.assembly.files = x.files;
      x.assembly.sha256 = hash(JSON.stringify(x.files));
    },
  ]) {
    const x = fixture();
    change(x);
    assert.throws(() => sharedMembers(x.snapshot, x.assembly, x.files));
  }
});
