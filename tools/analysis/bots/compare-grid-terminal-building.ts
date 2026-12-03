import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RandomSource } from '../../../packages/platform-core/src/random';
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
const formal = process.argv.includes('--formal');
const revision = process.argv.includes('--revision=2') ? 2 : 1;
const directory = formal
  ? 'tmp/bot-rise-grid-terminal-formal-20261203'
  : revision === 1
    ? taskDirectory
    : join(taskDirectory, 'revision-2');
const planFile = join(directory, 'plan.json');
const evidenceDirectory =
  'artifacts/maintenance/bot-rise-grid-terminal-building-20261203';
const driver = 'tools/analysis/bots/compare-grid-terminal-building.ts';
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

function verifyDevelopment() {
  const planBytes = readFileSync(join(evidenceDirectory, 'plan-v2.json'));
  const reportBytes = readFileSync(
    join(evidenceDirectory, 'development-v2.json'),
  );
  const recountBytes = readFileSync(
    join(evidenceDirectory, 'development-recount.json'),
  );
  const workerBytes = readFileSync(
    'artifacts/maintenance/test-history/runs/b542d0e7-e6cf-4545-94d8-be2c0e2287d2/results.json',
  );
  const plan = JSON.parse(planBytes.toString()) as {
    inputs: Record<string, string>;
    blocks: { seed: number }[];
  };
  const report = JSON.parse(reportBytes.toString());
  const recount = JSON.parse(recountBytes.toString());
  assert.equal(report.plan, hash(planBytes));
  assert.equal(recount.plan, report.plan);
  assert.equal(report.complete, 48);
  assert.equal(recount.auditedBlocks, 48);
  assert.equal(report.passedDevelopment, true);
  assert.equal(JSON.parse(workerBytes.toString()).run.state, 'passed');
  for (const [file, expected] of Object.entries(plan.inputs)) {
    const bytes =
      file === driver
        ? execFileSync('git', ['show', 'f6827d13:' + driver])
        : readFileSync(file);
    assert.equal(hash(bytes), expected, file);
  }
  assert.equal(recount.formalPlanningBlocks, 288);
  const v1 = JSON.parse(
    readFileSync(join(evidenceDirectory, 'plan-v1.json'), 'utf8'),
  ) as typeof plan;
  return {
    size: 288,
    previous: new Set([...plan.blocks, ...v1.blocks].map(({ seed }) => seed)),
    proofs: {
      developmentPlan: hash(planBytes),
      developmentReport: hash(reportBytes),
      developmentRecount: hash(recountBytes),
      worker: hash(workerBytes),
    },
  };
}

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
    driver,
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
  const entry = formal ? verifyDevelopment() : undefined;
  const source = formal
    ? 'tablemax:grid-terminal-building-formal:v1:'
    : 'tablemax:grid-terminal-building-development:v' + revision + ':';
  const blocks = Array.from({ length: entry?.size ?? 48 }, (_, index) => {
    const pool = poolOrder[index % 4]!;
    const round = Math.floor(index / 4);
    const order =
      permutations[
        (pool === 'mixed' ? 2 * round + (index % 4) - 1 : round) % 6
      ]!;
    const seed = Number.parseInt(hash(source + index).slice(0, 8), 16);
    assert.ok(seed > 0 && !entry?.previous.has(seed));
    return { pool, order, seed };
  });
  return {
    name: formal
      ? 'power-grid-four-seat-terminal-building-formal'
      : 'power-grid-four-seat-terminal-building-development',
    ...(entry
      ? {
          arms: ['A', 'B'],
          looks: 1,
          confidence: 0.95,
          strongRegressionUpperBound: 0,
          development: entry.proofs,
        }
      : { revision }),
    rules: rules.manifest,
    node: process.version,
    inputs: inputs(),
    maxSteps: 25000,
    bootstrapSeed: formal ? 2237077169 : 243469018,
    blocks,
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

function formalAudit(plan: Plan, tag: string, blocks: Block[]) {
  const failures = blocks.flatMap((block) =>
    block.matches
      .filter((match) => match.outcome !== 'ended')
      .map((match) => ({ seed: block.seed, ...match })),
  );
  const complete = blocks.every(
    (block) =>
      block.matches.length === 8 &&
      Array.from({ length: 4 }, (_, seat) =>
        (['A', 'B'] as const).every(
          (arm) =>
            block.matches.filter(
              (m) =>
                m.seat === seat &&
                m.arm === arm &&
                m.outcome === 'ended' &&
                typeof m.won === 'boolean',
            ).length === 1,
        ),
      ).every(Boolean),
  );
  if (!complete) {
    console.log(
      JSON.stringify({
        status: 'incomplete',
        totalBlocks: blocks.length,
        failures,
        saved: blocks.reduce((sum, block) => sum + block.matches.length, 0),
      }),
    );
    process.exitCode = 1;
    return;
  }
  const pools = (
    Object.keys(unoOpponentPools) as (keyof typeof unoOpponentPools)[]
  ).map((pool) => ({
    pool,
    weight: unoOpponentPools[pool].weight,
    deltas: blocks
      .filter((block) => block.pool === pool)
      .map(
        (block) =>
          (block.matches.filter((m) => m.arm === 'B' && m.won).length -
            block.matches.filter((m) => m.arm === 'A' && m.won).length) /
          4,
      ),
  }));
  const mean = (values: readonly number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  function interval(only?: (typeof pools)[number]) {
    const selected = only ? [{ ...only, weight: 1 }] : pools;
    const random = new RandomSource(plan.bootstrapSeed);
    const bootstrap = Array.from({ length: 10000 }, () =>
      selected.reduce((estimate, { deltas, weight }) => {
        let sum = 0;
        for (let i = 0; i < deltas.length; i++)
          sum += deltas[Math.floor(random.next() * deltas.length)]!;
        return estimate + (weight * sum) / deltas.length;
      }, 0),
    ).sort((a, b) => a - b);
    return {
      difference: selected.reduce(
        (sum, { deltas, weight }) => sum + weight * mean(deltas),
        0,
      ),
      lower: bootstrap[Math.floor(0.025 * (bootstrap.length - 1))]!,
      upper: bootstrap[Math.floor(0.975 * (bootstrap.length - 1))]!,
    };
  }
  const overall = interval();
  const poolIntervals = Object.fromEntries(
    pools.map((p) => [p.pool, interval(p)]),
  );
  const totals = { A: 0, B: 0, changed: 0, up: 0, down: 0 };
  for (const { matches } of blocks) {
    for (let seat = 0; seat < 4; seat++) {
      const a = matches.find((m) => m.arm === 'A' && m.seat === seat)!;
      const b = matches.find((m) => m.arm === 'B' && m.seat === seat)!;
      if (!b.change) {
        assert.equal(a.traceDigest, b.traceDigest);
        assert.equal(a.won, b.won);
      }
      totals.A += Number(a.won);
      totals.B += Number(b.won);
      totals.changed += Number(Boolean(b.change));
      totals.up += Number(b.won && !a.won);
      totals.down += Number(a.won && !b.won);
    }
  }
  const report = {
    plan: tag,
    openings: blocks.length,
    pairs: blocks.length * 4,
    totals,
    overall,
    pools: poolIntervals,
    passed: overall.lower > 0 && poolIntervals.strong!.upper >= 0,
    receipts: blocks.map((_, index) =>
      hash(readFileSync(join(directory, 'block-' + index + '.json'))),
    ),
  };
  writeFileSync(
    join(directory, 'formal.json'),
    JSON.stringify(report, null, 2) + '\n',
    { flag: 'wx' },
  );
  console.log(JSON.stringify({ ...report, receipts: report.receipts.length }));
}

async function main() {
  const [mode, part, parts] = process.argv
    .slice(2)
    .filter((arg) => arg !== '--revision=2' && arg !== '--formal');
  const current = createPlan();
  const arms = formal ? (['A', 'B'] as const) : unoArms;
  assert.equal(
    new Set(current.blocks.map(({ seed }) => seed)).size,
    current.blocks.length,
  );
  if (mode === 'freeze') {
    if (!formal && revision === 2) {
      const prior = JSON.parse(
        readFileSync(join(taskDirectory, 'plan.json'), 'utf8'),
      ) as Plan;
      const previous = new Set(prior.blocks.map(({ seed }) => seed));
      assert.ok(current.blocks.every(({ seed }) => !previous.has(seed)));
    }
    mkdirSync(directory, { recursive: true });
    if (formal) mkdirSync(join(directory, 'failures'), { recursive: true });
    writeFileSync(planFile, JSON.stringify(current, null, 2) + '\n', {
      flag: 'wx',
    });
    return;
  }
  const bytes = readFileSync(planFile);
  const plan = JSON.parse(bytes.toString()) as Plan;
  assert.deepEqual(plan, current, 'Frozen inputs changed');
  const tag = hash(bytes);
  const auditPath = join(
    directory,
    formal ? 'formal.json' : 'development.json',
  );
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
        for (const arm of arms) {
          if (
            !matches.some((saved) => saved.seat === seat && saved.arm === arm)
          ) {
            if (
              formal &&
              readdirSync(join(directory, 'failures')).length >= 10
            ) {
              console.log('Grid formal dispatch stopped at the failure limit');
              return;
            }
            const result = await play(plan, block, seat, arm);
            matches.push(result);
            journal.save(journal.state);
            if (formal && result.outcome !== 'ended')
              writeFileSync(
                join(directory, 'failures', [i, seat, arm].join('-') + '.json'),
                JSON.stringify({ seed: block.seed, ...result }) + '\n',
                { flag: 'wx' },
              );
          }
        }
        const baseline = matches.find(
          (match) => match.seat === seat && match.arm === 'A',
        )!;
        for (const arm of arms.slice(1)) {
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
        formal ? 'Grid formal block' : 'Grid development block',
        i,
        'complete',
        formal
          ? matches.every((m) => m.outcome === 'ended')
          : completeUnoBlock(journal.state),
      );
    }
    return;
  }
  assert.equal(mode, 'audit');
  const blocks = plan.blocks.map(
    (block, index) => checkpoint(index, tag, block).state,
  );
  if (formal) return formalAudit(plan, tag, blocks);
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
  writeFileSync(auditPath, JSON.stringify(report, null, 2) + '\n', {
    flag: 'wx',
  });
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
