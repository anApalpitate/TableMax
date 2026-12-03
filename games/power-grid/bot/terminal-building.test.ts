import { expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { maximumProduction } from '../rules/production';
import { rules, type State } from '../rules';
import { emptyStock } from '../data/catalog';
import type { PowerGridView } from '../types';
import { bot } from './index';
import {
  fixedTerminalStop,
  terminalBuildingCandidate,
} from './terminal-building';
import { terminalBuildingFixture } from './test-fixtures';

const seats = ['S1', 'S2', 'S3', 'S4'];
const fresh = () => ({ seats, random: new RandomSource(49802) });

function request(state: State) {
  const decision = rules.decisions(state)[0]!;
  return {
    decision,
    view: rules.project(state, { role: 'player', seatId: decision.seatId }),
    actions: rules.legalActions(state, decision.seatId),
    memory: null,
    difficulty: 'default' as const,
    random: new RandomSource(17),
    signal: new AbortController().signal,
  };
}

it('keeps the triggering construction and decisions in other phases at default', async () => {
  const state = terminalBuildingFixture(fresh());
  state.players.S3!.cities.pop();
  const before = request(state);
  const expected = await bot.decide(before);
  expect(expected.action).toMatchObject({ type: 'build' });
  expect(await terminalBuildingCandidate.decide(before)).toEqual(expected);
  expect(await fixedTerminalStop.decide(before)).toEqual(expected);

  const opening = request(rules.initialize(fresh()) as State);
  const base = await bot.decide(opening);
  expect(
    await terminalBuildingCandidate.decide({
      ...opening,
      random: new RandomSource(17),
    }),
  ).toEqual(base);
  expect(
    await fixedTerminalStop.decide({
      ...opening,
      random: new RandomSource(17),
    }),
  ).toEqual(base);
});

it('stops when the last builder already has all funded cities', async () => {
  const state = terminalBuildingFixture(fresh());
  expect(maximumProduction(state.players.S1!.plants)).toBe(16);
  const input = request(state);
  expect((await bot.decide(input)).action).toMatchObject({ type: 'build' });
  for (const candidate of [terminalBuildingCandidate, fixedTerminalStop]) {
    expect(await candidate.decide(input)).toEqual({
      action: { type: 'finish' },
      memory: true,
    });
  }
  const end = rules.apply(state, { type: 'finish' }, 'S1', fresh())
    .state as State;
  expect(end.finalResults.find(({ seatId }) => seatId === 'S1')).toMatchObject({
    powered: 16,
    cash: 132,
    cities: 16,
  });
});

it('compares actual continuation against later builders and remembers the single override', async () => {
  const state = terminalBuildingFixture(fresh(), true);
  const input = request(state);
  const base = await bot.decide(input);
  expect(base.action).toMatchObject({ type: 'build' });
  expect(await fixedTerminalStop.decide(input)).toEqual(base);
  expect(await terminalBuildingCandidate.decide(input)).toEqual({
    action: { type: 'finish' },
    memory: true,
  });
  expect(
    await terminalBuildingCandidate.decide({ ...input, memory: true }),
  ).toEqual({ ...base, memory: true });
  expect(() => terminalBuildingCandidate.validateMemory(false)).toThrow();

  // A newly available rival destination can be lost or become more expensive
  // after our construction. The unknown budget now affects the comparison.
  state.players.S2!.cities = state.players.S2!.cities.filter((id) =>
    state.players.S1!.cities.includes(id),
  );
  const uncertain = request(state);
  expect(await terminalBuildingCandidate.decide(uncertain)).toEqual(
    await bot.decide(uncertain),
  );
});

it('saves cash when only a finished builder can tie the focal supply', async () => {
  const state = terminalBuildingFixture(fresh(), true);
  state.players.S2!.cities = state.players.S2!.cities.filter((id) =>
    state.players.S1!.cities.includes(id),
  );
  const input = request(state);
  // Keep the actual board and legal prices. Probe the public fuel ceilings from
  // a last-round tie where an earlier seat has finished and an irrelevant later
  // builder can still change its city selections.
  const view = input.view as PowerGridView;
  view.players.S2!.plants = [{ id: 44, resources: emptyStock() }];
  view.players.S3!.plants = [
    { id: 31, resources: { ...emptyStock(), coal: 3 } },
    { id: 33, resources: emptyStock() },
    { id: 50, resources: emptyStock() },
  ];
  expect(maximumProduction(view.players.S3!.plants)).toBe(16);
  expect((await bot.decide(input)).action).toMatchObject({ type: 'build' });
  expect(await terminalBuildingCandidate.decide(input)).toEqual({
    action: { type: 'finish' },
    memory: true,
  });
});
