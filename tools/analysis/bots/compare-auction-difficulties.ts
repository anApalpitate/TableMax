import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createGameRegistry } from '../../../apps/server/src/game-registry';
import type { BotStrategy } from '../../../packages/game-sdk/src/index';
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

const [gameId, mode, shard, parallelism] = process.argv.slice(2);
assert.ok(gameId === 'ra' || gameId === 'modern-art');
const configuration =
  gameId === 'ra'
    ? {
        name: '太阳神',
        catalogIndex: 7,
        setup: { publicScoring: false },
        winner: 'winner',
      }
    : {
        name: '现代艺术',
        catalogIndex: 6,
        setup: undefined,
        winner: 'winners',
      };
const root = 'tmp/bot-rise-auction-four-seat-difficulties-20261203';
const directory = join(root, gameId);
const proofFile =
  'artifacts/maintenance/bot-rise-stage-closeout-20261202/qualified-five.json';
const digest = (bytes: Buffer) =>
  createHash('sha256').update(bytes).digest('hex');
const hashFile = (file: string) => digest(readFileSync(file));
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const proof = read(proofFile).qualified[configuration.name] as {
  evidence: string;
  hashes: Record<string, string>;
  gain: { variance: number };
};
for (const [name, hash] of Object.entries(proof.hashes))
  assert.equal(hashFile(join(proof.evidence, name)), hash, name);

const { rules, bot } = await createGameRegistry().load(gameId);
assert.equal(bot.version, '1.2.0');
assert.equal(bot.model?.supportsMatch?.(4, configuration.setup), true);
const model = bot.model.validate(read(join(proof.evidence, 'model.json')));
const registered: BotStrategy = {
  ...bot,
  id: bot.id + '-qualified-model',
  decide: (input) => bot.decide({ ...input, model }),
};

const levels = { A: 'default', B: 'doubao', C: 'juewu' } as const;
const pools = ['starter', 'mixed', 'mixed', 'strong'] as const;
const rotations = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
] as const;
const campaign = 10;
const partition = 58;
const count =
  24 * Math.ceil(((1.96 + 0.842) ** 2 * proof.gain.variance) / 0.05 ** 2 / 24);
const gameDirectory = 'games/' + gameId;
const inputFiles = execFileSync(
  'git',
  [
    'ls-files',
    gameDirectory + '/bot',
    gameDirectory + '/rules',
    gameDirectory + '/game-module.json',
    'packages/game-sdk/src/actor-scores.ts',
    'packages/platform-core/src/random.ts',
    'tools/analysis/bots/evaluate.ts',
    'tools/analysis/bots/training-checkpoint.ts',
    'tools/analysis/bots/uno-paired-statistics.ts',
  ],
  { encoding: 'utf8' },
)
  .trim()
  .split(/\r?\n/)
  .filter((file) => !file.endsWith('.test.ts'));
inputFiles.push('tools/analysis/bots/compare-auction-difficulties.ts');
const plan = {
  game: gameId,
  rules: rules.manifest,
  setup: configuration.setup ?? null,
  strategy: bot.version,
  runtime: process.version,
  model: proof.hashes['model.json'],
  qualifiedIndex: hashFile(proofFile),
  inputs: Object.fromEntries(inputFiles.map((file) => [file, hashFile(file)])),
  looks: 1,
  maxSteps: 15000,
  bootstrapSeed: 2917428473,
  sampleSizing: { variance: proof.gain.variance, effect: 0.05 },
  campaign,
  partition,
  opponents: unoOpponentPools,
  registeredJuewuOpponents: true,
  blocks: Array.from({ length: count }, (_, index) => {
    const pool = pools[index % 4]!;
    const cycle = Math.floor(index / 4);
    const order =
      rotations[(pool === 'mixed' ? 2 * cycle + (index % 4) - 1 : cycle) % 6]!;
    const sequence =
      4_000_000_000 +
      ((configuration.catalogIndex - 4) * 11 + campaign) * 5_000_000 +
      partition * 80_000 +
      index;
    const seed = (Math.imul(sequence, 2654435761) + 318711) >>> 0;
    return { seed, pool, order };
  }),
};

type Match = UnoPairedSeed['matches'][number];
type Block = Omit<UnoPairedSeed, 'matches'> & { matches: Match[] };

async function play(
  opening: (typeof plan.blocks)[number],
  seat: number,
  arm: UnoArm,
): Promise<Match> {
  const focus = 'seat-' + (seat + 1);
  const opponents = unoOpponentPools[opening.pool].opponents;
  const result = await evaluateBotMatch(
    {
      rules,
      seed: opening.seed,
      ...(configuration.setup ? { setup: configuration.setup } : {}),
      seats: Array.from({ length: 4 }, (_, i) => {
        const relative = (i + 4 - seat) % 4;
        const difficulty =
          relative === 0
            ? levels[arm]
            : opponents[opening.order[relative - 1]!]!;
        return {
          id: 'seat-' + (i + 1),
          difficulty,
          strategy: difficulty === 'juewu' ? registered : bot,
        };
      }),
    },
    { recordActions: true, maxSteps: plan.maxSteps },
  );
  const view = result.publicResult as { winner?: string; winners?: string[] };
  const winners =
    configuration.winner === 'winner'
      ? view.winner
        ? [view.winner]
        : []
      : (view.winners ?? []);
  assert.ok(result.outcome !== 'ended' || winners.length > 0);
  return {
    arm,
    seat,
    outcome: result.outcome,
    won: result.outcome === 'ended' ? winners.includes(focus) : null,
    steps: result.checkpoint.steps,
    traceDigest: result.actionTrace!,
  };
}

const planFile = join(directory, 'plan.json');
const failures = join(directory, 'failures');
assert.equal(count, 144);
assert.equal(new Set(plan.blocks.map((x) => x.seed)).size, count);
assert.ok(plan.blocks.every((x) => x.seed > 0));
if (mode === 'freeze') {
  mkdirSync(failures, { recursive: true });
  writeFileSync(planFile, JSON.stringify(plan, null, 2) + '\n', { flag: 'wx' });
} else {
  const frozen = readFileSync(planFile);
  assert.deepEqual(JSON.parse(frozen.toString()), plan);
  const identity = digest(frozen);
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
    const lane = Number(shard),
      width = Number(parallelism);
    assert.ok(
      Number.isInteger(lane) &&
        Number.isInteger(width) &&
        lane >= 0 &&
        lane < width,
    );
    loop: for (let i = lane; i < plan.blocks.length; i += width) {
      const journal = checkpoint(i);
      for (let seat = 0; seat < 4; seat++) {
        for (const arm of unoArms) {
          if (
            journal.state.matches.some((m) => m.arm === arm && m.seat === seat)
          )
            continue;
          if (readdirSync(failures).length >= 10) break loop;
          const result = await play(plan.blocks[i]!, seat, arm);
          journal.state.matches.push(result);
          journal.save(journal.state);
          if (result.outcome !== 'ended')
            writeFileSync(
              join(failures, [i, seat, arm].join('-') + '.json'),
              JSON.stringify(result),
              { flag: 'wx' },
            );
        }
      }
      console.log(
        gameId,
        'comparison block',
        i,
        'complete',
        completeUnoBlock(journal.state),
      );
    }
  } else {
    assert.equal(mode, 'audit');
    const blocks = plan.blocks.map((_, i) => checkpoint(i).state);
    assert.equal(
      blocks.filter(completeUnoBlock).length,
      count,
      'All paired openings are required for the one-look analysis',
    );
    const all = blocks.flatMap((b) => b.matches);
    const wins = Object.fromEntries(
      unoArms.map((arm) => [
        arm,
        all.filter((m) => m.arm === arm && m.won).length,
      ]),
    );
    const lower = summarizeUnoComparison(
      blocks,
      'B',
      'A',
      plan.bootstrapSeed,
      1,
    );
    const upper = summarizeUnoComparison(
      blocks,
      'C',
      'B',
      plan.bootstrapSeed,
      1,
    );
    const report = {
      plan: identity,
      count,
      pairs: count * 4,
      matches: all.length,
      wins,
      doubaoVsDefault: lower,
      registeredJuewuVsDoubao: upper,
      passed: lower.interval95!.lower > 0 && upper.interval95!.lower > 0,
      receipts: plan.blocks.map((_, i) =>
        hashFile(join(directory, 'block-' + i + '.json')),
      ),
    };
    writeFileSync(
      join(directory, 'result.json'),
      JSON.stringify(report, null, 2) + '\n',
      { flag: 'wx' },
    );
    console.log(
      JSON.stringify({ ...report, receipts: report.receipts.length }),
    );
  }
}
