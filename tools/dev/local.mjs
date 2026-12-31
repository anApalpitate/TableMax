import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../shared/workspace-root.mjs';
import { diagnose, localTarget, localArchive } from './doctor.mjs';

const help = `From the repository root:
  node tools/dev/local.mjs doctor
  node tools/dev/local.mjs build-shared
  node tools/dev/local.mjs dev [--task=<previous id>] [--lan]
  node tools/dev/local.mjs probe [--task=<previous id>]
  node tools/dev/local.mjs tables [--task=<previous id>]  (Apple Silicon)
  node tools/dev/local.mjs stop --task=<id>
  node tools/dev/local.mjs preview --task=<id>
  node tools/dev/local.mjs close --task=<id> --digest=<preview SHA-256>`;

export function parseLocal(argv, target = localTarget()) {
  if (!['darwin-arm64', 'win32-x64'].includes(target))
    throw Error('Unsupported development target');
  const [action, ...args] = argv;
  const options = {
    doctor: [],
    'build-shared': [],
    dev: ['task', 'lan'],
    probe: ['task'],
    tables: ['task'],
    stop: ['task'],
    preview: ['task'],
    close: ['task', 'digest'],
  };
  if (!Object.hasOwn(options, action)) throw Error(help);
  if (action === 'tables' && target !== 'darwin-arm64')
    throw Error(
      'For Windows tables use tools/test/runner/verify-local.mjs --scope=full --snapshot=<id>',
    );
  const { tokens, values } = parseArgs({
    args,
    options: Object.fromEntries(
      options[action].map((k) => [
        k,
        { type: k === 'lan' ? 'boolean' : 'string' },
      ]),
    ),
    tokens: true,
  });
  const seen = new Set();
  for (const t of tokens) {
    if (t.kind !== 'option' || !values[t.name] || seen.has(t.name))
      throw Error('Missing or repeated option');
    seen.add(t.name);
  }
  const prefix = target === 'darwin-arm64' ? 'mac-' : 'win-';
  const create = ['dev', 'probe', 'tables'].includes(action) && !values.task;
  if (
    values.task &&
    (!values.task.startsWith(prefix) ||
      !/^(mac|win)-[a-z0-9][a-z0-9-]{0,59}$/.test(values.task))
  )
    throw Error('Wrong platform or invalid task');
  if (['stop', 'preview', 'close'].includes(action) && !values.task)
    throw Error('Supply --task');
  if (action === 'close' && !/^[0-9a-f]{64}$/.test(values.digest ?? ''))
    throw Error('Supply --digest from preview');
  return {
    action,
    target,
    create,
    task: create ? prefix + randomUUID() : values.task,
    lan: values.lan ?? false,
    digest: values.digest,
  };
}

export async function localMain(argv) {
  assertWorkspaceRoot();
  if (argv.length === 1 && argv[0] === '--help') return console.log(help);
  const v = parseLocal(argv);
  if (v.action === 'build-shared') {
    const { buildProject } = await import('../build/build.mjs');
    const result = await buildProject([
      '--production',
      '--shared-runtime',
      '--dual',
    ]);
    return console.log(
      JSON.stringify({ snapshot: result.id, output: result.output }),
    );
  }
  if (['doctor', 'dev', 'probe', 'tables'].includes(v.action)) {
    const report = await diagnose();
    if (!report.ready || v.action === 'doctor') {
      console.log(JSON.stringify(report, null, 2));
      if (!report.ready) process.exitCode = 1;
      return;
    }
  }
  if (v.create)
    console.log(JSON.stringify({ task: v.task, platform: v.target }));
  if (v.target === 'win32-x64') {
    const { windowsMain } = await import('./windows-local.mjs');
    return windowsMain(v);
  }
  const { macMain } = await import('./mac.mjs');
  const task = '--task=' + v.task;
  if (v.create) await macMain(['task', 'begin', task]);
  if (v.action === 'stop') return macMain(['stop', task]);
  if (['close', 'preview'].includes(v.action))
    return macMain([
      'task',
      v.action,
      task,
      ...(v.digest ? ['--digest=' + v.digest] : []),
    ]);
  return macMain(
    [
      v.action,
      task,
      '--node-archive=' + localArchive(v.target),
      ...(v.lan ? ['--lan'] : []),
    ],
    { dual: true },
  );
}
if (isDirectExecution(import.meta.url))
  localMain(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
