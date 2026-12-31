import assert from 'node:assert/strict';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { safe, hash, snapshot } from '../task-outputs.mjs';

const profileFile =
  /^(?:\.tablemax-data\.json|TableMax\.config\.json|(?:display|network)-settings\.json|(?:room|foundation)\.sqlite(?:-wal|-shm)?|logs\/(?:desktop|service)\.log|learning\/(?:preferences\.json|uno-decisions-v1\.jsonl))$/;

// The service materializes a development-only game cache in the fresh
// session. A directory name alone can never authorize unrelated game data.
function developmentCache(root, base) {
  const index = base + '/games/index.json';
  if (!lstatSync(safe(root, base + '/games'), { throwIfNoEntry: false }))
    return;
  const file = snapshot(root, index);
  const state = JSON.parse(readFileSync(safe(root, index)));
  assert.equal(state.schemaVersion, 1);
  const allowed = new Map([[index, { size: file.bytes, sha256: file.sha256 }]]);
  const dirs = new Set([
    base + '/games',
    base + '/games/.staging',
    base + '/games/.transactions',
  ]);
  for (const release of Object.values(state.releases)) {
    assert(
      release.development === true && release.releaseTag === 'development',
      'Non-development release',
    );
    assert.match(release.gameId, /^[a-z][a-z0-9-]+$/);
    for (const id of [release.code, ...release.resources]) {
      const blob = state.blobs[id];
      assert.match(id, /^[a-f0-9]{64}$/);
      assert(
        blob?.id === id && blob.releaseTag === 'development',
        'Unexpected game cache blob',
      );
      for (const item of blob.files) {
        assert(
          /^(?:(?:games|bots)\/[a-z0-9-]+\.cjs(?:\.br)?|web\/(?:metadata|resources|web)\/.+)$/.test(
            item.path,
          ),
          'Unknown game cache path',
        );
        const path =
          base + '/games/' + release.gameId + '/blobs/' + id + '/' + item.path;
        allowed.set(path, item);
        for (
          let d = path.slice(0, path.lastIndexOf('/'));
          !dirs.has(d);
          d = d.slice(0, d.lastIndexOf('/'))
        )
          dirs.add(d);
      }
    }
  }
  return { allowed, dirs };
}

// Only the task's new data tree may be sealed. Account for empty directories,
// reject links/hardlinks, and recheck every file before unlinking it.
export function windowsInventory(root, task) {
  const files = [],
    dirs = [];
  const cache = developmentCache(root, task.work + '/profile');
  function visit(base) {
    for (const name of readdirSync(safe(root, base)).sort()) {
      const path = base + '/' + name;
      const location = safe(root, path);
      const relative = path.slice(task.work.length + 1);
      assert(
        relative === 'profile' || relative.startsWith('profile/'),
        'Unknown task member',
      );
      if (lstatSync(location).isDirectory()) {
        assert(
          /^profile(?:\/(?:learning|logs))?$/.test(relative) ||
            cache?.dirs.has(path),
          'Unknown session directory',
        );
        visit(path);
        dirs.push(path);
      } else {
        assert(
          (profileFile.test(relative.slice(8)) || cache?.allowed.has(path)) &&
            !/(?:^|\/)(?:credentials|private-keys|secrets\.json|credentials\.json|local state|(?:cookies|login data|\.env)[^/]*)(?:\/|$)|\.(?:key|pem|pfx|p12)$/i.test(
              relative,
            ),
          'Unknown session file: ' + relative,
        );
        const file = snapshot(root, path);
        if (cache?.allowed.has(path)) {
          const expected = cache.allowed.get(path);
          assert(
            file.bytes === expected.size && file.sha256 === expected.sha256,
            'Unexpected development bytes',
          );
          cache.allowed.delete(path);
        }
        files.push(file);
      }
    }
  }
  visit(task.work);
  assert(!cache?.allowed.size, 'Missing development cache member');
  assert.equal(
    readdirSync(safe(root, task.output)).length,
    0,
    'Unrelated outputs in session',
  );
  return {
    files,
    dirs,
    digest: hash(JSON.stringify({ owner: task.owner.nonce, files, dirs })),
  };
}

export function sealedWindowsEntry(root, task, session) {
  assert.match(task.id, /^win-[a-z0-9][a-z0-9-]{0,59}$/);
  assert.match(session, /^[0-9a-f-]{36}$/);
  const file = task.control + '/windows.json';
  const owner = task.owner.nonce;
  const lock = task.control + '/windows.lock';
  const read = (p) => JSON.parse(readFileSync(safe(root, p)));
  assert.deepEqual(
    read(lock),
    { owner, pid: process.pid, session },
    'Invalid Windows session lock',
  );
  const receipt = snapshot(root, file);
  const state = read(file);
  assert.equal(state.owner, owner);
  const { files, dirs, digest } = windowsInventory(root, task);
  if (state.build === null) {
    assert(
      !files.length &&
        !dirs.length &&
        state.seal === null &&
        state.mode === null,
      'Unowned directory',
    );
  } else {
    assert(['probe', 'dev'].includes(state.mode), 'Invalid session mode');
    assert.match(state.build, /^[0-9a-f]{64}$/);
    assert.equal(digest, state.seal, 'Session changed outside its owner');
  }
  return {
    kind: 'windows-session',
    receipt,
    files,
    dirs,
    details: { build: state.build, digest },
  };
}
