import assert from 'node:assert/strict';
import { lstat, readdir, realpath, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { createGameRegistry } from '../../../apps/server/src/game-registry.ts';
import { PROJECT_GAME_PUBLIC_KEY } from '../../../apps/server/src/game-packages/project-public-key.ts';
import { PackageStore } from '../../../apps/server/src/game-packages/store.ts';
import { noLinks } from '../../release/installation-evidence.mjs';
import { hash } from '../../release/installation-toolchain.mjs';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
import { qualifiedModelTarget } from './promote-qualified-bot-model.ts';
import { probeQualifiedBotRuntime } from './qualified-bot-runtime.ts';
import { readAcceptedRuntime, readTrusted } from './accepted-bot-runtime.mjs';

export { readAcceptedRuntime };

function contains(parent, child) {
  const ref = relative(parent, child);
  return !isAbsolute(ref) && ref !== '..' && !ref.startsWith('..' + sep);
}

async function main() {
  assertWorkspaceRoot();
  const { values } = parseArgs({
    options: {
      candidate: { type: 'string' },
      'installation-proof': { type: 'string' },
      'verification-dir': { type: 'string' },
      game: { type: 'string' },
      variant: { type: 'string' },
      seats: { type: 'string' },
      setup: { type: 'string' },
      model: { type: 'string' },
      calibration: { type: 'string' },
      comparison: { type: 'string' },
      out: { type: 'string' },
    },
  });
  for (const required of [
    'candidate',
    'installation-proof',
    'verification-dir',
    'game',
    'seats',
    'model',
    'calibration',
    'comparison',
    'out',
  ])
    assert.ok(values[required], `Specify --${required}`);
  const workspace = values['verification-dir'];
  await noLinks(workspace);
  assert.ok((await lstat(workspace)).isDirectory());
  assert.equal(
    (await readdir(workspace)).length,
    0,
    'Verification directory must be empty',
  );
  const runtime = await readAcceptedRuntime(
    values.candidate,
    values['installation-proof'],
  );
  const workRoot = await realpath(workspace);
  const outputParent = dirname(resolve(values.out));
  await noLinks(outputParent);
  assert.ok(
    !contains(runtime.root, await realpath(outputParent)),
    'Write the report outside the preserved runtime',
  );
  assert.ok(
    !contains(runtime.root, workRoot) && !contains(workRoot, runtime.root),
    'Use a verification directory outside the installed runtime',
  );
  const [model, calibration, comparison] = await Promise.all(
    [values.model, values.calibration, values.comparison].map(readTrusted),
  );
  const candidate = JSON.parse(model);
  const requestedSetup =
    values.setup === undefined ? undefined : JSON.parse(values.setup);
  const seatCount = Number(values.seats);
  const store = new PackageStore({
    root: join(workRoot, 'packages'),
    publicKey: PROJECT_GAME_PUBLIC_KEY,
    protectedReleaseIds: () => [],
  });
  await store.importPreinstalled(join(runtime.root, 'preinstalled-games'));
  assert.equal(store.currentMappingSha256, runtime.mappingSha256);
  const registry = createGameRegistry(false, store);
  const game = await registry.load(values.game, values.variant);
  const { binding } = qualifiedModelTarget(
    game,
    candidate,
    seatCount,
    requestedSetup,
  );
  assert.equal(
    store.current(binding.gameId, binding.variantId)?.releaseId,
    binding.releaseRef,
  );
  const module = store.resolveModule(binding.releaseRef);
  assert.ok(module, 'The approved strategy package is missing');
  const worker = join(runtime.root, 'bot-worker.cjs');
  assert.equal(hash(await readTrusted(worker)), runtime.workerSha256);
  const result = await probeQualifiedBotRuntime({
    registry,
    game,
    workspace: workRoot,
    worker,
    botEntry: join(module.root, module.release.module.entries.bot),
    candidate,
    seatCount,
    requestedSetup,
    mappingSha256: runtime.mappingSha256,
    workerSha256: runtime.workerSha256,
    calibrationSha256: hash(calibration),
    comparisonSha256: hash(comparison),
  });
  await writeFile(
    values.out,
    JSON.stringify(
      {
        ...result.proof,
        installerSha256: runtime.installerSha256,
        installationProofSha256: runtime.installationProofSha256,
        actionSha256: result.actionSha256,
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  );
}

if (isDirectExecution(import.meta.url)) await main();
