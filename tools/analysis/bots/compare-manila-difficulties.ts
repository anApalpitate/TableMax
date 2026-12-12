import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createGameRegistry } from '../../../apps/server/src/game-registry';
import type {
  BotDifficulty,
  BotStrategy,
} from '../../../packages/game-sdk/src/index';
import type { ManilaView } from '../../../games/manila/rules/view';
import { evaluateBotMatch } from './evaluate';
import { openTrainingCheckpoint } from './training-checkpoint';
import {
  completeUnoBlock,
  summarizeUnoComparison,
  unoArms,
  unoOpponentPools,
  type UnoArm,
  type UnoPairedSeed,
} from './uno-paired-statistics';

const directory = 'tmp/bot-rise-manila-four-seat-difficulties-20261203';
const proofSource =
  'artifacts/maintenance/bot-rise-stage-closeout-20261202/qualified-five.json';
const hash = (value: Buffer) =>
  createHash('sha256').update(value).digest('hex');
const levels = { A: 'default', B: 'doubao', C: 'juewu' } as const;
const pools = ['starter', 'mixed', 'mixed', 'strong'] as const;
const orders = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
] as const;
const proof = JSON.parse(readFileSync(proofSource, 'utf8')).qualified[
  '马尼拉'
] as {
  evidence: string;
  hashes: Record<string, string>;
  gain: { variance: number };
};
for (const [file, digest] of Object.entries(proof.hashes))
  assert.equal(hash(readFileSync(join(proof.evidence, file))), digest, file);

const game = await createGameRegistry().load('manila');
const modelFile = join(proof.evidence, 'model.json');
assert.equal(game.bot.version, '1.2.0');
assert.equal(game.bot.model?.supportsMatch?.(4, undefined), true);
const model = game.bot.model.validate(
  JSON.parse(readFileSync(modelFile, 'utf8')),
);
const learned: BotStrategy = {
  ...game.bot,
  id: game.bot.id + '-qualified-model',
  async decide(input) {
    return game.bot.decide({ ...input, model });
  },
};

function inputHashes() {
  const filenames = execFileSync(
    'git',
    [
      'ls-files',
      'games/manila/bot',
      'games/manila/rules',
      'games/manila/game-module.json',
      'packages/game-sdk/src/actor-scores.ts',
      'packages/platform-core/src/random.ts',
      'tools/analysis/bots/evaluate.ts',
      'tools/analysis/bots/training-checkpoint.ts',
      'tools/analysis/bots/uno-paired-statistics.ts',
    ],
    { encoding: 'utf8' },
  )
    .trim()
    .split(/\r?\n/);
  filenames.push('tools/analysis/bots/compare-manila-difficulties.ts');
  return Object.fromEntries(
    filenames
      .filter((file) => !file.endsWith('.test.ts'))
      .map((file) => [file, hash(readFileSync(file))]),
  );
}

// A separate seed partition of the catalog allocation. Campaign 7 used
// partition 43 for the qualified model's original formal run.
const campaign = 7;
const partition = 58;
const sampleCount =
  24 * Math.ceil(((1.96 + 0.842) ** 2 * proof.gain.variance) / 0.05 ** 2 / 24);
const plan = {
  strategy: game.bot.version,
  rules: game.rules.manifest,
  modelSha256: hash(readFileSync(modelFile)),
  qualificationIndex: hash(readFileSync(proofSource)),
  inputHashes: inputHashes(),
  runtime: process.version,
  campaign,
  partition,
  maxSteps: 2500,
  looks: 1,
  bootstrapSeed: 4185930011,
  planningVariance: proof.gain.variance,
  planningEffect: 0.05,
  blocks: Array.from({ length: sampleCount }, (_, index) => {
    const pool = pools[index % 4]!;
    const cycle = Math.floor(index / 4);
    const sequence =
      4_000_000_000 +
      (4 * 11 + campaign) * 5_000_000 +
      partition * 80_000 +
      index;
    const seed = (Math.imul(sequence, 2654435761) + 318711) >>> 0;
    const order =
      orders[(pool === 'mixed' ? 2 * cycle + (index % 4) - 1 : cycle) % 6]!;
    return { seed, pool, order };
  }),
};

type Match = UnoPairedSeed['matches'][number];
type Block = Omit<UnoPairedSeed, 'matches'> & { matches: Match[] };

async function play(
  block: (typeof plan.blocks)[number],
  focal: number,
  arm: UnoArm,
): Promise<Match> {
  const id = 'seat-' + (focal + 1);
  const opponents = unoOpponentPools[block.pool].opponents;
  const result = await evaluateBotMatch(
    {
      rules: game.rules,
      seed: block.seed,
      seats: Array.from({ length: 4 }, (_, i) => {
        const relative = (i - focal + 4) % 4;
        const difficulty: BotDifficulty =
          relative === 0 ? levels[arm] : opponents[block.order[relative - 1]!]!;
        return {
          id: 'seat-' + (i + 1),
          difficulty,
          strategy: difficulty === 'juewu' ? learned : game.bot,
        };
      }),
    },
    { maxSteps: plan.maxSteps, recordActions: true },
  );
  const view = result.publicResult as ManilaView;
  return {
    arm,
    seat: focal,
    outcome: result.outcome,
    won: result.outcome === 'ended' ? view.winners.includes(id) : null,
    steps: result.checkpoint.steps,
    traceDigest: result.actionTrace!,
  };
}

const planFile = join(directory, 'plan.json');
const [mode, laneArg, widthArg] = process.argv.slice(2);
assert.equal(sampleCount, 312);
assert.equal(new Set(plan.blocks.map(({ seed }) => seed)).size, sampleCount);
assert.ok(plan.blocks.every(({ seed }) => seed > 0));
if (mode === 'freeze') {
  mkdirSync(join(directory, 'failures'), { recursive: true });
  writeFileSync(planFile, JSON.stringify(plan, null, 2) + '\n', { flag: 'wx' });
} else {
  const frozen = readFileSync(planFile);
  assert.deepEqual(
    JSON.parse(frozen.toString()),
    plan,
    'Frozen inputs changed',
  );
  const identity = hash(frozen);
  const checkpoint = (index: number) =>
    openTrainingCheckpoint<Block>(
      join(directory, 'block-' + index + '.json'),
      identity,
      {
        seed: plan.blocks[index]!.seed,
        pool: plan.blocks[index]!.pool,
        matches: [],
      },
    );
  if (mode === 'shard') {
    const lane = Number(laneArg),
      width = Number(widthArg);
    assert.ok(
      Number.isInteger(lane) &&
        Number.isInteger(width) &&
        lane >= 0 &&
        lane < width,
    );
    for (let index = lane; index < plan.blocks.length; index += width) {
      const journal = checkpoint(index);
      for (let seat = 0; seat < 4; seat++) {
        for (const arm of unoArms) {
          if (
            journal.state.matches.some((r) => r.seat === seat && r.arm === arm)
          )
            continue;
          if (readdirSync(join(directory, 'failures')).length >= 10) {
            console.log('Manila comparison stopped at the failure limit');
            break;
          }
          const result = await play(plan.blocks[index]!, seat, arm);
          journal.state.matches.push(result);
          journal.save(journal.state);
          if (result.outcome !== 'ended')
            writeFileSync(
              join(
                directory,
                'failures',
                [index, seat, arm].join('-') + '.json',
              ),
              JSON.stringify({
                index,
                seed: plan.blocks[index]!.seed,
                ...result,
              }) + '\n',
              { flag: 'wx' },
            );
        }
      }
      console.log(
        'Manila comparison block',
        index,
        'complete',
        completeUnoBlock(journal.state),
      );
      if (readdirSync(join(directory, 'failures')).length >= 10) break;
    }
  } else {
    assert.equal(mode, 'audit');
    const blocks = plan.blocks.map((_, i) => checkpoint(i).state);
    assert.equal(
      blocks.filter(completeUnoBlock).length,
      sampleCount,
      'One-look comparison requires every paired opening',
    );
    const a = summarizeUnoComparison(blocks, 'B', 'A', plan.bootstrapSeed, 1);
    const b = summarizeUnoComparison(blocks, 'C', 'B', plan.bootstrapSeed, 1);
    const wins = Object.fromEntries(
      unoArms.map((arm) => [
        arm,
        blocks.reduce(
          (total, block) =>
            total + block.matches.filter((m) => m.arm === arm && m.won).length,
          0,
        ),
      ]),
    );
    const result = {
      plan: identity,
      complete: blocks.length,
      rotatedPairs: blocks.length * 4,
      games: blocks.length * 12,
      wins,
      doubaoVsDefault: a,
      boundJuewuVsDoubao: b,
      passed: a.interval95!.lower > 0 && b.interval95!.lower > 0,
      receipts: plan.blocks.map((_, index) =>
        hash(readFileSync(join(directory, 'block-' + index + '.json'))),
      ),
    };
    writeFileSync(
      join(directory, 'result.json'),
      JSON.stringify(result, null, 2) + '\n',
      { flag: 'wx' },
    );
    console.log(
      JSON.stringify({ ...result, receipts: result.receipts.length }),
    );
  }
}
