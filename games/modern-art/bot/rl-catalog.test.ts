import { expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { catalogRlPilots } from '../../../tools/analysis/bots/rl-catalog-adapters';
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
  expect(
    encode({
      ...input,
      actions: picked,
      view: rules.project(changed, { role: 'player', seatId: decision.seatId }),
    }),
  ).toEqual(encode({ ...input, actions: picked }));
});
