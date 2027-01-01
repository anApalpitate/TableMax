import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
if (isDirectExecution(import.meta.url)) assertWorkspaceRoot();

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  activeTask,
  beginTask,
  recordOutputs,
  recordVerification,
  safe,
  checkRoundBudget,
} from '../../maintenance/task-outputs.mjs';
import { selectUnitTests, validateBatchScope } from './scopes.mjs';

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const usage = [
  'pnpm test -- --scope=<box|shared|tooling|game:id|full> [--list]',
  '  [exact.test.ts ... | exact.test.ts --match=literal | --layer=quick|source|signed]',
  '  [registered.test.mjs ... | --plan=file.json | --preset=rules,ui,resources,tooling --changes=owned.json]',
  'Use one mode per call. --force is available for v2 plans and Node presets.',
  'Preview changed work with node tools/test/runner/inspect-impact.mjs --git',
  'See tools/test/README.md for scope, prerequisites and remaining checks.',
].join('\n');
if (args.length === 1 && args[0] === '--help') {
  console.log(usage);
  process.exit(0);
}
function option(name) {
  const matches = args.filter((arg) => arg.startsWith(`--${name}=`));
  if (matches.length > 1) throw new Error(`Duplicate --${name} option`);
  const value = matches[0]?.slice(name.length + 3);
  if (value !== undefined && !value.trim())
    throw Error('Missing --' + name + ' value');
  return value;
}
const scope = option('scope') ?? process.env.TABLEMAX_TEST_SCOPE;
const planPath = option('plan');
const preset = option('preset');
const listOnly = args.includes('--list');
const changesPath = option('changes');
const force = args.includes('--force');
const layer = option('layer');
const match = option('match');
const filters = args.filter((arg) => !arg.startsWith('--'));
if (
  args.some(
    (arg) =>
      arg.startsWith('--') &&
      !arg.startsWith('--scope=') &&
      !arg.startsWith('--layer=') &&
      !arg.startsWith('--match=') &&
      !arg.startsWith('--plan=') &&
      !arg.startsWith('--changes=') &&
      !arg.startsWith('--preset=') &&
      !['--list', '--force'].includes(arg),
  )
)
  throw new Error(usage);
const nodeFiles = filters.some((file) => file.endsWith('.test.mjs'));
if (
  nodeFiles &&
  (layer ||
    match ||
    planPath ||
    preset ||
    changesPath ||
    !filters.every((file) => file.endsWith('.test.mjs')))
)
  throw Error('Run registered Node tests separately from other selectors');

if ((layer || match) && (planPath || preset || force || changesPath))
  throw Error('Unit layers and case filters cannot modify a verification plan');
if (match && (layer || filters.length !== 1))
  throw Error('--match requires exactly one test file and no layer');

const managed = (id) => {
  if (!id || listOnly || process.env.TABLEMAX_TEST_HISTORY_DIR) return;
  if (!activeTask(process.cwd(), id))
    throw new Error(
      'Open a task before running (see tools/maintenance/README.md or docs/reference/apple-silicon.md): ' +
        id,
    );
  if (process.env.TABLEMAX_TASK_ID && process.env.TABLEMAX_TASK_ID !== id)
    throw new Error('Scene plan belongs to another task');
  process.env.TABLEMAX_TASK_ID = id;
  process.env.TABLEMAX_AUTO_MAINTENANCE = '0';
};
managed(process.env.TABLEMAX_TASK_ID);
let standalone = false;

// Standalone scoped checks have one reader. Multi-round callers explicitly open
// a task. A child sharing its parent's history never closes the parent's files.
function openHistory(TestHistory) {
  const root = process.cwd();
  if (!process.env.TABLEMAX_TEST_HISTORY_DIR) {
    if (!process.env.TABLEMAX_TASK_ID) {
      // The guarded close command requires Windows process ownership checks.
      if (process.platform !== 'win32') return new TestHistory(root);
      const id = 'verify-' + randomUUID();
      beginTask(root, id);
      managed(id);
      standalone = true;
      process.once('beforeExit', () => {
        const task = activeTask(root, id);
        const file = task.output + '/coordinator.json';
        const path = safe(root, file);
        writeFileSync(
          path,
          JSON.stringify({
            schemaVersion: 1,
            phase: 'idle',
            pid: process.pid,
            entrypoint: resolve(process.argv[1]),
            startedAtMs: Date.now() - process.uptime() * 1000,
          }),
          { flag: 'wx' },
        );
        recordOutputs(root, id, 'coordinator', [file]);
        try {
          const output = execFileSync(
            'pwsh.exe',
            [
              '-NoProfile',
              '-NonInteractive',
              '-File',
              resolve(root, 'tools/maintenance/task-close.ps1'),
              'close',
              id,
            ],
            {
              encoding: 'utf8',
              windowsHide: true,
              env: { ...process.env, TABLEMAX_MAINTENANCE_COORDINATOR: path },
            },
          );
          const lines = output.trim().split(/\r?\n/);
          const summary = JSON.parse(lines.at(-1));
          const sweep = JSON.parse(lines[0]).retention;
          if (sweep?.review?.length || sweep?.expired?.length)
            console.log(
              JSON.stringify({
                expired: sweep.expired.length,
                review: sweep.review.length,
              }),
            );
          console.log(JSON.stringify(summary));
          if (summary.residualBytes > 0)
            console.error('Retained output needs review: ' + summary.summary);
        } catch (e) {
          console.error(
            'Task cleanup blocked; inspect ' +
              id +
              ' before closing: ' +
              (e.stderr || e.message),
          );
          process.exitCode = 1;
        }
      });
    }
    checkRoundBudget(root, process.env.TABLEMAX_TASK_ID);
  }
  return new TestHistory(root);
}
if (planPath || preset || nodeFiles) {
  if (preset && (planPath || !changesPath))
    throw new Error('Presets require --changes and cannot include --plan');
  if (filters.length && !nodeFiles)
    throw new Error('Batch plans cannot include Vitest file filters');
  const raw = nodeFiles
    ? (await import('./platform-plan.mjs')).exactNodePlan(
        process.cwd(),
        scope,
        filters,
      )
    : preset
      ? { version: 2 }
      : JSON.parse(readFileSync(planPath, 'utf8'));
  if (
    raw.sceneInputs &&
    raw.tests?.length &&
    raw.tests.every((t) => t.args?.[0] === raw.tests[0].args?.[0])
  )
    managed(raw.tests[0].args[0]);
  if (raw.version === 2) {
    const { preparePlan } = await import('./plan.mjs');
    const { runPlan } = await import('./run-plan.mjs');
    const changes = changesPath
      ? JSON.parse(readFileSync(changesPath, 'utf8'))
      : undefined;
    const plan = preset
      ? (await import('./presets.mjs')).preparePreset(
          process.cwd(),
          preset,
          changes,
          scope,
          { force },
        )
      : preparePlan(process.cwd(), raw, changes, scope, { force });
    if (listOnly) {
      const selection = {
        version: 2,
        scope: plan.scope,
        preset: plan.preset,
        excluded: plan.excluded ?? [],
        timings: plan.timings,
        tests: plan.tests.map((item) => ({
          id: item.id,
          selectedBy: item.selectedBy,
          decision: item.decision,
          reason: item.reason,
          fingerprint: item.binding.key,
          combination: item.combination,
          evidencePath: item.evidencePath,
          gaps: item.binding.value.gaps,
        })),
      };
      if (preset) {
        const { selectionListOutput } = await import('./log-output.mjs');
        console.log((await selectionListOutput(process.cwd(), selection)).text);
      } else console.log(JSON.stringify(selection, null, 2));
    } else {
      const { TestHistory } = await import('./history.mjs');
      const { finishVerificationRound } = await import('./round.mjs');
      const history = openHistory(TestHistory);
      try {
        const report = await runPlan(plan, history, {
          finish: (context) => finishVerificationRound(history.root, context),
        });
        recordVerification(history.root, report);
        if (!standalone || report.run.state !== 'passed')
          console.log(report.output + '/results.json');
        if (report.run.state !== 'passed') process.exitCode = 1;
      } finally {
        history.close();
      }
    }
  } else {
    if (changesPath || force)
      throw new Error('--changes and --force require a version 2 plan');
    const plan = validateBatchScope(raw, scope);
    if (listOnly) console.log(JSON.stringify(plan, null, 2));
    else {
      // Validate the entire selection before constructing history or spawning.
      const { runBatch } = await import('./test-batch.mjs');
      const { TestHistory } = await import('./history.mjs');
      const history = openHistory(TestHistory);
      try {
        const report = await runBatch(plan, history);
        writeFileSync(
          resolve(history.directory, 'runs', report.run.id, 'scope.json'),
          JSON.stringify(
            { scope, tests: plan.tests.map((test) => test.id) },
            null,
            2,
          ) + '\n',
        );
        recordVerification(history.root, report);
        if (report.run.state !== 'passed') process.exitCode = 1;
      } finally {
        history.close();
      }
    }
  }
} else {
  if (changesPath || force)
    throw new Error('--changes and --force require a version 2 plan');
  const selection = selectUnitTests(process.cwd(), scope, filters, layer);
  if (match) selection.match = match;
  if (listOnly) console.log(JSON.stringify(selection, null, 2));
  else if (!selection.selected.length)
    throw new Error(
      'No applicable Vitest tests; choose the required Node/document checks instead',
    );
  else {
    const { TestHistory } = await import('./history.mjs');
    if (layer)
      console.log(
        `Unit layer ${layer}: ${selection.selected.length} selected, ${selection.omitted.length} other in-scope files omitted. See --list for paths. This is not full acceptance.`,
      );
    const { runUnitTests } = await import('./run-unit.mjs');
    const history = openHistory(TestHistory);
    try {
      const report = await runUnitTests(selection.selected, scope, history, {
        standalone,
        layer,
        match,
      });
      recordVerification(history.root, report);
      if (report.run.state !== 'passed') process.exitCode = 1;
    } finally {
      history.close();
    }
  }
}
