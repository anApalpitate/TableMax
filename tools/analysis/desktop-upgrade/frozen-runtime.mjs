import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { localFile } from '../../test/runner/evidence.mjs';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';

export const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
export async function frozenRuntime({ task, series, baseline, runtime }) {
  assertWorkspaceRoot();
  assert.match(task, /^[a-zA-Z0-9_-]+$/);
  assert.match(series, /^[a-zA-Z0-9_-]+$/);
  const root = process.cwd();
  const work = localFile(root, 'tmp/' + task + '/desktop/' + series);
  const source = localFile(root, runtime);
  assert.ok(
    source.startsWith(localFile(root, 'tmp/' + task + '/desktop') + '\\'),
  );
  const record = JSON.parse(await readFile(localFile(root, baseline), 'utf8'));
  assert.equal(record.shell, 'winforms');
  assert.equal(record.result, 'passed');
  const bytes = await readFile(localFile(root, record.sharedManifest.path));
  assert.equal(sha(bytes), record.sharedManifest.sha256);
  for (const entry of [
    ...JSON.parse(bytes).files.filter((f) => f.path !== 'node'),
    record.host,
    record.metadata,
    record.node,
  ]) {
    const name = [record.host, record.metadata, record.node].includes(entry)
      ? basename(entry.path)
      : entry.path;
    assert.equal(
      sha(await readFile(localFile(source, name))),
      entry.sha256,
      name,
    );
  }
  const evidence = localFile(
    root,
    'artifacts/maintenance/' + task + '/desktop/' + series + '.json',
  );
  await mkdir(work);
  const env = {
    ...process.env,
    TEMP: work,
    TMP: work,
    TABLEMAX_AUTO_MAINTENANCE: '0',
    TABLEMAX_HOST: '127.0.0.1',
    TABLEMAX_PORT: '0',
  };
  const save = async (report) => {
    const text = JSON.stringify(report, null, 2) + '\n';
    await writeFile(evidence, text, { flag: 'wx' });
    if (process.env.TABLEMAX_TEST_OUTPUT_DIR)
      await writeFile(
        join(process.env.TABLEMAX_TEST_OUTPUT_DIR, 'results.json'),
        text,
      );
  };
  return { root, source, record, work, env, save };
}
