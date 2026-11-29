import { expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { catalogRlPilots } from '../../../tools/analysis/bots/rl-catalog-adapters';
import { rules } from '../rules';
import { tile } from '../rules/data';
import { episode, type Policy } from '../../../tools/analysis/bots/rl-rollout';
import { raAuctionContext } from '../../../tools/analysis/bots/rl-context';

it('learns bid and pass without changing the reference draw / invoke choice', () => {
  const seats = ['a', 'b', 'c', 'd'];
  const context = {
    seats,
    random: new RandomSource(55),
    setup: { publicScoring: false },
  };
  const opening = rules.initialize(context);
  const turn = rules.decisions(opening)[0]!;
  const choices = (state: typeof opening) => {
    const decision = rules.decisions(state)[0]!;
    return {
      decision,
      actions: rules.legalActions(state, decision.seatId),
      view: rules.project(state, { role: 'player', seatId: decision.seatId }),
      memory: null,
      signal: new AbortController().signal,
      random: new RandomSource(5),
    };
  };
  const turnInput = choices(opening);
  const draw = turnInput.actions.find((a) => a.type === 'draw')!;
  expect(draw).toBeDefined();
  expect(catalogRlPilots.ra.shortlist(turnInput, draw)).toEqual([draw]);
  const auction = rules.apply(
    opening,
    { type: 'invokeRa' },
    turn.seatId,
    context,
  ).state;
  const auctionInput = choices(auction);
  const bid = auctionInput.actions.find((a) => a.type === 'bid')!;
  expect(bid).toBeDefined();
  expect(catalogRlPilots.ra.shortlist(auctionInput, bid)).toEqual(
    auctionInput.actions.filter((a) => a.type === 'bid' || a.type === 'pass'),
  );
  const withHeld = structuredClone(auctionInput.view);
  withHeld.players.find((p) => p.seat === auctionInput.decision.seatId)!.held =
    [tile('art-1'), tile('writing-1')];
  const encodeLot = (id: string) =>
    catalogRlPilots.ra.encode({
      ...auctionInput,
      view: {
        ...withHeld,
        lot: withHeld.lot.map((_, i) => (i === 0 ? tile(id) : null)),
      },
    });
  const repeated = encodeLot('art-2');
  const set = encodeLot('religion-1');
  expect(repeated.observation).toEqual(set.observation);
  expect(repeated.features).not.toEqual(set.features);
  const before = raAuctionContext(
    auctionInput,
    catalogRlPilots.ra.encode(auctionInput),
  );
  const lastView = structuredClone(auctionInput.view);
  lastView.auction!.bids = lastView.players
    .filter((p) => p.seat !== auctionInput.decision.seatId)
    .map((p) => ({ seat: p.seat, disk: null }));
  const lastInput = { ...auctionInput, view: lastView };
  const last = raAuctionContext(
    lastInput,
    catalogRlPilots.ra.encode(lastInput),
  );
  for (const [i, action] of auctionInput.actions.entries()) {
    const win = before.features[i]!.at(-5)!;
    expect(win).toBeGreaterThanOrEqual(0);
    expect(win).toBeLessThanOrEqual(1 + 1e-12);
    expect(last.features[i]!.at(-5)).toBe(action.type === 'bid' ? 1 : 0);
  }
});

it('preserves the whole reference action trace with an exact imitation anchor', async () => {
  const req = { game: 'ra', seed: 61831, seat: 2, pool: 1, block: 0 } as const;
  const demo = await episode({ ...req, phase: 'imitate' });
  const row = demo.rows[0]!;
  const zeros = (width: number) => Buffer.alloc(4 * width).toString('base64');
  const model: Policy = {
    game: 'ra',
    schema: 1,
    obs: row.obs.length,
    act: row.actions[0]!.length,
    hidden: 1,
    state: zeros(row.obs.length),
    action: zeros(row.actions[0]!.length),
    bias: zeros(1),
    output: zeros(1),
    teacherPrior: 0.72,
  };
  const compare = { ...req, phase: 'compare', residualMargin: 0.04 } as const;
  const base = await episode({ ...compare, arm: 'baseline' });
  const neutral = await episode({
    ...compare,
    model,
    anchor: model,
    arm: 'pure',
  });
  expect(neutral.actionTrace).toBe(base.actionTrace);
  expect(neutral.won).toBe(base.won);
  const training = await episode({
    ...req,
    phase: 'collect',
    residualMargin: 0.04,
    model,
    anchor: model,
  });
  expect(
    training.rows.every((r) => r.anchorLogits?.length === r.actions.length),
  ).toBe(true);
}, 30000);

it('reuses an exact reference prefix and exposes only authorized features from each fork', async () => {
  const request = {
    game: 'ra',
    seed: 61831,
    seat: 2,
    pool: 1,
    block: 0,
    phase: 'compare',
    arm: 'baseline',
  } as const;
  const baseline = await episode(request);
  const result = await episode({ ...request, branchSamples: 3 });
  expect(result.trace).toEqual(baseline.trace);
  expect(result.counterfactuals).toHaveLength(3);
  expect(new Set(result.counterfactuals!.map((row) => row.step)).size).toBe(3);
  for (const row of result.counterfactuals!) {
    expect(row.baselineDigest).toBe(baseline.trace);
    expect(row.branchDigest).not.toBe(baseline.trace);
    expect(row.actions).toHaveLength(2);
    expect([-1, 0, 1]).toContain(row.gain);
    expect(row).not.toHaveProperty('snapshot');
  }
}, 30000);
