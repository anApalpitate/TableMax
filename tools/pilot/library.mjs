import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { workspaceRoot } from '../shared/workspace-root.mjs';

export const library = JSON.parse(
  readFileSync(
    new URL('../../apps/web/pilot/catalog.json', import.meta.url),
    'utf8',
  ),
);
export const titles = Object.keys(library);
export const originalStudies = ['manila', 'ra'];
export const additions = titles.filter((id) => !originalStudies.includes(id));
export const allowed = Object.fromEntries(
  titles.map((id) => [id, library[id].modes.map((m) => m.code)]),
);
export function tableSource(id) {
  if (!Object.hasOwn(library, id)) throw Error('Unknown table');
  return resolve(
    workspaceRoot,
    originalStudies.includes(id)
      ? 'apps/web/pilot/' + id
      : 'games/' + id + '/table',
  );
}
export function studyPath(id, game) {
  if (!id || !/^[a-z0-9-]+$/.test(id))
    throw Error('Set TABLEMAX_TASK_ID to an open study');
  if (game && !Object.hasOwn(library, game)) throw Error('Unknown table');
  const dir = !game
    ? 'scratch'
    : game === 'ra'
      ? 'sun-study'
      : game === 'manila'
        ? 'harbor-study'
        : game + '-study';
  return resolve(workspaceRoot, 'tmp', id, dir);
}
