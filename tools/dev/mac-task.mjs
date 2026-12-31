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
  mkdtempSync,
} from 'node:fs';
import { basename, join } from 'node:path';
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
import { macSessionRoot as allowedName } from '../maintenance/policies/macos.mjs';

// Mac sessions own only their new, private work directories. No Windows
// process enumeration, global cache maintenance or inherited data paths.
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const write = (path, value) =>
  writeFileSync(path, JSON.stringify(value), { flag: 'wx', mode: 0o600 });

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

function sealed(root, task, dir) {
  const path = safe(root, dir);
  assert(lstatSync(path).isDirectory());
  const files = members(root, dir)
    .sort()
    .map((p) => {
      assert(allowed(task, 'mac-session', p), 'Unknown session member: ' + p);
      return snapshot(root, p);
    });
  return {
    digest: hash(JSON.stringify(files)),
    count: files.length,
    bytes: files.reduce((sum, f) => sum + f.bytes, 0),
  };
}

function sessionDirectory(task, name) {
  assert(allowedName.test(name), 'Invalid session member');
  return task.work + '/' + name;
}

function checkSealed(root, task, state, name) {
  assert(Object.hasOwn(state.items, name), 'Not a registered session');
  assert.deepEqual(
    sealed(root, task, sessionDirectory(task, name)),
    state.items[name],
    'Session changed outside its owner',
  );
}

// Preview must never create a control lock or a profile. Recheck the same
// immutable runtime under the session lock before executing the native run.
export function inspectMacRuntime(root, id, snapshotId) {
  assert.match(id, /^mac-[a-z0-9][a-z0-9-]{0,59}$/);
  assert.match(snapshotId, /^[a-f0-9]{64}$/);
  const { task, state, lock } = context(root, id);
  assert(!existsSync(lock), 'Mac task is active');
  const entries = Object.entries(state.runtimes ?? {}).filter(
    ([, meta]) => meta.mode === 'development' && meta.snapshot === snapshotId,
  );
  assert.equal(
    entries.length,
    1,
    'Expected one local development runtime for this snapshot',
  );
  const [name, meta] = entries[0];
  assert(name.startsWith('runtime-'));
  assert.match(meta.manifestSha256, /^[a-f0-9]{64}$/);
  checkSealed(root, task, state, name);
  assert(!existsSync(lock), 'Mac task became active');
  return { ...meta, output: safe(root, sessionDirectory(task, name)) };
}

export async function withMacTask(root, id, action) {
  const initial = context(root, id);
  const session = randomUUID();
  write(initial.lock, { pid: process.pid, session });
  try {
    const { task, file, state } = context(root, id);
    const work = safe(root, task.work);
    const directory = (name) => sessionDirectory(task, name);
    const check = (name) => checkSealed(root, task, state, name);
    function seal(path, staged) {
      const name = basename(path);
      const relative = directory(name);
      assert.equal(path, safe(root, relative));
      state.items[name] = sealed(root, task, relative);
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
    // A failed disposable probe is still ours to review. Its inventory is
    // never a save receipt and it is never selected as a development profile.
    async function probe(run) {
      const path = mkdtempSync(join(work, 'probe-'));
      const before = lstatSync(path, { bigint: true });
      function register() {
        const after = lstatSync(path, { bigint: true });
        assert(
          after.isDirectory() &&
            before.dev === after.dev &&
            before.ino === after.ino,
          'Probe directory was replaced',
        );
        seal(path);
      }
      let result;
      try {
        result = await run(path);
      } catch (failure) {
        try {
          register();
        } catch (error) {
          throw new AggregateError(
            [failure, error],
            failure.message + ' — ' + error.message,
            { cause: error },
          );
        }
        throw failure;
      }
      register();
      return result;
    }
    function preview() {
      const items = Object.keys(state.items).sort();
      for (const name of items) check(name);
      const other = closeTask(root, id);
      const unknown = other.unknown.filter(
        (path) => !items.some((name) => path.startsWith(directory(name) + '/')),
      );
      return {
        id,
        items: state.items,
        unknown,
        otherCount: other.count,
        retained: other.retained.map((item) => item.path),
        retainedBytes: other.retainedBytes,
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
      const result = closeTask(root, id, {
        apply: true,
        macSession: { session, digest: hash(JSON.stringify(state)) },
      });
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
      probe,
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
