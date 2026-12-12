import { expect, it, vi } from 'vitest';
import type {
  GameRules,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { catalogRlPilots } from '../../../tools/analysis/bots/rl-catalog-adapters';
import { decisionContext } from '../../../tools/analysis/bots/rl-context';
import { createFixedWorkExpansionBot } from '../expansion/bot/evaluation';
import { bot as expansionBot } from '../expansion/bot';
import { timedExpansionPolicy } from '../../../tools/analysis/bots/rl-expansion-clock';
import { trackPokemonRounds } from '../../../tools/analysis/bots/rl-pokemon-round';
import { createInitialState, pokemonExpansion } from '../expansion';

const seats = ['a', 'b', 'c', 'd'];
it('uses awarded victories and the strongest rival score in a settled round', () => {
  const memory = { marker: 'old observation' };
  const observer = vi.fn(() => memory);
  const tracker = trackPokemonRounds({ ...expansionBot, observe: observer });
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

function expansionDrawInput() {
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
  return {
    view,
    actions,
    decision,
    memory: null,
    difficulty: 'juewu' as const,
    signal: new AbortController().signal,
  };
}

it('uses bounded expansion decisions without consulting the wall clock', async () => {
  const input = expansionDrawInput();
  const bot = createFixedWorkExpansionBot('balanced');
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => {
    throw Error('Unexpected clock read');
  });
  try {
    const sample = async () => {
      const random = new RandomSource(475);
      const result = await bot.decide({
        ...input,
        random,
      });
      return { ...result, random: random.state };
    };
    const first = await sample();
    expect(first).toEqual(await sample());
    expect(input.actions).toContainEqual(first.action);
  } finally {
    clock.mockRestore();
  }
}, 15000);

it('recomputes a deadline-truncated production decision and rejects changed replay inputs', async () => {
  const input = expansionDrawInput();
  let readings = 0;
  const clock = vi
    .spyOn(performance, 'now')
    .mockImplementation(() => 800 * readings++);
  const recording = timedExpansionPolicy({ mode: 'record' });
  const sample = (bot: typeof expansionBot, seed = 475) =>
    bot.decide({ ...input, random: new RandomSource(seed) });
  try {
    const expected = await sample(expansionBot);
    readings = 0;
    expect(await sample(recording.strategy)).toEqual(expected);
    const { decisions } = recording.finish();
    expect(decisions[0]!.ticks).toContainEqual(['root', 800]);
    clock.mockImplementation(() => {
      throw Error('Replay consulted the live clock');
    });
    const replay = timedExpansionPolicy({ mode: 'replay', decisions });
    expect(await sample(replay.strategy)).toEqual(expected);
    expect(replay.finish().reused).toBe(1);
    const changed = timedExpansionPolicy({ mode: 'replay', decisions });
    await expect(sample(changed.strategy, 476)).rejects.toThrow(
      'input mismatch',
    );
    const shortened = structuredClone(decisions);
    shortened[0]!.ticks.pop();
    await expect(
      sample(
        timedExpansionPolicy({ mode: 'replay', decisions: shortened }).strategy,
      ),
    ).rejects.toThrow('budget check');
  } finally {
    clock.mockRestore();
  }
});
