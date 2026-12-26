import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  isDirectExecution,
  assertWorkspaceRoot,
} from '../../shared/workspace-root.mjs';
import { fileRecord, localFile } from './evidence.mjs';
import { inspectImpact } from './inspect-impact.mjs';
import {
  allowsScope,
  parseScope,
  registeredScenes,
  validateBatchScope,
} from './scopes.mjs';
import { parseViewportOptions } from '../support/viewport-matrix.mjs';

const owner = (path) =>
  /^(?:assets\/|tools\/test\/)?games\/([^/]+)\//.exec(path)?.[1];
const slug = (s) => typeof s === 'string' && /^[a-z][a-z0-9-]{0,55}$/.test(s);
const read = (root, p) => JSON.parse(readFileSync(localFile(root, p), 'utf8'));

// Recreate only an existing parameterized scene invocation. Never copy a shell
// command, an arbitrary runtime, a result path, or a caller's old credentials.
function replayCase(root, replay, entries) {
  const [id, caseId, ...extra] = replay.split('/');
  assert(
    !extra.length &&
      /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) &&
      slug(caseId),
    'Expected --replay=run-uuid/case-id',
  );
  const base = 'artifacts/maintenance/test-history/runs/' + id + '/';
  const run = read(root, base + 'results.json');
  const input = read(root, base + 'prepared.json');
  const test = input.tests.find((t) => t.id === caseId);
  assert(
    test &&
      run.runId === id &&
      run.selections.some(
        (s) => s.id === caseId && s.fingerprint === test.binding.key,
      ),
    'Missing original case',
  );
  const entry = entries.find((item) => item.script === test.script);
  assert(
    entry &&
      test.runtime === 'node' &&
      test.nodeArgs?.length === 1 &&
      test.nodeArgs[0] === '--import=tsx',
    'Not a registered scene',
  );
  const [task, round, ...args] = test.args;
  assert(
    slug(task) && /^[a-z][a-z0-9-]{0,69}$/.test(round),
    'Invalid prior task or run',
  );
  const sampling = args[0] === '--joint' ? args.slice(1) : args;
  if (args[0] === '--joint') {
    // Historical joint runs did not seek a document boundary. Preserve those
    // exact inputs; their coverage never includes the newly measured rows.
    const previousMenu =
      entry.jointArgs.at(-1)?.startsWith('--probe=') &&
      sampling.length === entry.jointArgs.length - 1;
    assert.deepEqual(
      sampling,
      previousMenu ? entry.jointArgs.slice(0, -1) : entry.jointArgs,
      'Joint sample settings changed',
    );
  }
  if (sampling.length) {
    assert(
      entry.script.endsWith('/verify-bidding.mjs'),
      'Unsupported scene parameters',
    );
    parseViewportOptions(owner(entry.script), sampling);
  }
  return { entry, args, previous: id + '/' + caseId };
}

export function buildScenePlan(
  root,
  {
    task,
    run,
    scope,
    paths = [],
    anchor,
    only,
    replay,
    changes,
    joint = false,
    sampling = [],
  },
) {
  assert(slug(task) && slug(run), 'Use a short task and unique run name');
  const allowed = parseScope(scope);
  const entries = registeredScenes();
  assert.equal(new Set(entries.map((s) => s.id)).size, entries.length);
  assert(
    [!!only, !!replay, !!anchor, !!joint].filter(Boolean).length <= 1,
    'Choose one of --only, --replay, --joint or --anchor',
  );
  assert(
    only || anchor || replay || paths.length || changes || joint,
    'Specify a path, --changes, --anchor, --only or --replay',
  );
  if (joint)
    assert(!paths.length && !changes, 'A joint check cannot be narrowed');
  if (sampling.length)
    assert(
      only && !joint && !replay,
      'Sampling requires explicit bidding scenes',
    );
  const previous = replay ? replayCase(root, replay, entries) : undefined;
  const list = only?.split(',');
  if (list)
    assert(
      new Set(list).size === list.length &&
        list.every((x) => entries.some((s) => s.id === x)),
      'Unknown or duplicate scene',
    );
  const impact =
    paths.length || changes
      ? inspectImpact(root, { paths, changes, scope })
      : undefined;
  const products = new Set();
  let broad = false;
  for (const file of impact?.inputs ?? []) {
    const id = owner(file.path);
    if (id) products.add('game:' + id);
    else if (
      /^apps\/web\/src\/(components\/(GameLibrary|RoomTable)|screens\/BoxScreen)/.test(
        file.path,
      )
    )
      products.add('box');
    else if (
      /^(packages\/|apps\/|assets\/platform\/|tools\/test\/support\/)/.test(
        file.path,
      )
    )
      broad = true;
  }
  const selected = [],
    outside = [],
    excluded = [];
  for (const entry of entries) {
    const { id, script, anchors, scopes } = entry;
    const direct = impact?.manual.some((c) => c.script === script);
    const relevant =
      broad ||
      direct ||
      (owner(script)
        ? products.has('game:' + owner(script))
        : products.has('box') && scopes.includes('box'));
    const match = joint
      ? true
      : list
        ? list.includes(id)
        : previous
          ? previous.entry.id === id
          : anchor
            ? anchors.includes(anchor) && (!impact || relevant)
            : relevant;
    if (!match) {
      if (relevant) excluded.push(id);
      continue;
    }
    if (!allowsScope(allowed, scopes)) {
      outside.push({ id, scopes });
      continue;
    }
    assert(existsSync(localFile(root, script)), 'Missing verifier ' + script);
    if (sampling.length) {
      assert(
        script.endsWith('/verify-bidding.mjs'),
        'Unsupported scene parameters',
      );
      parseViewportOptions(owner(script), sampling);
    }
    const name = run + '-' + id;
    assert(name.length <= 70, 'Result name too long');
    const args = [
      task,
      name,
      ...(joint
        ? ['--joint', ...entry.jointArgs]
        : (previous?.args ?? sampling)),
    ];
    const prefix =
      'artifacts/maintenance/' +
      task +
      '/' +
      sceneArea(args) +
      '/' +
      name +
      '/';
    selected.push({
      id,
      runtime: 'node',
      script,
      nodeArgs: ['--import=tsx'],
      args,
      envKeys: [
        'TABLEMAX_SCENE_AUDIT',
        'TABLEMAX_SCENE_SWEEP',
        'TABLEMAX_SCENE_SET',
      ],
      evidence: [
        'report.json',
        'inputs.json',
        ...(args.includes('--joint') ? ['screenshot-index.json'] : []),
      ].map((file) => prefix + file),
      inputs: { complete: false },
    });
  }
  if (joint || list || previous)
    assert(!outside.length, 'Explicit case outside scope');
  assert(
    selected.length,
    'No authorized scenes; check paths, anchors and registered scopes',
  );
  validateBatchScope({ version: 1, tests: selected }, scope);
  const inputs = new Map((impact?.inputs ?? []).map((x) => [x.path, x]));
  for (const path of [
    'tools/test/runner/scopes.mjs',
    'tools/test/runner/scene-plan.mjs',
    'tools/test/support/source-table.mjs',
    'tools/test/support/viewport-matrix.mjs',
    ...selected.map((s) => s.script),
  ])
    if (!inputs.has(path)) inputs.set(path, fileRecord(root, path));
  for (const test of selected)
    test.inputs.files = [...inputs.values()]
      .filter((f) => f.sha256 !== null)
      .map((f) => f.path);
  return {
    version: 2,
    tests: selected,
    sceneInputs: { version: 1, files: [...inputs.values()] },
    selection: {
      scope,
      joint,
      anchor,
      previous: previous?.previous,
      outside,
      excluded,
      unknown: impact?.unknown,
      review: impact?.review,
      additional: impact?.checks.map((c) => c.script),
      note: 'Scene checks only. Review dynamic dependencies and other required checks separately. No execution or result reuse.',
    },
  };
}
function sceneArea(args) {
  return args.length > (args[2] === '--joint' ? 3 : 2) ? 'matrix' : 'ui';
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const root = process.cwd();
  const parsed = { paths: [] };
  for (const token of process.argv.slice(2)) {
    if (!token.startsWith('-')) parsed.paths.push(token);
    else if (/^--(matrix|risk|boundary|order|probe)=/.test(token))
      (parsed.sampling ??= []).push(token);
    else if (token === '--write' && !parsed.write) parsed.write = true;
    else if (token === '--joint' && !parsed.joint) parsed.joint = true;
    else {
      const arg = /^--(scope|task|run|anchor|only|replay|changes)=(.+)$/.exec(
        token,
      );
      assert(arg && !(arg[1] in parsed), 'Unknown or duplicate argument');
      parsed[arg[1]] = arg[1] === 'changes' ? read(root, arg[2]) : arg[2];
    }
  }
  const plan = buildScenePlan(root, parsed);
  let output;
  if (parsed.write) {
    output = 'tmp/' + parsed.task + '/' + parsed.run + '.json';
    const file = localFile(root, output);
    for (const test of plan.tests) {
      const result =
        'artifacts/maintenance/' +
        parsed.task +
        '/' +
        sceneArea(test.args) +
        '/' +
        test.args[1];
      assert(!existsSync(localFile(root, result)), 'Use a fresh result name');
    }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(plan, null, 2) + '\n', { flag: 'wx' });
  }
  console.log(
    JSON.stringify({
      ...plan.selection,
      tests: plan.tests.map((t) => t.id),
      output,
    }),
  );
}
