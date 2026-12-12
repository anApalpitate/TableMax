import { expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { gridChoices } from '../../../tools/analysis/bots/rl-adapters';
import { rlPilots } from '../../../tools/analysis/bots/rl-pilots';
import { withGridTerminalProgress } from '../../../tools/analysis/bots/rl-grid-terminal-progress';
import {
  decisionContext,
  gridOpeningFuelContext,
} from '../../../tools/analysis/bots/rl-context';
import {
  purchaseEstimator,
  isOpeningFuelDecision,
} from '../../../tools/analysis/bots/rl-grid-economy';
import type { Action, PowerGridView } from '../types';
import { emptyStock, RESOURCES } from '../data/catalog';
import { CITIES } from '../data/germany';
import { forecast } from './planner';
import { rules } from '../rules';
import { pressureAuction } from './test-fixtures';
import { episode, type Policy } from '../../../tools/analysis/bots/rl-rollout';
import { collectGridSupplyPair } from '../../../tools/analysis/bots/collect-grid-supply-pair';

it('uses current Doubao for supply labels, zero correction and a single legal replacement', async () => {
  // A closed development opening with an archived first-stop win change.
  const seed = 3864804788;
  const archived = await collectGridSupplyPair({
    seed,
    seat: 0,
    opponents: ['doubao', 'doubao', 'doubao'],
  });
  expect(archived.pair?.gain).toBe(1);
  const request = {
    game: 'power-grid',
    phase: 'compare',
    seed,
    block: 0,
    seat: 0,
    pool: 2,
    profile: 'tuned',
    residualMargin: 0.025,
    gridReleaseSupply: true,
  } as const;
  const gathered = await episode({
    ...request,
    arm: 'baseline',
    branchSamples: 1,
  });
  expect(gathered.actionTrace).toBe(archived.base.trace);
  expect(gathered.counterfactuals).toHaveLength(1);
  expect(gathered.counterfactuals![0]).toMatchObject({
    decisionId: archived.pair!.decisionId,
    step: archived.pair!.step,
    gain: archived.pair!.gain,
    baselineDigest: archived.base.digest,
    branchDigest: archived.pair!.branch.digest,
  });
  const [sample] = gathered.counterfactuals!;
  expect(sample!.obs).toHaveLength(22);
  expect(sample!.actions.map((row) => row.length)).toEqual([7, 7]);
  expect(
    [...sample!.obs, ...sample!.actions.flat()].every((v) => v >= 0 && v <= 1),
  ).toBe(true);
  const encode = (weights: number[]) => {
    const bytes = Buffer.alloc(weights.length * 4);
    weights.forEach((value, i) => bytes.writeFloatLE(value, i * 4));
    return bytes.toString('base64');
  };
  const zero: Policy = {
    game: 'power-grid',
    schema: 1,
    obs: 22,
    act: 7,
    hidden: 1,
    state: encode(Array(22).fill(0)),
    action: encode(Array(7).fill(0)),
    bias: encode([0]),
    output: encode([1]),
  };
  const noCorrection = await episode({ ...request, model: zero, anchor: zero });
  expect(noCorrection.actionTrace).toBe(archived.base.trace);
  expect(noCorrection.correctionPhases).toEqual({});
  const fixedStop = await episode({ ...request, arm: 'grid-fixed-stop' });
  expect(fixedStop.actionTrace).toBe(archived.pair!.branch.trace);
  expect(fixedStop.won).toBe(Number(archived.pair!.branch.won));
  expect(fixedStop.correctionPhases).toEqual({ powering: 1 });
  await expect(
    episode({ ...request, arm: 'grid-fixed-stop', model: zero }),
  ).rejects.toThrow(
    'Fixed stop requires an unlearned release-supply comparison',
  );
  const chooseFinish = { ...zero, action: encode([1, 0, 0, 0, 0, 0, 0]) };
  const changed = await episode({
    ...request,
    model: chooseFinish,
    anchor: zero,
  });
  expect(changed.actionTrace).toBe(archived.pair!.branch.trace);
  expect(changed.nodes).toEqual({ finish: 1 });
  expect(changed.correctionPhases).toEqual({ powering: 1 });
}, 15_000);

it('retains the exact legal recommendation and parameter features in all trainable phases', () => {
  const seats = ['S1', 'S2', 'S3'];
  const auction = pressureAuction({ seats, random: new RandomSource(11) }, 4);
  const seatId = auction.actor!;
  for (const phase of [
    'auction',
    'resources',
    'building',
    'powering',
  ] as const) {
    const state = structuredClone(auction);
    state.phase = phase;
    state.players[seatId]!.plants[0]!.resources.oil = 2;
    const actions = rules.legalActions(state, seatId);
    const type = {
      auction: 'bid',
      resources: 'buy-resource',
      building: 'build',
      powering: 'run',
    }[phase];
    const teacher = actions
      .filter((a) => (a as { type: string }).type === type)
      .at(-1)!;
    expect(teacher).toBeDefined();
    const input = {
      view: rules.project(state, { role: 'player', seatId }),
      actions,
      decision: { id: phase, seatId },
      memory: null,
      signal: new AbortController().signal,
      random: new RandomSource(4),
    };
    const choices = gridChoices(input, teacher);
    expect(choices).toContain(teacher);
    expect(choices.length).toBeGreaterThan(1);
    expect(choices.every((a) => actions.includes(a))).toBe(true);
    const candidate = { ...input, actions: choices };
    const encoded = decisionContext['power-grid'](
      candidate,
      rlPilots['power-grid'].encode(candidate),
    );
    expect(encoded.features).toHaveLength(choices.length);
    expect(encoded.features.flat().every(Number.isFinite)).toBe(true);
    expect(encoded.observation.every(Number.isFinite)).toBe(true);
    if (phase === 'auction')
      expect(choices.length).toBeLessThan(actions.length);
  }
});

it('prices a fuel batch against the rules and keeps later purchases in the same round on the reference', () => {
  const ctx = { seats: ['S1', 'S2', 'S3'], random: new RandomSource(11) };
  const state = pressureAuction(ctx, 4);
  state.phase = 'resources';
  state.auction = null;
  const seat = state.actor!;
  const view = rules.project(state, {
    role: 'player',
    seatId: seat,
  }) as PowerGridView;
  const actions = rules.legalActions(state, seat) as Action[];
  const batch = actions.find(
    (a) => a.type === 'buy-resource' && (a.quantity ?? 1) > 1,
  )!;
  expect(batch).toBeDefined();
  const after = rules.apply(state, batch, seat, ctx).state;
  const next = rules.project(after, {
    role: 'player',
    seatId: seat,
  }) as PowerGridView;
  const evaluate = purchaseEstimator(view);
  const buy = evaluate(batch);
  expect(buy.expense).toBeGreaterThan(0);
  expect(buy.cash).toBe(next.self!.cash);
  expect(buy.output).toBe(purchaseEstimator(next)({ type: 'finish' }).output);
  expect(isOpeningFuelDecision(view)).toBe(true);
  expect(isOpeningFuelDecision(next)).toBe(false);
  expect(
    isOpeningFuelDecision({
      ...next,
      latest: { ...next.latest!, verb: 'transfer' },
    }),
  ).toBe(false);
  expect(
    isOpeningFuelDecision({
      ...next,
      latest: { ...next.latest!, actor: ctx.seats.find((s) => s !== seat)! },
    }),
  ).toBe(true);
  expect(evaluate({ type: 'finish' }).cash).toBe(view.self!.cash);
  const input = {
    view,
    actions: [batch],
    decision: { id: 'purchase', seatId: seat },
    memory: null,
    random: new RandomSource(31),
    signal: new AbortController().signal,
  };
  const base = rlPilots['power-grid'].encode(input);
  const encoded = gridOpeningFuelContext(input, base);
  expect(encoded.features[0]![base.features[0]!.length + 5]).toBe(
    Math.min(1, next.self!.cash / 150),
  );
  const budget = forecast(
    view,
    view.players[seat]!.plants,
    view.self!.cash,
    1,
    input.signal,
    128,
  );
  expect(encoded.observation.slice(-4)).toEqual(
    RESOURCES.map((r) => Math.min(1, budget.demand[r] / 8)),
  );
});

it('requires a funded winning terminal route before overriding a stop', async () => {
  const context = { seats: ['S1', 'S2', 'S3'], random: new RandomSource(11) };
  const state = pressureAuction(context, 4);
  const seatId = context.seats[0]!;
  state.phase = 'building';
  state.step = 3;
  state.market = [];
  state.actor = seatId;
  const opening = rules.project(state, {
    role: 'player',
    seatId,
  }) as PowerGridView;
  state.players[seatId]!.cities = CITIES.filter(({ region }) =>
    state.regions.includes(region),
  )
    .slice(0, opening.endThreshold - 2)
    .map(({ id }) => id);
  for (const [index, id] of [33, 13, 18].entries()) {
    state.players[context.seats[index]!]!.plants = [
      { id, resources: emptyStock() },
    ];
  }
  const strategy = withGridTerminalProgress({
    ...rlPilots['power-grid'].bot,
    decide: async () => ({ action: { type: 'finish' }, memory: null }),
  });
  const decide = () =>
    strategy.decide({
      view: rules.project(state, { role: 'player', seatId }),
      actions: rules.legalActions(state, seatId),
      decision: { id: 'building', seatId },
      memory: null,
      random: new RandomSource(11),
      signal: new AbortController().signal,
    });

  const decision = decide();
  expect(decision).toBeInstanceOf(Promise);
  const result = await decision;
  expect(result.action).toMatchObject({ type: 'build' });
  expect(rules.legalActions(state, seatId)).toContainEqual(result.action);
  const view = rules.project(state, {
    role: 'player',
    seatId,
  }) as PowerGridView;
  const first = view.buildOptions.find(
    ({ cityId }) => cityId === (result.action as { cityId: string }).cityId,
  )!;
  state.players[seatId]!.cash = first.cost;
  expect((await decide()).action).toEqual({ type: 'finish' });
  state.players[seatId]!.cash = 100;
  state.players.S2!.plants = [{ id: 37, resources: emptyStock() }];
  expect((await decide()).action).toEqual({ type: 'finish' });
});
