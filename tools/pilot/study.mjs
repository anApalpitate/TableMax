import { studyPath } from './library.mjs';
import { resolve } from 'node:path';
import { safeHttpPort } from '../test/fixtures/safe-http-port.ts';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { launchPilot } from './server.mjs';
import { pilotGame } from './scenarios/index.mjs';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../shared/workspace-root.mjs';

export async function trialPorts() {
  const port = await safeHttpPort();
  let playerPort = await safeHttpPort();
  while (playerPort === port) playerPort = await safeHttpPort();
  return { port, playerPort };
}

export async function openStudy(only, dataPath) {
  assertWorkspaceRoot();
  const id = process.env.TABLEMAX_TASK_ID;
  const path = studyPath(id, only);
  await mkdir(path, { recursive: true });
  const webDir = resolve(path, 'web');
  const dataRoot = dataPath ?? (await mkdtemp(resolve(path, 'study-')));
  const trial = await launchPilot({
    webDir,
    dataRoot,
    ...(await trialPorts()),
    loadGame: pilotGame,
    localOnly: true,
    games: only ? [only] : undefined,
  });
  return { ...trial, webDir, dataRoot };
}
if (isDirectExecution(import.meta.url)) {
  const trial = await openStudy(process.argv[2]);
  console.log(trial.url);
  for (const event of ['SIGINT', 'SIGTERM'])
    process.once(event, () => void trial.close());
}
