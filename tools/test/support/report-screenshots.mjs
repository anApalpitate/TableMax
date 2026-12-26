// Report-owned PNGs already have a prescribed path and an independent receipt.
// Do not add a sidecar to a sealed installation or an existing evidence tree.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import {
  activeTask,
  allowed,
  recordOutputs,
  safe,
} from '../../maintenance/task-outputs.mjs';

export async function captureReportScreenshot(target, options, purpose) {
  assert(['process', 'formal'].includes(purpose));
  assert(
    options.path.endsWith('.png') && (!options.type || options.type === 'png'),
  );
  const root = process.cwd();
  const path = relative(root, resolve(options.path)).split(sep).join('/');
  const run = process.env.TABLEMAX_TEST_HISTORY_RUN_ID;
  const task =
    purpose === 'process' &&
    run &&
    activeTask(root, process.env.TABLEMAX_TASK_ID);
  if (!task || !allowed(task, 'run-capture', path)) {
    return target.screenshot(options);
  }
  assert(!existsSync(safe(root, path)), 'Use a fresh task capture path');
  const { path: destination, ...capture } = options;
  const image = await target.screenshot({ ...capture, type: 'png' });
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(safe(root, path), image, { flag: 'wx' });
  recordOutputs(root, task.id, 'run-capture', [path], { run });
  return image;
}
