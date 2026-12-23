import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { digest, localFile } from '../runner/evidence.mjs';
import { inventory } from '../../build/module-build.mjs';

/** A source fixture must remain a single verified assembly throughout a run.
 * Deliberately distinct from the sealed delivery/installation proof. */
export async function bindSourceRuntime(sourceRuntime) {
  assert.match(
    sourceRuntime,
    /^tmp\/[a-z0-9-]+\/source-runtime-[A-Za-z0-9]{6}$/,
  );
  const home = localFile(process.cwd(), sourceRuntime);
  const extracted = localFile(home, 'app');
  const manifest = localFile(home, 'source-runtime.json');
  const bytes = await readFile(manifest);
  const record = JSON.parse(bytes);
  assert.equal(record.kind, 'isolated-source-test');
  assert.equal(record.app, extracted);
  assert.equal(record.verification.passed, true);
  const assertUnchanged = async () => {
    assert.equal(digest(await readFile(manifest)), digest(bytes));
    assert.deepEqual(await inventory(extracted), record.files);
  };
  await assertUnchanged();
  return {
    extracted,
    taskRoot: join(home, '..'),
    binding: { sourceRuntime, sha256: digest(bytes) },
    assertUnchanged,
  };
}
