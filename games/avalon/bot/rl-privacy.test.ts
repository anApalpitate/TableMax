import { expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { rlPilots } from '../../../tools/analysis/bots/rl-pilots';
import { episode } from '../../../tools/analysis/bots/rl-rollout';
import { decisionContext } from '../../../tools/analysis/bots/rl-context';
import { rules, type State } from '../rules';

it('gives both RL heads identical inputs across hidden roles and unannounced votes', () => {
  const seats = ['a', 'b', 'c', 'd', 'e', 'f'];
  const state = rules.initialize({
    seats,
    random: new RandomSource(671),
  }) as State;
  const seat = seats.find((id) => state.roles[id] === 'servant')!;
  const others = seats.filter((id) => id !== seat);
  state.phase = 'vote';
  state.acknowledged = seats;
  state.team = seats.slice(0, 2);
  const encode = (s: State) => {
    const input = {
      view: rules.project(s, { role: 'player', seatId: seat }),
      actions: rules.legalActions(s, seat),
      decision: rules.decisions(s).find((d) => d.seatId === seat)!,
      memory: null,
      signal: new AbortController().signal,
      random: new RandomSource(5),
    };
    return decisionContext.avalon(input, rlPilots.avalon.encode(input));
  };
  const original = encode(state);
  const changed = structuredClone(state);
  const merlin = others.find((id) => changed.roles[id] === 'merlin')!;
  const assassin = others.find((id) => changed.roles[id] === 'assassin')!;
  [changed.roles[merlin], changed.roles[assassin]] = [
    changed.roles[assassin]!,
    changed.roles[merlin]!,
  ];
  changed.votes[assassin] = 'approve';
  expect(encode(changed)).toEqual(original);
  changed.votes[assassin] = 'reject';
  expect(encode(changed)).toEqual(original);
  expect(original.features).toHaveLength(2);
  expect(original.features[0]).not.toEqual(original.features[1]);
  const decisive = encode({ ...state, rejectedTeams: 4 });
  expect(decisive.features[0]).not.toEqual(decisive.features[1]);
  expect(decisive.features.map((row) => row.at(-1))).toEqual([0, -1]);
});

it('keeps evil mission and assassination outside the tuned policy while simulating their outcome', async () => {
  const request = {
    game: 'avalon',
    phase: 'imitate',
    profile: 'tuned',
    seed: 32544311,
    seat: 0,
    pool: 1,
    block: 0,
  } as const;
  const result = await episode(request);
  expect(result.faction).toBe('evil');
  expect(result.rows.length).toBeGreaterThan(0);
  expect(result.nodes['quest-card']).toBeUndefined();
  expect(result.nodes.assassinate).toBeUndefined();
  expect(result.trace).toBe(
    (await episode({ ...request, phase: 'compare', arm: 'baseline' })).trace,
  );
}, 30000);
