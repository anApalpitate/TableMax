import { expect, it } from 'vitest';
import {
  episode,
  policyScores,
  type Policy,
} from '../../../tools/analysis/bots/rl-rollout';
import { rules } from '..';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { rlPilots } from '../../../tools/analysis/bots/rl-pilots';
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
    return rlPilots.uno.encode({
      view: rules.project(s, { role: 'player', seatId: decision.seatId }),
      actions: rules.legalActions(s, decision.seatId),
      decision,
      memory: null,
      signal: new AbortController().signal,
      random: new RandomSource(5),
    });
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
