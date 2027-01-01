import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import type {
  BotDifficulty,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { bot } from '../../../games/pokemon-encounters/bot/index';
import type { StrategyMemory } from '../../../games/pokemon-encounters/bot/memory';
import { rules, type Action } from '../../../games/pokemon-encounters/rules';
import type { State } from '../../../games/pokemon-encounters/rules/state';
import type { PokemonView } from '../../../games/pokemon-encounters/rules/project';
import { basicAction } from '../../../games/pokemon-encounters/bot/strategy';

export type Profile = 'default' | 'doubao' | 'juewu' | 'mixed' | 'baseline';
export async function playSeed(profile: Profile, count: number) {
  const phases = new Set<string>();
  const seats = Array.from({ length: count }, (_, index) => `S${index + 1}`);
  const random = new RandomSource(31 + count);
  let state = rules.initialize({ seats, random }) as State;
  const memories = Object.fromEntries(
    seats.map((seat) => [seat, null as JsonValue]),
  );
  let steps = 0;
  let turns = 0,
    replacements = 0,
    blind = 0,
    discards = 0;
  const level = (seat: string): BotDifficulty =>
    profile === 'mixed'
      ? (['default', 'doubao', 'juewu'] as const)[seats.indexOf(seat) % 3]!
      : profile === 'baseline'
        ? 'default'
        : profile;
  while (!rules.ended(state) && steps++ < 2000) {
    phases.add(state.phase);
    if (state.phase === 'round-result') {
      state = rules.applyLifecycle(
        state,
        { type: 'next-round' },
        { seats, random },
      ).state as State;
      continue;
    }
    const decision = rules.decisions(state)[0]!;
    const difficulty = level(decision.seatId);
    const ownView = rules.project(state, {
      role: 'player',
      seatId: decision.seatId,
    }) as PokemonView;
    const result =
      profile === 'baseline'
        ? {
            action: basicAction(
              ownView,
              rules.legalActions(state, decision.seatId) as Action[],
              decision.seatId,
            ),
            memory: null,
          }
        : await bot.decide({
            difficulty,
            view: ownView,
            actions: rules.legalActions(state, decision.seatId),
            decision,
            memory: memories[decision.seatId]!,
            random: {
              next() {
                throw new Error('Unexpected strategy RNG');
              },
            },
            signal: new AbortController().signal,
          });
    assert(
      rules
        .legalActions(state, decision.seatId)
        .some((legal) => isDeepStrictEqual(legal, result.action)),
      `${profile}/${count}: illegal choice at step ${steps}`,
    );
    const action = result.action as Action;
    if (state.phase === 'place' && action.type === 'replace') {
      replacements++;
      if (
        !ownView.boards[decision.seatId]![action.slot]!.faceUp &&
        !(memories[decision.seatId] as StrategyMemory | null)?.cards[
          action.slot
        ]
      )
        blind++;
    }
    if (action.type === 'discard-held') discards++;
    const previous = state;
    memories[decision.seatId] = bot.validateMemory(result.memory);
    state = rules.apply(state, result.action, decision.seatId, {
      seats,
      random,
    }).state as State;
    if (
      previous.phase !== 'initial-flip' &&
      (previous.turnSeat !== state.turnSeat || state.roundResult)
    )
      turns++;
    if (profile !== 'baseline')
      for (const seat of seats)
        memories[seat] = bot.observe!({
          view: rules.project(state, { role: 'player', seatId: seat }),
          memory: memories[seat]!,
          seatId: seat,
          difficulty: level(seat),
        });
    rules.validateState(state, seats);
  }
  assert(steps < 2000, `${profile}/${count} stalled`);
  assert(state.matchWinners.length > 0);
  return {
    phases: [...phases],
    metrics: {
      profile,
      players: count,
      seed: 31 + count,
      steps,
      ordinaryTurns: turns,
      replacements,
      blind,
      blindRatio: replacements ? blind / replacements : 0,
      discards,
      discardRatio: turns ? discards / turns : 0,
      rounds: state.roundNumber,
      winners: state.matchWinners,
      wins: state.winsBySeat,
    },
  };
}
