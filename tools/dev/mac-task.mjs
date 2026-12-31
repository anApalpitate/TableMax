import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  lstatSync,
  mkdirSync,
} from 'node:fs';
import { basename } from 'node:path';
import {
  activeTask,
  beginTask,
  hash,
  members,
  safe,
  snapshot,
  recordMacSession,
  allowed,
} from '../maintenance/task-outputs.mjs';
import { closeTask } from '../maintenance/task-close.mjs';

// Mac sessions own only their new, private work directories. No Windows
// process enumeration, global cache maintenance or inherited data paths.
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const write = (path, value) =>
  writeFileSync(path, JSON.stringify(value), { flag: 'wx', mode: 0o600 });
const allowedName =
  /^(?:runtime-[a-zA-Z0-9]{6}|(?:dev|signed)-[a-f0-9]{64}|probe-[a-zA-Z0-9]{6})$/;

export function beginMacTask(root, id) {
  assert.match(id, /^mac-[a-z0-9][a-z0-9-]{0,59}$/);
  const owner = beginTask(root, id);
  const task = activeTask(root, id);
  write(safe(root, task.control + '/mac.json'), {
    owner: owner.nonce,
    items: {},
  });
  return owner;
}

function context(root, id) {
  const task = activeTask(root, id);
  assert(task, 'Start a Mac task first');
  const file = safe(root, task.control + '/mac.json');
  const state = read(file);
  assert.equal(state.owner, task.owner.nonce);
  return { task, file, state, lock: safe(root, task.control + '/mac.lock') };
}

function sealed(root, dir) {
  const path = safe(root, dir);
  assert(lstatSync(path).isDirectory());
  const files = members(root, dir)
    .sort()
    .map((p) => snapshot(root, p));
  return {
    digest: hash(JSON.stringify(files)),
    count: files.length,
    bytes: files.reduce((sum, f) => sum + f.bytes, 0),
  };
}

export async function withMacTask(root, id, action) {
  const initial = context(root, id);
  const session = randomUUID();
  write(initial.lock, { pid: process.pid, session });
  try {
    const { task, file, state } = context(root, id);
    const work = safe(root, task.work);
    const directory = (name) => {
      assert(allowedName.test(name), 'Invalid session member');
      return task.work + '/' + name;
    };
    function check(name) {
      assert(Object.hasOwn(state.items, name), 'Not a registered session');
      assert.deepEqual(
        sealed(root, directory(name)),
        state.items[name],
        'Session changed outside its owner',
      );
    }
    function seal(path, staged) {
      const name = basename(path);
      const relative = directory(name);
      assert.equal(path, safe(root, relative));
      state.items[name] = sealed(root, relative);
      if (staged) {
        assert(name.startsWith('runtime-'));
        state.runtimes ??= {};
        state.runtimes[name] = staged;
      }
      const next = file + '.' + session;
      write(next, state);
      renameSync(next, file);
      // Runtimes are immutable. Register the verified web entry immediately so
      // the standard preview can distinguish it from an untracked HTML page.
      if (name.startsWith('runtime-')) recordMacSession(root, id, name);
    }
    // Reuse only an immutable, previously verified member of this task.
    function findRuntime(match) {
      for (const [name, meta] of Object.entries(state.runtimes ?? {})) {
        if (!match(meta)) continue;
        check(name);
        return { ...meta, output: safe(root, directory(name)) };
      }
    }
    function profile(mode, digest) {
      assert(['signed', 'development'].includes(mode));
      const name = (mode === 'signed' ? 'signed' : 'dev') + '-' + digest;
      const path = safe(root, directory(name));
      if (Object.hasOwn(state.items, name)) check(name);
      else mkdirSync(path, { mode: 0o700 });
      return path;
    }
    function preview() {
      const items = Object.keys(state.items).sort();
      for (const name of items) {
        check(name);
        for (const path of members(root, directory(name)))
          assert(
            allowed(task, 'mac-session', path),
            'Unknown session member: ' + path,
          );
      }
      const other = closeTask(root, id);
      const unknown = other.unknown.filter(
        (path) => !items.some((name) => path.startsWith(directory(name) + '/')),
      );
      return {
        id,
        items: state.items,
        unknown,
        otherCount: other.count,
        digest: hash(JSON.stringify([state, other.digest])),
      };
    }
    function close(digest) {
      const before = preview();
      assert.equal(
        before.digest,
        digest,
        'Review the current preview before closing',
      );
      assert(!before.unknown.length, 'Unregistered task inputs remain');
      for (const name of Object.keys(state.items))
        if (!name.startsWith('runtime-')) recordMacSession(root, id, name);
      const result = closeTask(root, id, { apply: true });
      unlinkSync(file);
      return {
        id,
        status: result.status,
        removedFiles: result.count,
        retained: result.retained.length,
        unknown: result.unknown,
      };
    }
    return await action({
      work,
      findRuntime,
      seal,
      profile,
      preview,
      close,
      session,
      control: safe(root, task.control),
    });
  } finally {
    if (read(initial.lock).session === session) unlinkSync(initial.lock);
  }
}

export function requestMacStop(root, id) {
  const { task, lock } = context(root, id);
  const { session, pid } = read(lock);
  assert.match(session, /^[a-f0-9-]{36}$/);
  assert(Number.isSafeInteger(pid) && pid > 0);
  process.kill(pid, 0);
  const request = safe(root, task.control + '/' + session + '.stop');
  if (!existsSync(request)) write(request, { session });
  return { id, requested: true };
}
