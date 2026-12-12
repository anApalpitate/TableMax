import type { BotStrategy } from '../../../packages/game-sdk/src/index';
import type { PokemonView } from '../../../games/pokemon-encounters/rules/project';
import type { View as ExpansionView } from '../../../games/pokemon-encounters/expansion/project';

export function trackPokemonRounds(strategy: BotStrategy) {
  let rounds = new Map<number, { lead: number; scoreMargin: number }>();
  const observer = strategy.observe;
  if (!observer)
    throw Error('Pokémon credit requires the normal seat observer');
  return {
    strategy: {
      ...strategy,
      observe(input) {
        const view = input.view as PokemonView | ExpansionView;
        if (
          view.roundResult &&
          (view.phase === 'round-result' || view.phase === 'match-result')
        ) {
          const seat = input.seatId;
          const others = view.seatOrder.filter((id) => id !== seat);
          const wins = (id: string) => Math.min(3, view.winsBySeat[id]!);
          const score = (id: string) => view.roundResult!.scores[id]!.total;
          const lead = wins(seat) - Math.max(...others.map(wins));
          const scoreMargin = Math.min(...others.map(score)) - score(seat);
          if (!Number.isFinite(lead) || !Number.isFinite(scoreMargin))
            throw Error('Missing public Pokémon settlement');
          rounds.set(view.roundNumber, { lead, scoreMargin });
        }
        return observer(input);
      },
    } satisfies BotStrategy,
    take() {
      const settled = rounds;
      rounds = new Map();
      return settled;
    },
  };
}
