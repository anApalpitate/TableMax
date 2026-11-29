import { expect, it, vi } from 'vitest';
import type {
  GameRules,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { catalogRlPilots } from '../../../tools/analysis/bots/rl-catalog-adapters';
import { decisionContext } from '../../../tools/analysis/bots/rl-context';
import { createFixedWorkExpansionBot } from '../expansion/bot/evaluation';
import { createInitialState, pokemonExpansion } from '../expansion';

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
    if (id === 'pokemon-expansion')
      expect(
        new Set(before.features.map((features) => JSON.stringify(features)))
          .size,
      ).toBe(actions.length);
  });
}

it('uses bounded expansion decisions without consulting the wall clock', async () => {
  const random = new RandomSource(81673);
  const context = { seats, random };
  let state = createInitialState(context, 'events-research-v3');
  for (let i = 0; i < 16 && state.phase !== 'draw'; i++) {
    const decision = pokemonExpansion.decisions(state)[0]!;
    const action = pokemonExpansion.legalActions(state, decision.seatId)[0]!;
    state = pokemonExpansion.apply(
      state,
      action,
      decision.seatId,
      context,
    ).state;
  }
  expect(state.phase).toBe('draw');
  const decision = pokemonExpansion.decisions(state)[0]!;
  const actions = pokemonExpansion.legalActions(state, decision.seatId);
  const view = pokemonExpansion.project(state, {
    role: 'player',
    seatId: decision.seatId,
  });
  const bot = createFixedWorkExpansionBot('balanced');
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => {
    throw Error('Unexpected clock read');
  });
  try {
    const sample = async () => {
      const random = new RandomSource(475);
      const result = await bot.decide({
        view,
        actions,
        decision,
        random,
        memory: null,
        difficulty: 'juewu',
        signal: new AbortController().signal,
      });
      return { ...result, random: random.state };
    };
    const first = await sample();
    expect(first).toEqual(await sample());
    expect(actions).toContainEqual(first.action);
  } finally {
    clock.mockRestore();
  }
}, 15000);
