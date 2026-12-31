import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { activeTask, beginTask, safe } from '../maintenance/task-outputs.mjs';
import { windowsInventory } from '../maintenance/policies/windows.mjs';
import { closeTask } from '../maintenance/task-close.mjs';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const write = (path, data) =>
  writeFileSync(path, JSON.stringify(data), { flag: 'wx', mode: 0o600 });
function paths(root, id) {
  assert.match(id, /^win-[a-z0-9][a-z0-9-]{0,59}$/);
  const task = activeTask(root, id);
  assert(task, 'Unknown Windows session');
  const state = safe(root, task.control + '/windows.json');
  const lock = safe(root, task.control + '/windows.lock');
  return { task, state, lock };
}

export function beginWindowsTask(root, id) {
  assert.match(id, /^win-[a-z0-9][a-z0-9-]{0,59}$/);
  const owner = beginTask(root, id);
  const { state } = paths(root, id);
  write(state, { owner: owner.nonce, mode: null, build: null, seal: null });
}

// Control writes are exclusive and keyed by a launch nonce, never a process
// name. A late request cannot stop the next use of the same profile.
export function requestWindowsStop(root, id) {
  const { task, lock } = paths(root, id);
  const { session, owner, pid } = read(lock);
  assert.equal(owner, task.owner.nonce);
  assert.match(session, /^[a-f0-9-]{36}$/);
  assert(Number.isSafeInteger(pid) && pid > 0);
  process.kill(pid, 0);
  const request = safe(root, task.control + '/' + session + '.stop');
  if (!existsSync(request)) write(request, { session });
  return { id, requested: true };
}

export async function withWindowsTask(root, id, action) {
  const { task, state, lock } = paths(root, id);
  const session = randomUUID();
  write(lock, { owner: task.owner.nonce, pid: process.pid, session });
  const request = safe(root, task.control + '/' + session + '.stop');
  try {
    const meta = read(state);
    let started = false;
    assert.equal(meta.owner, task.owner.nonce);
    const profile = safe(root, task.work + '/profile');
    const check = () => {
      const current = windowsInventory(root, task);
      if (meta.seal)
        assert.equal(
          current.digest,
          meta.seal,
          'Session changed outside its owner',
        );
      else
        assert(
          !current.files.length && !current.dirs.length,
          'Session did not complete normally',
        );
      return current;
    };
    const save = () => {
      const next = state + '.' + session;
      write(next, meta);
      renameSync(next, state);
    };
    return await action({
      stopped: () => existsSync(request),
      start(build, mode = 'dev') {
        assert(!started, 'Session already started');
        assert(['probe', 'dev'].includes(mode), 'Unknown session mode');
        assert.match(build, /^[0-9a-f]{64}$/);
        check();
        if (meta.mode)
          assert.equal(mode, meta.mode, 'Use a new task for a different mode');
        if (meta.build)
          assert.equal(
            build,
            meta.build,
            'Use a new task for a different build',
          );
        else mkdirSync(profile);
        meta.build = build;
        meta.mode = mode;
        meta.seal = null;
        save();
        started = true;
        return profile;
      },
      seal() {
        assert(
          started && meta.build && existsSync(profile),
          'Session not started',
        );
        started = false;
        meta.seal = windowsInventory(root, task).digest;
        save();
      },
      preview() {
        const { files, digest } = check();
        closeTask(root, id, { windowsSession: { session, digest } });
        return {
          id,
          digest,
          count: files.length,
          bytes: files.reduce((n, f) => n + f.bytes, 0),
          build: meta.build,
          mode: meta.mode,
        };
      },
      close(digest) {
        const current = check();
        assert.equal(
          digest,
          current.digest,
          'Review current preview before closing',
        );
        const result = closeTask(root, id, {
          apply: true,
          windowsSession: { session, digest },
        });
        return { id, status: result.status, removed: current.files.length };
      },
    });
  } finally {
    if (read(lock).session === session) {
      if (existsSync(request)) unlinkSync(request);
      unlinkSync(lock);
    }
  }
}
