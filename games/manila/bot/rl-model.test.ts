import { expect, it } from 'vitest';
import { build } from 'esbuild';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { JsonValue } from '@tablemax/game-sdk';
import { WorkerBotExecutor } from '../../../apps/server/src/bot-executor';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { rules, bot } from '..';
import { createManilaResidualTrial, manilaEncode } from './rl-model';
import { competitiveAuction } from './test-fixtures';

function packed(values: number[]) {
  const bytes = Buffer.alloc(values.length * 4);
  values.forEach((value, i) => bytes.writeFloatLE(value, 4 * i));
  return bytes.toString('base64');
}

it('validates and uses the same Manila residual model in the real limited Worker', async () => {
  const root = resolve(process.env.TABLEMAX_TEST_TMP_ROOT ?? 'tmp');
  mkdirSync(root, { recursive: true });
  const sandbox = mkdtempSync(join(root, 'manila-rl-worker-'));
  const workerPath = join(sandbox, 'worker.cjs');
  const candidatePath = join(sandbox, 'candidate.cjs');
  await build({
    entryPoints: ['apps/server/src/bot-worker.ts'],
    outfile: workerPath,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    logLevel: 'silent',
  });
  await build({
    stdin: {
      contents: `
      import { bot as baseline } from './games/manila/bot/index';
      import { createManilaResidualTrial } from './games/manila/bot/rl-model';
      export const bot=createManilaResidualTrial(baseline);
    `,
      resolveDir: resolve('.'),
      loader: 'ts',
    },
    outfile: candidatePath,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    logLevel: 'silent',
  });
  const seats = ['s1', 's2', 's3', 's4'];
  const state = competitiveAuction({ seats, random: new RandomSource(475) });
  const decision = rules.decisions(state)[0]!;
  const input = {
    view: rules.project(state, { role: 'player', seatId: decision.seatId }),
    actions: rules.legalActions(state, decision.seatId),
    decision,
    memory: null,
    difficulty: 'juewu' as const,
    signal: new AbortController().signal,
  };
  const ref = await bot.decide({ ...input, random: new RandomSource(69) });
  const { observation, features } = manilaEncode({
    ...input,
    random: new RandomSource(1),
  });
  const obs = observation.length,
    act = features[0]!.length;
  const action = Array(act).fill(0);
  action[(ref.action as { type: string }).type === 'bid' ? 1 : 0] = 1;
  const anchor = {
    schema: 1,
    game: 'manila',
    obs,
    act,
    hidden: 1,
    state: packed(Array(obs).fill(0)),
    action: packed(action),
    bias: packed([0]),
    output: packed([0]),
  };
  const model: JsonValue = {
    schema: 1,
    anchor,
    actor: { ...anchor, output: packed([1]) },
    margin: 0.075,
  };
  const trial = createManilaResidualTrial(bot);
  expect(trial.model?.supportsMatch?.(3, undefined)).toBe(false);
  expect(() =>
    trial.model?.validate({ ...model, anchor: { ...anchor, game: 'ra' } }),
  ).toThrow();
  const random = new RandomSource(69);
  const local = await trial.decide({ ...input, model, random });
  expect(local.action).not.toEqual(ref.action);
  expect(input.actions).toContainEqual(local.action);
  const exec = new WorkerBotExecutor(
    workerPath,
    () => candidatePath,
    undefined,
    () => model,
  );
  const result = await exec.execute(
    {
      gameId: trial.gameId,
      rulesVersion: trial.rulesVersion,
      instanceId: 'manila-rl-trial',
      revision: 0,
      branch: 0,
      decision,
      view: input.view,
      actions: [...input.actions],
      data: {
        id: trial.id,
        version: trial.version,
        difficulty: 'juewu',
        random: 69,
        memory: null,
        modelRef: 'a'.repeat(64),
      },
    },
    AbortSignal.timeout(2000),
  );
  expect(result).toEqual({ ...local, random: random.state });
}, 30000);
