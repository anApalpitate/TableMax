import type { Action } from '../types';

/** Keep every selected seat removable. Add a seat only if at least one
 * authorized team still contains the entire proposed draft. */
export function teamChoices(
  actions: readonly Action[],
  selected: readonly string[],
) {
  const choices = new Set(selected);
  for (const action of actions)
    if (
      action.type === 'propose-team' &&
      selected.every((id) => action.team.includes(id))
    )
      for (const id of action.team) choices.add(id);
  return [...choices];
}
