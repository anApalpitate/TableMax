import { expect, it } from 'vitest';
import {
  episode,
  policyScores,
  type Policy,
} from '../../../tools/analysis/bots/rl-rollout';
import { rules } from '..';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { rlPilots } from '../../../tools/analysis/bots/rl-pilots';
import { decisionContext } from '../../../tools/analysis/bots/rl-context';
import type { State } from '../rules/state';
import { unoPilotMatch } from '../config';

it('encodes the same authorized actions and value input after a hidden deck permutation', () => {
  const seats = ['a', 'b', 'c', 'd'];
  const state = rules.initialize({
    seats,
    random: new RandomSource(713),
    setup: unoPilotMatch.setup,
  }) as State;
  const decision = rules.decisions(state)[0]!;
  function encode(s: State) {
    const input = {
      view: rules.project(s, { role: 'player', seatId: decision.seatId }),
      actions: rules.legalActions(s, decision.seatId),
      decision,
      memory: null,
      signal: new AbortController().signal,
      random: new RandomSource(5),
    };
    return decisionContext.uno(input, rlPilots.uno.encode(input));
  }
  const first = encode(state);
  const changed = structuredClone(state);
  changed.deck.reverse();
  expect(encode(changed)).toEqual(first);
  expect(first.features).toHaveLength(
    rules.legalActions(state, decision.seatId).length,
  );
});

it('rejects incompatible model dimensions and nonfinite weights', () => {
  const scalar = (n: number) => {
    const b = Buffer.alloc(4);
    b.writeFloatLE(n);
    return b.toString('base64');
  };
  const model: Policy = {
    schema: 1,
    game: 'uno',
    obs: 1,
    act: 1,
    hidden: 1,
    state: scalar(0),
    action: scalar(1),
    bias: scalar(0),
    output: scalar(2),
  };
  expect(policyScores(model)([1], [[0], [1]])).toEqual([0, 2 * Math.tanh(1)]);
  expect(() => policyScores(model)([], [[0]])).toThrow('Observation schema');
  expect(() => policyScores({ ...model, action: scalar(NaN) })).toThrow(
    'Nonfinite',
  );
});

it('scores half-precision deployment weights with the same signed and subnormal values', () => {
  const pack = (bits: number) => {
    const b = Buffer.alloc(2);
    b.writeUInt16LE(bits);
    return b.toString('base64');
  };
  const model: Policy = {
    schema: 1,
    game: 'uno',
    obs: 1,
    act: 1,
    hidden: 1,
    precision: 'f16',
    state: pack(0x0001),
    action: pack(0xbc00),
    bias: pack(0),
    output: pack(0x4000),
  };
  const score = policyScores(model);
  expect(score([1], [[0], [1]])).toEqual([
    2 * Math.tanh(2 ** -24),
    2 * Math.tanh(2 ** -24 - 1),
  ]);
  expect(() => policyScores({ ...model, bias: pack(0x7c00) })).toThrow(
    'Nonfinite',
  );
});

it('decodes signed matrix-specific int8 scales without changing the scoring equation', () => {
  const pack = (n: number) => Buffer.from([n & 255]).toString('base64');
  const model: Policy = {
    game: 'uno',
    schema: 1,
    precision: 'i8',
    obs: 1,
    act: 1,
    hidden: 1,
    scales: { state: 0.25, action: 0.5, bias: 0.125, output: 2 },
    state: pack(-2),
    action: pack(3),
    bias: pack(1),
    output: pack(-1),
  };
  expect(policyScores(model)([1], [[0], [1]])).toEqual([
    -2 * Math.tanh(-0.375),
    -2 * Math.tanh(1.125),
  ]);
  expect(() =>
    policyScores({ ...model, scales: { ...model.scales!, action: 0 } }),
  ).toThrow('Invalid policy scale');
});

it('replays an entire seeded demonstration with terminal credit for the focus seat', async () => {
  const req = {
    game: 'uno',
    phase: 'imitate',
    seed: 61831,
    seat: 2,
    block: 0,
    pool: 1,
  } as const;
  const first = await episode(req);
  expect(first).toEqual(await episode(req));
  expect(first.rows.length).toBeGreaterThan(1);
  expect([0, 1]).toContain(first.won);
  expect(
    first.rows.every(
      (row) =>
        row.actions.length > 1 &&
        row.pick >= 0 &&
        row.pick < row.actions.length,
    ),
  ).toBe(true);
}, 30000);

it('trains UNO on the same bounded search candidates as the B reference', async () => {
  const request = {
    game: 'uno',
    profile: 'tuned',
    seed: 61831,
    seat: 2,
    block: 0,
    pool: 1,
  } as const;
  const fit = await episode({ ...request, phase: 'imitate' });
  const paired = await episode({
    ...request,
    phase: 'imitate',
    pairedLeafFeatures: true,
  });
  expect(paired.trace).toBe(fit.trace);
  expect(paired.rows).toHaveLength(fit.rows.length);
  for (const row of paired.rows) {
    expect(row.actions[row.pick]!.slice(-7)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(row.actions.flat().every(Number.isFinite)).toBe(true);
  }
  const baseline = await episode({
    ...request,
    phase: 'compare',
    arm: 'baseline',
  });
  expect(fit.trace).toBe(baseline.trace);
  expect(fit.rows.length).toBeGreaterThan(0);
  for (const row of fit.rows) {
    expect(row.search).toBe(true);
    expect(
      Math.max(...row.offsets!) - Math.min(...row.offsets!),
    ).toBeLessThanOrEqual(0.04 / 0.018 + 1e-9);
    expect(row.offsets![row.pick]).toBe(Math.max(...row.offsets!));
  }
}, 30000);
