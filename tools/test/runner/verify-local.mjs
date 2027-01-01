import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import {
  activeTask,
  safe,
  recordOutputs,
} from '../../maintenance/task-outputs.mjs';
import { platformPlan } from './platform-plan.mjs';
import { localFile } from './evidence.mjs';
import { preparePlan } from './plan.mjs';
import { cleanCommit, localCoverage } from './source-receipts.mjs';

assertWorkspaceRoot();
if (process.argv.length === 3 && process.argv[2] === '--help') {
  console.log(
    'node tools/test/runner/verify-local.mjs --scope=<scope> <files... | --changes=owned.json | --snapshot=id [--mac-task=id]> [--run]\nPreview by default. --run needs a separate active verification task. See tools/test/desktop/README.md.',
  );
  process.exit(0);
}
const { values, positionals, tokens } = parseArgs({
  options: {
    scope: { type: 'string' },
    changes: { type: 'string' },
    snapshot: { type: 'string' },
    'mac-task': { type: 'string' },
    run: { type: 'boolean' },
  },
  allowPositionals: true,
  tokens: true,
});
const seen = new Set();
for (const token of tokens)
  if (token.kind === 'option') {
    if (!values[token.name]) throw Error('Missing verification option value');
    if (seen.has(token.name)) throw Error('Repeated verification option');
    seen.add(token.name);
  }
if (!values.scope) throw Error('Choose an explicit --scope');
const root = process.cwd();
const sourceCommit = cleanCommit(root);
const apple = process.platform === 'darwin' && process.arch === 'arm64';
const macTask = values['mac-task'];
if (macTask !== undefined && (!apple || !values.snapshot))
  throw Error('Use --mac-task with a local Apple Silicon snapshot only');
async function nativePlan() {
  if (positionals.length || values.changes !== undefined)
    throw Error('Verify a local runtime separately from a change plan');
  if (apple) {
    if (!macTask)
      throw Error('Supply --mac-task from the local Apple Silicon probe');
    const { macRuntimePlan } = await import('../desktop/verify-dual-macos.mjs');
    return macRuntimePlan(root, values.snapshot, values.scope, macTask);
  }
  if (process.platform !== 'win32' || process.arch !== 'x64')
    throw Error('Unsupported local host');
  const { windowsRuntimePlan } =
    await import('../desktop/verify-dual-windows.mjs');
  return windowsRuntimePlan(root, values.snapshot, values.scope);
}
const plan =
  values.snapshot !== undefined
    ? await nativePlan()
    : platformPlan(root, {
        scope: values.scope,
        paths: positionals,
        changes: values.changes
          ? JSON.parse(readFileSync(localFile(root, values.changes)))
          : undefined,
      });
const { tests, ...summary } = plan;
const changes = { version: 1, files: plan.inputs };
const raw = {
  version: 2,
  localSelection: {
    target: plan.target,
    blocked: plan.blocked,
    obligations: plan.obligations,
  },
  tests: sourceCommit
    ? tests.map((item) => ({ ...item, sourceCommit }))
    : tests,
};
const prepared = preparePlan(root, raw, changes, plan.scope, {
  allowEmpty: true,
});
console.log(
  JSON.stringify(
    {
      ...summary,
      sourceCommit,
      eligibleForLocalReceipt: Boolean(sourceCommit && localCoverage(prepared)),
      local: prepared.tests.map(({ id, decision, reason }) => ({
        id,
        decision,
        reason,
      })),
      status: plan.blocked.length ? 'review' : 'preview',
    },
    null,
    2,
  ),
);
if (values.run) {
  if (plan.blocked.length)
    throw Error('Resolve unknown, dynamic or outside-scope items first');
  if (!tests.length) throw Error('No automatic checks for this machine');
  const id = process.env.TABLEMAX_TASK_ID,
    task = activeTask(root, id);
  if (!task) throw Error('Open a verification task before --run');
  if (id === macTask)
    throw Error('Use a separate verification task, not the development task');
  function execute() {
    const base = task.work + '/scratch/verify-' + randomUUID();
    mkdirSync(safe(root, task.work + '/scratch'), { recursive: true });
    const files = [base + '.json', base + '-changes.json'];
    for (const [i, path] of files.entries())
      writeFileSync(safe(root, path), JSON.stringify([raw, changes][i]), {
        flag: 'wx',
      });
    recordOutputs(root, id, 'scratch', files);
    execFileSync(
      process.execPath,
      [
        'tools/test/runner/test-scoped.mjs',
        '--scope=' + plan.scope,
        '--plan=' + files[0],
        '--changes=' + files[1],
      ],
      { stdio: 'inherit', windowsHide: true },
    );
    console.log(
      JSON.stringify({
        local: 'completed',
        pending: plan.pending.length,
        verified: false,
      }),
    );
  }
  if (apple) {
    const { withMacTask } = await import('../../dev/mac-task.mjs');
    await withMacTask(root, id, execute);
  } else execute();
}
