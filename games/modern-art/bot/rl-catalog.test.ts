import { expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { catalogRlPilots } from '../../../tools/analysis/bots/rl-catalog-adapters';
import { decisionContext } from '../../../tools/analysis/bots/rl-context';
import {
  artDemand,
  sealedDemandChoices,
  sellerChoices,
} from '../../../tools/analysis/bots/art-demand';
import { episode, type Policy } from '../../../tools/analysis/bots/rl-rollout';
import { rules } from '../rules';
import type { State } from '../rules/state';

it('bounds sealed bidding around an exact legal anchor without seeing another bid', () => {
  const seats = ['a', 'b', 'c', 'd'];
  const context = { seats, random: new RandomSource(12) };
  const initial = rules.initialize(context) as State;
  const seatId = initial.turnSeat!;
  const offer = rules.legalActions(initial, seatId).find((a) => {
    const next = rules.apply(initial, a, seatId, context).state as State;
    return next.auction?.kind === 'sealed';
  })!;
  expect(offer).toBeDefined();
  const auction = rules.apply(initial, offer, seatId, context).state as State;
  const decision = rules.decisions(auction)[0]!;
  const actions = rules.legalActions(auction, decision.seatId);
  const teacher = actions.at(-1)!;
  const { encode, shortlist } = catalogRlPilots['modern-art'];
  const input = {
    actions,
    decision,
    memory: null,
    random: new RandomSource(5),
    signal: new AbortController().signal,
    view: rules.project(auction, { role: 'player', seatId: decision.seatId }),
  };
  const picked = shortlist(input, teacher);
  expect(picked).toContain(teacher);
  expect(picked.length).toBeLessThan(actions.length);
  const other = seats.find((s) => s !== decision.seatId)!;
  const changed = structuredClone(auction);
  changed.auction!.sealedBids[other] = 8;
  const rich = (view: typeof input.view) => {
    const choice = { ...input, actions: picked, view };
    return decisionContext['modern-art'](choice, encode(choice));
  };
  const demand = (view: typeof input.view) =>
    artDemand({ ...input, view, actions: picked }, rich(view));
  const projected = rules.project(changed, {
    role: 'player',
    seatId: decision.seatId,
  });
  expect(demand(projected)).toEqual(demand(input.view));
  const frontier = sealedDemandChoices(input, teacher);
  expect(frontier).toContain(teacher);
  expect(frontier).toEqual(
    sealedDemandChoices({ ...input, view: projected }, teacher),
  );
  expect(frontier.every((a) => actions.includes(a))).toBe(true);
  for (const bidder of seats) {
    const choices = rules.legalActions(auction, bidder);
    const opening = {
      ...input,
      view: rules.project(auction, { role: 'player', seatId: bidder }),
      actions: choices,
      decision: rules.decisions(auction).find((d) => d.seatId === bidder)!,
    };
    const reference = choices.at(-1)!;
    const allowed = sellerChoices(opening, reference);
    if (bidder === auction.auction!.seller)
      expect(allowed).toEqual(sealedDemandChoices(opening, reference));
    else expect(allowed).toEqual([reference]);
  }
  const priced = demand(input.view).features;
  for (let i = 1; i < priced.length; i++)
    expect(priced[i]!.at(-3)!).toBeGreaterThanOrEqual(priced[i - 1]!.at(-3)!);
  expect(
    new Set(demand(input.view).features.map((row) => row.at(-6))).size,
  ).toBeGreaterThan(1);
  expect(
    rich(rules.project(changed, { role: 'player', seatId: decision.seatId })),
  ).toEqual(rich(input.view));
  expect(
    encode({
      ...input,
      actions: picked,
      view: rules.project(changed, { role: 'player', seatId: decision.seatId }),
    }),
  ).toEqual(encode({ ...input, actions: picked }));
  expect(
    new Set(
      rich(input.view).features.map((row) => row.slice(-12, -8).join(',')),
    ).size,
  ).toBeGreaterThan(1);
});

it('limits a price correction to auction decisions and preserves the neutral trace', async () => {
  const common = {
    game: 'modern-art',
    seed: 61831,
    seat: 2,
    pool: 1,
    block: 0,
    decisionContext: true,
  } as const;
  const demo = await episode({ ...common, phase: 'imitate' });
  const row = demo.rows[0]!;
  const pack = (count: number, index?: number, value = 0) => {
    const b = Buffer.alloc(4 * count);
    if (index !== undefined) b.writeFloatLE(value, index * 4);
    return b.toString('base64');
  };
  const obs = row.obs.length,
    act = row.actions[0]!.length;
  const anchor: Policy = {
    game: 'modern-art',
    schema: 1,
    obs,
    act,
    hidden: 1,
    state: pack(obs),
    action: pack(act, 6, 5),
    bias: pack(1),
    output: pack(1),
  };
  const compare = {
    ...common,
    phase: 'compare',
    residualMargin: 0.035,
    artNode: 'price',
  } as const;
  const baseline = await episode({ ...compare, arm: 'baseline' });
  const neutral = await episode({
    ...compare,
    arm: 'pure',
    model: anchor,
    anchor,
  });
  const change = await episode({
    ...compare,
    arm: 'pure',
    model: { ...anchor, output: pack(1, 0, 30) },
    anchor,
  });
  expect(neutral.actionTrace).toBe(baseline.actionTrace);
  expect(neutral.correctionPhases).toEqual({});
  expect(Object.keys(change.correctionPhases!)).toEqual(['price']);
  expect(change.actionTrace).not.toBe(baseline.actionTrace);
}, 30000);
