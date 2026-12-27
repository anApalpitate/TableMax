import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  rename,
  stat,
  readFile,
  readdir,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { localFile } from '../runner/evidence.mjs';

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Compile every time. Only byte-identical output trees in this task can
// share physical files. Sessions, databases and evidence are always fresh.
export async function materializeScene(taskRoot, build) {
  const output = new Map();
  for (const item of [build].flat()) {
    for (const part of item.output) {
      const name = part.fileName;
      assert(
        !name.includes('\\') &&
          !name.includes(':') &&
          name.split('/').every((p) => p && p !== '.' && p !== '..'),
        'Invalid bundle member',
      );
      const bytes = Buffer.from(
        part.type === 'chunk' ? part.code : part.source,
      );
      assert(!output.has(name), 'Duplicate web asset');
      output.set(name, { bytes, digest: hash(bytes) });
    }
  }
  assert(output.has('index.html'), 'Missing source application');
  const entries = [...output.keys()].sort();
  const signature = hash(
    JSON.stringify(entries.map((key) => [key, output.get(key).digest])),
  );
  const base = localFile(taskRoot, 'web-' + signature);
  const size = entries.reduce(
    (sum, name) => sum + output.get(name).bytes.length,
    0,
  );
  // Multiple local callers can finish a build at once. Make the complete
  // directory visible in one step. A competing output must still pass the
  // full inventory below. Temporary siblings remain under the same task.
  let written = 0;
  const present = async () => {
    try {
      return (await stat(base)).isDirectory();
    } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
  };
  if (!(await present())) {
    const staging = await mkdtemp(join(taskRoot, 'pending-web-'));
    for (const name of entries) {
      const file = localFile(staging, name);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, output.get(name).bytes, { flag: 'wx' });
    }
    written = size;
    // Newly written files can still have a short-lived Windows sharing lock.
    for (let attempt = 0; ; attempt++) {
      try {
        await rename(staging, base);
        break;
      } catch (error) {
        if (
          !['EEXIST', 'ENOTEMPTY', 'EPERM', 'EACCES', 'EBUSY'].includes(
            error.code,
          )
        )
          throw error;
        if (await present()) break;
        if (
          process.platform !== 'win32' ||
          attempt === 5 ||
          !['EPERM', 'EBUSY'].includes(error.code)
        )
          throw error;
        await wait(50 * 2 ** attempt);
      }
    }
  }
  const verify = async () => {
    assert.equal(localFile(taskRoot, 'web-' + signature), resolve(base));
    const actual = [];
    async function visit(dir) {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        assert(!entry.isSymbolicLink(), 'Linked output');
        const file = join(dir, entry.name);
        if (entry.isDirectory()) await visit(file);
        else {
          assert(entry.isFile(), 'Unexpected output');
          actual.push(file.slice(base.length + 1).replaceAll('\\', '/'));
        }
      }
    }
    await visit(base);
    assert.deepEqual(
      actual.sort(),
      entries,
      'Unexpected or missing bundle members',
    );
    for (const name of entries) {
      assert.equal(
        hash(await readFile(localFile(base, name))),
        output.get(name).digest,
        'Changed output ' + name,
      );
    }
  };
  await verify();
  output.forEach((value) => {
    value.bytes = null;
  });
  return {
    webDir: base,
    entries,
    verify,
    binding: {
      signature,
      members: entries.length,
      bytes: size,
      written,
    },
  };
}
