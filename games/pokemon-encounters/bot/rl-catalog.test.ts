import { bot as originalBot } from './index';
import { expect, it, vi } from 'vitest';
import type {
  GameRules,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { catalogRlPilots } from '../../../tools/analysis/bots/rl-catalog-adapters';
import { decisionContext } from '../../../tools/analysis/bots/rl-context';
import { trackPokemonRounds } from '../../../tools/analysis/bots/rl-pokemon-round';

const seats = ['a', 'b', 'c', 'd'];
it('uses awarded victories and the strongest rival score in a settled round', () => {
  const memory = { marker: 'old observation' };
  const observer = vi.fn(() => memory);
  const tracker = trackPokemonRounds({ ...originalBot, observe: observer });
  const input = {
    seatId: 'a',
    difficulty: 'juewu' as const,
    memory,
    view: {
      phase: 'round-result',
      roundNumber: 2,
      seatOrder: seats,
      winsBySeat: { a: 2, b: 2, c: 1, d: 0 },
      roundResult: {
        winners: ['a', 'c'],
        scores: {
          a: { total: 4 },
          b: { total: 8 },
          c: { total: 4 },
          d: { total: 12 },
        },
      },
    },
  };
  expect(tracker.strategy.observe(input)).toBe(memory);
  expect(observer).toHaveBeenCalledWith(input);
  expect(tracker.take().get(2)).toEqual({ lead: 0, scoreMargin: 0 });
  expect(tracker.take().size).toBe(0);
  input.view.roundNumber++;
  input.view.phase = 'match-result';
  input.view.winsBySeat.a = 3;
  input.view.roundResult.scores.a.total = -2;
  input.view.roundResult.winners = ['a'];
  tracker.strategy.observe(input);
  expect(tracker.take().get(3)).toEqual({ lead: 1, scoreMargin: 6 });
});
for (const id of ['pokemon-original'] as const) {
  it(`${id} treats unseen cards as unknown in both policy heads`, () => {
    const { encode } = catalogRlPilots[id];
    const rules: GameRules = catalogRlPilots[id].rules;
    const raw = rules.initialize({ seats, random: new RandomSource(8123) });
    const state = raw as { deck: string[]; [key: string]: JsonValue };
    const decision = rules.decisions(state)[0]!;
    const actions = rules.legalActions(state, decision.seatId);
    const input = {
      actions,
      decision,
      memory: null,
      random: new RandomSource(1),
      signal: new AbortController().signal,
    };
    const before = encode({
      ...input,
      view: rules.project(state, { role: 'player', seatId: decision.seatId }),
    });
    const next = { ...state, deck: [...state.deck].reverse() };
    if (id === 'pokemon-original') {
      const rich = (s: typeof state) => {
        const value = {
          ...input,
          view: rules.project(s, { role: 'player', seatId: decision.seatId }),
        };
        return decisionContext['pokemon-original'](value, encode(value));
      };
      expect(rich(next)).toEqual(rich(state));
      expect(rich(state).features.flat().every(Number.isFinite)).toBe(true);
    }
    expect(
      encode({
        ...input,
        view: rules.project(next, { role: 'player', seatId: decision.seatId }),
      }),
    ).toEqual(before);
    expect(before.features).toHaveLength(actions.length);
    expect(
      [...before.observation, ...before.features.flat()].every(Number.isFinite),
    ).toBe(true);
  });
}
