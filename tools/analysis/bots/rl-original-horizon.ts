import type { BotStrategy } from '../../../packages/game-sdk/src/index';
import { decideOriginal } from '../../../games/pokemon-encounters/bot';
import type { OriginalRootScore } from '../../../games/pokemon-encounters/bot/evaluation';
import type { PokemonView } from '../../../games/pokemon-encounters/rules/project';

export async function originalScoredChoice(
  input: Parameters<BotStrategy['decide']>[0],
) {
  let roots: OriginalRootScore[] = [];
  const view = input.view as PokemonView;
  const eligible = view.phase === 'draw' || view.phase === 'place';
  const reference = await decideOriginal(
    input,
    eligible
      ? (ranked) => {
          const best = ranked[0]!.value;
          roots = ranked.filter((r) => r.value - best <= 2);
        }
      : undefined,
  );
  if (roots.length && roots[0]!.action !== reference.action)
    throw Error('Original Pokémon search reference mismatch');
  return { reference, roots };
}

export function horizonFeatures(
  roots: readonly OriginalRootScore[],
  index: number,
) {
  const root = roots[index]!,
    best = roots[0]!;
  return [
    (root.value - best.value) / 2,
    Math.tanh((root.initial - best.initial) / 8),
    Math.tanh((root.value - root.initial) / 8),
    Number(root.refined),
    root.nodes / 8192,
  ];
}
