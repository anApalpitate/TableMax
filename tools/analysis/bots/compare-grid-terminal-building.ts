import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bot } from '../../../games/power-grid/bot';
import {
  fixedTerminalStop,
  terminalBuildingCandidate,
} from '../../../games/power-grid/bot/terminal-building';
import { rules } from '../../../games/power-grid/rules';
import type { PowerGridView } from '../../../games/power-grid/types';
import { evaluateBotMatch } from './evaluate';
import { openTrainingCheckpoint } from './training-checkpoint';
import {
  completeUnoBlock,
  summarizeUnoComparison,
  unoArms,
  unoOpponentPools,
  type UnoArm,
  type UnoPairedMatch,
  type UnoPairedSeed,
} from './uno-paired-statistics';

const taskDirectory = 'tmp/bot-rise-grid-terminal-building-20261203';
const revision = process.argv.includes('--revision=2') ? 2 : 1;
const directory =
  revision === 1 ? taskDirectory : join(taskDirectory, 'revision-2');
const planFile = join(directory, 'plan.json');
const hash = (bytes: string | Buffer) =>
  createHash('sha256').update(bytes).digest('hex');
const poolOrder = ['starter', 'mixed', 'mixed', 'strong'] as const;
const permutations = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
] as const;
const strategies = {
  A: bot,
  B: terminalBuildingCandidate,
  C: fixedTerminalStop,
};

type Result = UnoPairedMatch & {
  change: { decision: string; action: unknown } | null;
};
type Block = Omit<UnoPairedSeed, 'matches'> & { matches: Result[] };

function inputs() {
  const game = 'games/power-grid';
  const files = execFileSync(
    'git',
    [
      'ls-files',
      game + '/bot',
      game + '/data',
      game + '/rules',
      game + '/types.ts',
    ],
    {
      encoding: 'utf8',
    },
  )
    .trim()
    .split(/\r?\n/)
    .filter((file) => !file.endsWith('.test.ts'));
  files.push(
    game + '/bot/terminal-building.ts',
    'tools/analysis/bots/compare-grid-terminal-building.ts',
    'tools/analysis/bots/evaluate.ts',
    'tools/analysis/bots/training-checkpoint.ts',
    'tools/analysis/bots/uno-paired-statistics.ts',
    'packages/platform-core/src/random.ts',
  );
  return Object.fromEntries(
    [...new Set(files)].sort().map((file) => [file, hash(readFileSync(file))]),
  );
}

function createPlan() {
  return {
    name: 'power-grid-four-seat-terminal-building-development',
    revision,
    rules: rules.manifest,
    node: process.version,
    inputs: inputs(),
    maxSteps: 25000,
    bootstrapSeed: 243469018,
    blocks: Array.from({ length: 48 }, (_, index) => {
      const pool = poolOrder[index % 4]!;
      const round = Math.floor(index / 4);
      const order =
        permutations[
          (pool === 'mixed' ? 2 * round + (index % 4) - 1 : round) % 6
        ]!;
      const seed = Number.parseInt(
        hash(
          'tablemax:grid-terminal-building-development:v' +
            revision +
            ':' +
            index,
        ).slice(0, 8),
        16,
      );
      return { pool, order, seed };
    }),
  };
}

type Plan = ReturnType<typeof createPlan>;

async function play(
  plan: Plan,
  block: Plan['blocks'][number],
  seat: number,
  arm: UnoArm,
): Promise<Result> {
  const selected = strategies[arm];
  let change: Result['change'] = null;
  const monitored: typeof selected = {
    ...selected,
    async decide(input) {
      const result = await selected.decide(input);
      if (arm !== 'A' && input.memory === null && result.memory === true) {
        assert.equal(change, null);
        const view = input.view as PowerGridView;
        assert.equal(view.phase, 'building');
        assert.ok(
          Object.values(view.players).some(
            (player) => player.cities.length >= view.endThreshold,
          ),
        );
        change = { decision: input.decision.id, action: result.action };
      }
      return result;
    },
  };
  const opponents = unoOpponentPools[block.pool].opponents;
  const id = 'seat-' + (seat + 1);
  const result = await evaluateBotMatch(
    {
      rules,
      seed: block.seed,
      seats: Array.from({ length: 4 }, (_, index) => {
        const relative = (index - seat + 4) % 4;
        return {
          id: 'seat-' + (index + 1),
          difficulty:
            relative === 0 ? 'default' : opponents[block.order[relative - 1]!]!,
          strategy: relative === 0 ? monitored : bot,
        };
      }),
    },
    { recordActions: true, maxSteps: plan.maxSteps },
  );
  const table = result.publicResult as PowerGridView;
  return {
    arm,
    seat,
    outcome: result.outcome,
    won: result.outcome === 'ended' ? table.winners.includes(id) : null,
    steps: result.checkpoint.steps,
    traceDigest: result.actionTrace!,
    change,
  };
}

function checkpoint(index: number, tag: string, block: Plan['blocks'][number]) {
  return openTrainingCheckpoint<Block>(
    join(directory, 'block-' + index + '.json'),
    tag,
    {
      pool: block.pool,
      seed: block.seed,
      matches: [],
    },
  );
}

async function main() {
  const [mode, part, parts] = process.argv
    .slice(2)
    .filter((arg) => arg !== '--revision=2');
  const current = createPlan();
  assert.equal(new Set(current.blocks.map(({ seed }) => seed)).size, 48);
  if (mode === 'freeze') {
    if (revision === 2) {
      const prior = JSON.parse(
        readFileSync(join(taskDirectory, 'plan.json'), 'utf8'),
      ) as Plan;
      const previous = new Set(prior.blocks.map(({ seed }) => seed));
      assert.ok(current.blocks.every(({ seed }) => !previous.has(seed)));
    }
    mkdirSync(directory, { recursive: true });
    writeFileSync(planFile, JSON.stringify(current, null, 2) + '\n', {
      flag: 'wx',
    });
    return;
  }
  const bytes = readFileSync(planFile);
  const plan = JSON.parse(bytes.toString()) as Plan;
  assert.deepEqual(plan, current, 'Frozen inputs changed');
  const tag = hash(bytes);
  if (mode === 'shard') {
    const shard = Number(part);
    const total = Number(parts);
    assert.ok(
      Number.isInteger(total) &&
        total > 0 &&
        Number.isInteger(shard) &&
        shard >= 0 &&
        shard < total,
    );
    for (let i = shard; i < plan.blocks.length; i += total) {
      const block = plan.blocks[i]!;
      const journal = checkpoint(i, tag, block);
      const matches = journal.state.matches;
      for (let seat = 0; seat < 4; seat++) {
        for (const arm of unoArms) {
          if (
            !matches.some((saved) => saved.seat === seat && saved.arm === arm)
          ) {
            matches.push(await play(plan, block, seat, arm));
            journal.save(journal.state);
          }
        }
        const baseline = matches.find(
          (match) => match.seat === seat && match.arm === 'A',
        )!;
        for (const arm of ['B', 'C'] as const) {
          const alternative = matches.find(
            (match) => match.seat === seat && match.arm === arm,
          )!;
          if (!alternative.change) {
            assert.equal(alternative.traceDigest, baseline.traceDigest);
            assert.equal(alternative.won, baseline.won);
          }
        }
      }
      console.log(
        'Grid development block',
        i,
        'complete',
        completeUnoBlock(journal.state),
      );
    }
    return;
  }
  assert.equal(mode, 'audit');
  const blocks = plan.blocks.map(
    (block, index) => checkpoint(index, tag, block).state,
  );
  const complete = blocks.filter(completeUnoBlock).length;
  const compare = (target: UnoArm, reference: UnoArm) => ({
    ...summarizeUnoComparison(blocks, target, reference, plan.bootstrapSeed, 1),
    flips: blocks
      .filter(completeUnoBlock)
      .flatMap(({ matches }) =>
        Array.from(
          { length: 4 },
          (_, seat) =>
            Number(
              matches.find((x) => x.seat === seat && x.arm === target)!.won,
            ) -
            Number(
              matches.find((x) => x.seat === seat && x.arm === reference)!.won,
            ),
        ),
      )
      .reduce(
        (sum, gain) => ({
          up: sum.up + Number(gain > 0),
          down: sum.down + Number(gain < 0),
        }),
        { up: 0, down: 0 },
      ),
  });
  const effects = {
    BA: compare('B', 'A'),
    CA: compare('C', 'A'),
    BC: compare('B', 'C'),
  };
  const totals = Object.fromEntries(
    unoArms.map((arm) => {
      const results = blocks.flatMap(({ matches }) =>
        matches.filter((m) => m.arm === arm),
      );
      return [
        arm,
        {
          matches: results.length,
          ended: results.filter((m) => m.outcome === 'ended').length,
          wins: results.filter((m) => m.won).length,
          changed: results.filter((m) => m.change).length,
        },
      ];
    }),
  );
  const report = {
    plan: tag,
    complete,
    totals,
    effects,
    passedDevelopment:
      complete === 48 &&
      effects.BA.difference! > 0 &&
      effects.BC.difference! > 0,
    blocks: blocks.map((block, index) => ({
      seed: block.seed,
      pool: block.pool,
      sha256: hash(readFileSync(join(directory, 'block-' + index + '.json'))),
      incomplete: block.matches.filter((match) => match.outcome !== 'ended'),
    })),
  };
  writeFileSync(
    join(directory, 'development.json'),
    JSON.stringify(report, null, 2) + '\n',
    { flag: 'wx' },
  );
  console.log(
    JSON.stringify({
      complete,
      totals,
      effects,
      passedDevelopment: report.passedDevelopment,
    }),
  );
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
