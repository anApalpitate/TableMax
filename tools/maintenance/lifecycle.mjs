import { spawn } from 'node:child_process';
import {
  mkdirSync,
  openSync,
  closeSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  rmdirSync,
  unlinkSync,
} from 'node:fs';
import { resolve, relative, dirname } from 'node:path';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { activeTask, safe, snapshot } from './task-outputs.mjs';

// Only the coordinator that created a fresh directory can retire its own
// disposable wrappers. Actual deletion records and blocked runs stay intact.
export function finishCoordinator(root, output, owner) {
  const dir = relative(root, output).replaceAll('\\', '/');
  assert(
    /^artifacts\/maintenance\/v\d+\.\d+\.\d+\/automatic-maintenance\/\d+-[a-f0-9-]{36}$/.test(
      dir,
    ),
  );
  const json = (name) =>
    JSON.parse(
      readFileSync(safe(root, dir + '/' + name), 'utf8').replace(/^\uFEFF/, ''),
    );
  assert.deepEqual(snapshot(root, dir + '/coordinator.json'), owner);
  assert.equal(json('coordinator.json').pid, process.pid);
  const result = json('result.json');
  if (
    result.result !== 'completed' ||
    result.errors?.length ||
    result.capacity?.result === 'blocked'
  )
    return false;
  const files = ['coordinator.json', 'task.log', 'result.json'].map((name) =>
    snapshot(root, dir + '/' + name),
  );
  if (result.cachePlanSha256) {
    const plan = snapshot(root, dir + '/cache-plan.json');
    assert.equal(plan.sha256, result.cachePlanSha256);
    files.push(plan);
  }
  if (readdirSync(safe(root, dir)).length !== files.length) return false;
  for (const f of files) assert.deepEqual(snapshot(root, f.path), f);
  for (const f of files) {
    assert.deepEqual(snapshot(root, f.path), f);
    unlinkSync(safe(root, f.path));
  }
  rmdirSync(safe(root, dir));
  return true;
}
let scheduled = false;
// Only a final idle coordinator remains alive while its maintenance child runs.
export function scheduleMaintenance() {
  if (
    scheduled ||
    activeTask(process.cwd(), process.env.TABLEMAX_TASK_ID) ||
    process.platform !== 'win32' ||
    process.env.TABLEMAX_MAINTENANCE_CHILD === '1' ||
    process.env.TABLEMAX_AUTO_MAINTENANCE === '0'
  )
    return;
  scheduled = true;
  const root = resolve('.');
  process.once('beforeExit', () => {
    let log;
    try {
      const { version } = JSON.parse(
        readFileSync(resolve(root, 'package.json'), 'utf8'),
      );
      const output = resolve(
        root,
        `artifacts/maintenance/v${version}/automatic-maintenance`,
        `${Date.now()}-${randomUUID()}`,
      );
      safe(root, relative(root, output).replaceAll('\\', '/'));
      mkdirSync(dirname(output), { recursive: true });
      mkdirSync(output);
      const coordinator = resolve(output, 'coordinator.json');
      writeFileSync(
        coordinator,
        JSON.stringify({
          schemaVersion: 1,
          phase: 'idle',
          pid: process.pid,
          entrypoint: process.argv[1] ? resolve(process.argv[1]) : null,
          startedAtMs: Date.now() - process.uptime() * 1000,
          recordedAtUtc: new Date().toISOString(),
        }),
        { flag: 'wx' },
      );
      const owner = snapshot(
        root,
        relative(root, coordinator).replaceAll('\\', '/'),
      );
      log = openSync(resolve(output, 'task.log'), 'wx');
      const child = spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-NonInteractive',
          '-File',
          resolve(root, 'tools/maintenance/finish-task.ps1'),
          '-CoordinatorPath',
          coordinator,
          '-OutputDirectory',
          output,
        ],
        {
          cwd: root,
          windowsHide: true,
          stdio: ['ignore', log, log],
          env: { ...process.env, TABLEMAX_MAINTENANCE_CHILD: '1' },
        },
      );
      child.on('error', (error) =>
        console.error(
          'Automatic maintenance could not start: ' + error.message,
        ),
      );
      child.on('close', (code) => {
        try {
          if (code === 0 && finishCoordinator(root, output, owner)) return;
        } catch (e) {
          console.error(e.message);
        }
        console.error('Review retained maintenance output: ' + output);
      });
    } catch (error) {
      console.error('Automatic maintenance preserved files: ' + error.message);
    } finally {
      if (log !== undefined) closeSync(log);
    }
  });
}
