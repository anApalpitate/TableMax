import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { episode } from './rl-rollout';
import type { ExpansionTiming } from './rl-expansion-clock';

const [folder, fit, rawSeed] = process.argv.slice(2);
if (!folder || !fit || !rawSeed)
  throw Error('Expected output folder, frozen fit and opening seed');
const seed = Number(rawSeed);
if (!Number.isSafeInteger(seed) || seed <= 0 || seed > 0xffffffff)
  throw Error('Invalid seed');
const policy = async (stage: number) =>
  JSON.parse(await readFile(join(fit, `seed-0-stage-${stage}.json`), 'utf8'))
    .policy;
const plan = JSON.parse(await readFile(join(fit, 'plan.json'), 'utf8'));
assert.equal(plan.game, 'pokemon-expansion');
assert.equal(plan.expansionWork, 'balanced');
await mkdir(folder, { recursive: true });
const request = {
  game: 'pokemon-expansion',
  phase: 'compare',
  seat: 0,
  pool: 1,
  block: 0,
  seed,
  residualMargin: plan.residualMargin,
} as const;
const baseline = await episode({
  ...request,
  arm: 'baseline',
  expansionTiming: { mode: 'record' },
});
const measured = baseline.expansionTiming!;
assert.equal(measured.reused, 0);
assert.ok(measured.decisions.length > 0);
const keep = async (name: string, decisions: ExpansionTiming[]) => {
  const packed = gzipSync(JSON.stringify(decisions));
  await writeFile(join(folder, name), packed, { flag: 'wx' });
  return createHash('sha256').update(packed).digest('hex');
};
const baselineSHA256 = await keep(
  'baseline-timing.json.gz',
  measured.decisions,
);
const anchor = await policy(0),
  model = await policy(1);
const zero = await episode({
  ...request,
  arm: 'pure',
  anchor,
  model: anchor,
  expansionTiming: { mode: 'replay', decisions: measured.decisions },
});
assert.equal(zero.actionTrace, baseline.actionTrace);
assert.equal(zero.steps, baseline.steps);
assert.equal(zero.won, baseline.won);
assert.equal(zero.expansionTiming!.reused, measured.decisions.length);
const alternative = await episode({
  ...request,
  arm: 'pure',
  anchor,
  model,
  expansionTiming: { mode: 'paired', decisions: measured.decisions },
});
const changed = alternative.expansionTiming!;
const candidateSHA256 = await keep(
  'candidate-timing.json.gz',
  changed.decisions,
);
const replay = await episode({
  ...request,
  arm: 'pure',
  anchor,
  model,
  expansionTiming: { mode: 'replay', decisions: changed.decisions },
});
assert.equal(replay.actionTrace, alternative.actionTrace);
assert.equal(replay.trace, alternative.trace);
assert.equal(replay.won, alternative.won);
assert.equal(replay.expansionTiming!.reused, changed.decisions.length);
const fixed = await episode({
  ...request,
  arm: 'baseline',
  expansionWork: 'balanced',
});
const timings: Record<
  string,
  {
    decisions: number;
    rootChecks: number;
    forecastChecks: number;
    rootCutoffs: number;
    forecastCutoffs: number;
  }
> = {};
const deadlines: Record<string, number> = {
  default: 120,
  doubao: 400,
  juewu: 750,
};
for (const d of measured.decisions) {
  const stat = (timings[d.difficulty] ??= {
    decisions: 0,
    rootChecks: 0,
    forecastChecks: 0,
    rootCutoffs: 0,
    forecastCutoffs: 0,
  });
  stat.decisions++;
  const start = d.ticks[0]?.[1] ?? 0,
    budget = deadlines[d.difficulty];
  if (budget === undefined) throw Error('Unexpected level');
  for (const [point, now] of d.ticks) {
    if (point === 'root') {
      stat.rootChecks++;
      if (now - start > budget) stat.rootCutoffs++;
    }
    if (point === 'forecast' || point === 'draw') {
      stat.forecastChecks++;
      if (now - start >= budget) stat.forecastCutoffs++;
    }
  }
}
const summarize = (r: typeof baseline) => ({
  won: r.won,
  steps: r.steps,
  actionTrace: r.actionTrace,
  trace: r.trace,
});
await writeFile(
  join(folder, 'audit.json'),
  JSON.stringify(
    {
      seed,
      sourcePlan: plan,
      inputStage: 1,
      seat: request.seat,
      pool: request.pool,
      real: summarize(baseline),
      zero: summarize(zero),
      candidate: summarize(alternative),
      replay: summarize(replay),
      balanced: summarize(fixed),
      baselineDecisions: measured.decisions.length,
      zeroRecomputed: zero.expansionTiming!.reused,
      candidateDecisions: changed.decisions.length,
      candidateReused: changed.reused,
      candidateRecomputed: replay.expansionTiming!.reused,
      baselineSHA256,
      candidateSHA256,
      timings,
    },
    null,
    2,
  ) + '\n',
  { flag: 'wx' },
);
console.log(
  'Production clock and candidate replay passed',
  seed,
  measured.decisions.length,
  changed.decisions.length,
);
