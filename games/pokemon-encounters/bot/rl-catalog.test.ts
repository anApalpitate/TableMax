import { expect, it } from 'vitest';
import type {
  GameRules,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { catalogRlPilots } from '../../../tools/analysis/bots/rl-catalog-adapters';

const seats = ['a', 'b', 'c', 'd'];
for (const id of ['pokemon-original', 'pokemon-expansion'] as const) {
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
    if (id === 'pokemon-expansion')
      expect(
        new Set(before.features.map((features) => JSON.stringify(features)))
          .size,
      ).toBe(actions.length);
  });
}
