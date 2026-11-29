import { expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { catalogRlPilots } from '../../../tools/analysis/bots/rl-catalog-adapters';
import { rules } from '../rules';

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
});
