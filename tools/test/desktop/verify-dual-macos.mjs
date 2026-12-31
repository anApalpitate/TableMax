import assert from 'node:assert/strict';
import { constants } from 'node:fs';
import { access, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
import { verifyAppleRuntime } from '../../build/stage-apple-silicon-runtime.mjs';
import { nodeTarget } from '../../build/node-targets.mjs';
import { lock } from '../../build/module-build.mjs';
import { inspectAssembly } from '../../dev/runtime-manifest.mjs';
import {
  buildMacHost,
  checkMacTables,
  macDebugExecutable,
} from '../../dev/mac.mjs';
import { inspectMacRuntime, withMacTask } from '../../dev/mac-task.mjs';
import { activeTask } from '../../maintenance/task-outputs.mjs';
import {
  appleEngineVersion,
  atomicJson,
  digest,
  localFile,
} from '../runner/evidence.mjs';
import { gameIds } from '../registry/domains.mjs';
import { restorePlan } from './restore-plan.mjs';

const target = 'darwin-arm64';
const resultFile = 'native-runtime.json';
const script = 'tools/test/desktop/verify-dual-macos.mjs';
const hostSource = 'apps/desktop/tauri-prototype/';
const localPath = (file) => relative(process.cwd(), file).replaceAll('\\', '/');
function requireMac() {
  assert.equal(
    process.platform + '-' + process.arch,
    target,
    'Use an Apple Silicon Mac',
  );
}

// The archive contains its own Node. Only the marker, licence and executable
// are specific to the staged directory. All product bytes must still agree.
export function compareMacFiles(proof, portable, id) {
  assert.match(id, /^[a-f0-9]{64}$/);
  assert.equal(proof.mode, 'development');
  assert.equal(proof.target, target);
  assert.equal(proof.snapshot, id);
  assert.deepEqual(
    [...new Set(proof.variants.map((v) => v.split(':')[0]))].sort(),
    [...gameIds].sort(),
  );
  assert.equal(new Set(proof.variants).size, proof.variants.length);
  const extras = ['node', 'Node-LICENSE.txt', '.tablemax-development.json'];
  assert.equal(proof.files.length, portable.length + extras.length);
  for (const name of extras)
    assert.equal(proof.files.filter((f) => f.path === name).length, 1);
  assert.equal(
    proof.files.find((f) => f.path === 'node').sha256,
    nodeTarget(target).executableSha256,
  );
  assert.deepEqual(
    proof.files.filter((f) => !extras.includes(f.path)),
    portable,
    'Apple runtime differs from shared outputs',
  );
}

export function arm64Executable(bytes) {
  // Mach-O 64, CPU_TYPE_ARM64, MH_EXECUTE. Cargo is built for this one target.
  assert(
    bytes.length >= 32 &&
      bytes.readUInt32LE(0) === 0xfeedfacf &&
      bytes.readUInt32LE(4) === 0x0100000c &&
      bytes.readUInt32LE(12) === 2,
    'Expected an arm64 Mach-O executable',
  );
  return digest(bytes);
}

async function review(staged, id) {
  const proof = await verifyAppleRuntime(staged.output, staged.manifestSha256);
  const { portable } = await inspectAssembly(id, true);
  compareMacFiles(proof, portable, id);
  const exe = localFile(process.cwd(), macDebugExecutable());
  await access(exe, constants.X_OK);
  const hostSha256 = arm64Executable(await readFile(exe));
  return { proof, exe, hostSha256 };
}

export async function macRuntimePlan(root, id, scope, taskId) {
  requireMac();
  assert.equal(root, process.cwd());
  assert.equal(scope, 'full', 'A complete host check requires --scope=full');
  const staged = inspectMacRuntime(root, taskId, id);
  const { proof, exe } = await review(staged, id);
  const snapshotPath = 'build/snapshots/' + id + '.json';
  const test = {
    id: target + '/restore-all',
    runtime: 'node',
    script,
    args: ['--snapshot=' + id, '--mac-task=' + taskId],
    nativeHost: 'tauri-macos',
    environmentProviders: ['wkwebview', 'apple-sdk'],
    resultFile,
    runtimeFiles: [
      localPath(exe),
      ...proof.files.map((f) => localPath(join(staged.output, f.path))),
      localPath(join(staged.output, 'runtime-manifest.json')),
    ],
    combination: {
      snapshot: id,
      assembly: staged.manifestSha256,
      variants: proof.variants,
    },
    inputs: {
      complete: true,
      files: [
        snapshotPath,
        'build/snapshots/' + id + '-assembly.json',
        'tools/test/desktop/verify-wk-table.js',
        'tools/test/support/service-v1.json',
        'apps/web/package.json',
        'assets/platform/app-icon.ico',
        'assets/platform/app-icon.png',
        ...['Cargo.toml', 'Cargo.lock', 'build.rs', 'tauri.conf.json'].map(
          (n) => hostSource + n,
        ),
      ],
      directories: [hostSource + 'src', hostSource + 'ui'],
    },
  };
  return restorePlan(root, target, snapshotPath, test);
}

export function macReport(
  raw,
  { id, assembly, hostSha256, engineVersion, variants },
) {
  assert.equal(raw.result, 'passed');
  assert.equal(raw.mode, 'development');
  assert.equal(raw.host, 'darwin');
  assert.equal(raw.node, 'bundled-arm64');
  assert.equal(raw.variants, variants.length);
  assert.deepEqual(
    raw.checks.map((c) => c.key),
    variants,
  );
  assert.equal(
    raw.workerDecisions,
    raw.checks.reduce((n, c) => n + c.decisions, 0),
  );
  const checks = raw.checks.map((c) => {
    assert.equal(c.nativeDrains, 2);
    assert.equal(c.serviceDrains, 2);
    assert.equal(c.identity, assembly);
    assert.match(c.release, /^[a-f0-9]{64}$/);
    assert(Number.isSafeInteger(c.decisions) && c.decisions > 0);
    const [game, variant] = c.key.split(':');
    return {
      game,
      variant: variant || null,
      release: c.release,
      decisions: c.decisions,
      drains: c.nativeDrains,
      serviceDrains: c.serviceDrains,
      identity: c.identity,
      engineVersion,
    };
  });
  return {
    version: 1,
    kind: 'native-host',
    result: 'passed',
    nativeHost: 'tauri-macos',
    target,
    node: raw.node,
    hostSha256,
    engineVersion,
    snapshot: id,
    assembly,
    checks,
  };
}

async function runMac(id, taskId) {
  requireMac();
  const root = process.cwd(),
    owner = activeTask(root, process.env.TABLEMAX_TASK_ID);
  assert(
    owner && owner.id !== taskId && process.env.TABLEMAX_TEST_OUTPUT_DIR,
    'Use a separate active verification task',
  );
  const out = localFile(root, process.env.TABLEMAX_TEST_OUTPUT_DIR);
  const prior = inspectMacRuntime(root, taskId, id);
  await withMacTask(root, taskId, async (task) => {
    const staged = task.findRuntime(
      (meta) => meta.mode === 'development' && meta.snapshot === id,
    );
    assert.deepEqual(staged, prior);
    const { proof, exe, hostSha256 } = await review(staged, id);
    const engineVersion = appleEngineVersion();
    // Build with the original locked recipe again and never use a changed host
    // under the old plan. If Cargo changes the binary, replan after a new probe.
    await lock('mac-native-verification', async () => {
      assert.equal(await buildMacHost(staged, { offline: true }), exe);
      assert.equal(
        arm64Executable(await readFile(exe)),
        hostSha256,
        'Rebuild changed the host. Run probe and replan.',
      );
      const result = await checkMacTables(staged, task, exe, { strict: true });
      assert.deepEqual(await review(staged, id), { proof, exe, hostSha256 });
      assert.equal(appleEngineVersion(), engineVersion);
      const proofReport = macReport(result, {
        id,
        assembly: staged.manifestSha256,
        hostSha256,
        engineVersion,
        variants: proof.variants,
      });
      atomicJson(root, join(out, resultFile), proofReport);
      console.log(
        'Restored ' +
          proofReport.checks.length +
          ' variants on WKWebView with the bundled arm64 Node.',
      );
    });
  });
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const { values, tokens } = parseArgs({
    options: { snapshot: { type: 'string' }, 'mac-task': { type: 'string' } },
    tokens: true,
  });
  assert(
    tokens.length === 2 && values.snapshot && values['mac-task'],
    'Provide exactly one snapshot and one Mac task',
  );
  await runMac(values.snapshot, values['mac-task']);
}
