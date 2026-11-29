import { expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { rlPilots } from '../../../tools/analysis/bots/rl-pilots';
import { episode, type Policy } from '../../../tools/analysis/bots/rl-rollout';
import { decisionContext } from '../../../tools/analysis/bots/rl-context';
import { merlinVoteLikelihood } from '../../../tools/analysis/bots/avalon-role-evidence';
import type { AvalonView } from '../types';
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

it('uses revealed proposal and voting records for a role-sampled assassin terminal choice', async () => {
  const sampled = {
    game: 'avalon',
    phase: 'imitate',
    profile: 'tuned',
    seed: 32544311,
    seat: -1,
    pool: 1,
    block: 0,
    decisionContext: true,
    learnedRole: 'assassin',
    learnedPhase: 'assassinate',
  } as const;
  for (let i = 0; i < 20; i++) {
    const req = { ...sampled, seed: sampled.seed + i };
    const run = await episode(req);
    expect(run.role).toBe('assassin');
    const explicit = await episode({ ...req, seat: run.focusSeat });
    expect(explicit.trace).toBe(run.trace);
    if (!run.rows.length) continue;
    expect(Object.keys(run.nodes)).toEqual(['assassinate']);
    expect(run.rows).toHaveLength(1);
    expect(run.rows[0]!.actions.every((a) => a.every(Number.isFinite))).toBe(
      true,
    );
    return;
  }
  throw Error('No assassination among fixed training examples');
}, 30000);

it('keeps every action identical for a non-Merlin seat under Merlin-scoped evaluation', async () => {
  const request = {
    game: 'avalon',
    profile: 'tuned',
    seed: 32544311,
    seat: 0,
    pool: 1,
    block: 0,
    decisionContext: true,
  } as const;
  const demo = await episode({ ...request, phase: 'imitate' });
  const obs = demo.rows[0]!.obs.length,
    act = demo.rows[0]!.actions[0]!.length;
  const pack = (length: number, first?: number) => {
    const b = Buffer.alloc(4 * length);
    if (first !== undefined) b.writeFloatLE(first, 0);
    return b.toString('base64');
  };
  const anchor: Policy = {
    schema: 1,
    game: 'avalon',
    obs,
    act,
    hidden: 1,
    state: pack(obs),
    action: pack(act, 5),
    bias: pack(1),
    output: pack(1),
  };
  const compare = {
    ...request,
    phase: 'compare',
    learnedRole: 'merlin',
    residualMargin: 0.04,
  } as const;
  const reference = await episode({ ...compare, arm: 'baseline' });
  const candidate = await episode({
    ...compare,
    arm: 'pure',
    anchor,
    model: { ...anchor, output: pack(1, 30) },
  });
  expect(candidate.role).not.toBe('merlin');
  expect(candidate.actionTrace).toBe(reference.actionTrace);
  expect(candidate.won).toBe(reference.won);
}, 30000);

it('applies a Merlin vote correction only during the selected phase', async () => {
  const seed = 1004619688;
  const seats = Array.from({ length: 6 }, (_, i) => 'seat-' + (i + 1));
  const state = rules.initialize({
    seats,
    random: new RandomSource(seed),
  }) as State;
  const seat = seats.findIndex((id) => state.roles[id] === 'merlin');
  const request = {
    game: 'avalon',
    profile: 'tuned',
    seed,
    seat,
    pool: 1,
    block: 0,
    decisionContext: true,
  } as const;
  const rows = (await episode({ ...request, phase: 'imitate' })).rows;
  const obs = rows[0]!.obs.length,
    act = rows[0]!.actions[0]!.length;
  const pack = (n: number, index?: number, value = 0) => {
    const b = Buffer.alloc(4 * n);
    if (index !== undefined) b.writeFloatLE(value, index * 4);
    return b.toString('base64');
  };
  const anchor: Policy = {
    game: 'avalon',
    schema: 1,
    obs,
    act,
    hidden: 1,
    state: pack(obs),
    action: pack(act, 7, -5),
    bias: pack(1),
    output: pack(1),
  };
  const compare = {
    ...request,
    phase: 'compare',
    learnedRole: 'merlin',
    residualMargin: 0.04,
  } as const;
  const base = await episode({ ...compare, arm: 'baseline' });
  const model = { ...anchor, output: pack(1, 0, 5) };
  const team = await episode({
    ...compare,
    arm: 'pure',
    learnedPhase: 'team',
    model,
    anchor,
  });
  const vote = await episode({
    ...compare,
    arm: 'pure',
    learnedPhase: 'vote',
    model,
    anchor,
  });
  expect(team.actionTrace).toBe(base.actionTrace);
  expect(team.correctionPhases).toEqual({});
  expect(vote.role).toBe('merlin');
  expect(Object.keys(vote.correctionPhases!)).toEqual(['vote']);
  expect(vote.actionTrace).not.toBe(base.actionTrace);
}, 30000);
it('infers only from public vote evidence and keeps uncertainty when no evidence exists', () => {
  const seats = ['a', 'b', 'c', 'd', 'e', 'f'];
  const state = rules.initialize({
    seats,
    random: new RandomSource(671),
  }) as State;
  const seat = seats.find((id) => state.roles[id] === 'assassin')!;
  const view = rules.project(state, {
    role: 'player',
    seatId: seat,
  }) as AvalonView;
  view.phase = 'assassinate';
  const signal = new AbortController().signal;
  const empty = merlinVoteLikelihood(view, signal);
  expect(empty.size).toBe(4);
  for (const probability of empty.values())
    expect(probability).toBeCloseTo(0.25);
  const good = [...empty.keys()];
  view.history = [
    {
      questNumber: 1,
      proposalNumber: 1,
      leader: good[0]!,
      team: [seat, good[0]!],
      votes: Object.fromEntries(
        seats.map((id) => [id, id === good[1] ? 'reject' : 'approve']),
      ),
      approved: true,
    },
  ];
  const informed = merlinVoteLikelihood(view, signal);
  expect(informed.get(good[1]!)).toBeGreaterThan(informed.get(good[0]!)!);
  expect([...informed.values()].reduce((s, x) => s + x, 0)).toBeCloseTo(1);
  const altered = structuredClone(view);
  altered.revealedRoles = { ...state.roles };
  altered.submittedSeats = [...seats];
  expect(merlinVoteLikelihood(altered, signal)).toEqual(informed);
});
