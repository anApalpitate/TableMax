import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { inspectAssembly } from '../../dev/runtime-manifest.mjs';
import { localTarget } from '../../dev/doctor.mjs';
import { hash } from '../../maintenance/task-outputs.mjs';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
import { checkSource, cleanCommit } from './source-receipts.mjs';

function sizes(files) {
  return {
    files: files.length,
    bytes: files.reduce((n, f) => n + f.bytes, 0),
    sha256: hash(JSON.stringify(files)),
  };
}

export function handoffSummary(
  { snapshot, assembly, portable },
  commit,
  { peer, detail = false } = {},
) {
  assert.match(
    commit ?? '',
    /^[a-f0-9]{40}$/,
    'Use a clean checkout of the exact candidate',
  );
  assert.match(snapshot.buildVersion, /^1\.\d+\.\d+\.\d+$/);
  const shared = sizes(portable);
  assert.equal(shared.sha256, assembly.sharedRuntime.sha256);
  const reference = [commit, snapshot.buildVersion, shared.sha256].join('/');
  const variants = snapshot.modules
    .flatMap((m) =>
      m.variants?.length ? m.variants.map((v) => m.id + ':' + v.id) : [m.id],
    )
    .sort();
  assert(variants.length && new Set(variants).size === variants.length);
  const summary = {
    version: 1,
    commit,
    target: localTarget(),
    snapshot: snapshot.id,
    buildVersion: snapshot.buildVersion,
    profile: snapshot.sharedRuntime ? 'shared' : 'windows',
    variants,
    shared,
    reference,
    comparison: 'no-peer',
    verified: false,
  };
  if (peer !== undefined) {
    assert.match(
      peer,
      /^[a-f0-9]{40}\/1\.\d+\.\d+\.\d+\/[a-f0-9]{64}$/,
      'Expected COMMIT/BUILD/SHARED-SHA256',
    );
    const [source, version, digest] = peer.split('/');
    summary.comparison =
      source !== commit
        ? 'different-commit'
        : version !== snapshot.buildVersion
          ? 'different-build'
          : digest !== shared.sha256
            ? 'different-payload'
            : 'same-payload';
  }
  if (detail) {
    const groups = new Map();
    for (const file of portable) {
      const game =
        /^(?:web\/games\/([^/]+)\/|(?:bots|games)\/([a-z][a-z0-9-]*)\.cjs(?:\.br)?$)/.exec(
          file.path,
        );
      const key = game
        ? 'game/' + (game[1] ?? game[2])
        : file.path.startsWith('web/')
          ? 'web'
          : file.path;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(file);
    }
    summary.groups = Object.fromEntries(
      [...groups].map(([name, files]) => [name, sizes(files)]),
    );
  }
  return summary;
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const { values, tokens } = parseArgs({
    options: {
      snapshot: { type: 'string' },
      peer: { type: 'string' },
      detail: { type: 'boolean' },
    },
    tokens: true,
  });
  assert(
    tokens.length === Object.keys(values).length &&
      tokens.every((t) => t.kind === 'option' && values[t.name]),
    'Missing or repeated option',
  );
  const root = process.cwd(),
    commit = cleanCommit(root);
  checkSource(root, commit);
  const report = handoffSummary(
    await inspectAssembly(values.snapshot),
    commit,
    values,
  );
  checkSource(root, commit);
  console.log(JSON.stringify(report, null, 2));
  if (values.peer !== undefined && report.comparison !== 'same-payload')
    process.exitCode = 1;
}
