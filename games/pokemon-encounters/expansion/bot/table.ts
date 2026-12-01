export type TableFields = {
  boards: Record<string, string[]>;
  up: Record<string, boolean[]>;
};

/** Synthetic identities only, derived from authorized faces and memory. */
export type AbilityKnowledge = {
  usedAbilityIds?: readonly string[];
  cardDefinitions?: ResolvedCardDefinitions;
  weather?: Weather | null;
  rulesProfile?: RulesProfile;
};
/** Final-score estimates resolve only synthetic authorized hypotheses, never server state. */
export function modelCardDefinitions(
  board: readonly string[],
  profile: RulesProfile,
  definitions?: ResolvedCardDefinitions,
  weather: Weather | null = null,
): ResolvedCardDefinitions {
  const result: Record<string, Card> = Object.create(null);
  for (const id of board) {
    const printed = definitions?.[id] ?? card(id, profile);
    const adjusted = { ...printed };
    if (weather && adjusted.value !== null)
      adjusted.value += weatherDelta(printed, weather);
    result[id] = adjusted;
  }
  return result;
}
export const abilityAvailable = (model: AbilityKnowledge, id: string) =>
  !model.usedAbilityIds?.includes(id);

/** Copies hypothetical fields without changing identities, orientations or inputs. */
export function copyTableFields(fields: TableFields): TableFields {
  const boards = { ...fields.boards },
    up = { ...fields.up };
  for (const id of Object.keys(boards)) boards[id] = boards[id]!.slice();
  for (const id of Object.keys(up)) up[id] = up[id]!.slice();
  return { boards, up };
}
import { card, type Card } from '../cards';
import type { RulesProfile } from '../config/types';
import { weatherDelta, type Weather } from '../events';
import type { ResolvedCardDefinitions } from '../scoring';
