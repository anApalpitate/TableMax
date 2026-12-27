import * as encounters from '../../../games/pokemon-encounters/index.ts';
import * as workshop from '../../../games/rummikub/index.ts';
import * as power from '../../../games/power-grid/index.ts';
import * as modern from '../../../games/modern-art/index.ts';
import * as avalon from '../../../games/avalon/index.ts';
import * as uno from '../../../games/uno/index.ts';
import { library } from '../library.mjs';

const tables = {
  'pokemon-encounters': { ...encounters, variantId: 'original' },
  rummikub: workshop,
  'power-grid': power,
  'modern-art': modern,
  avalon: { rules: avalon.rules, bot: avalon.bot, variantId: 'configured' },
  uno,
};
/** New tables play to the existing match boundary. No opening script, rule
 * modification, shared deck seed or forced opponent is used in a normal game. */
export function fullTable(game, mode) {
  if (mode !== 'play' || !Object.hasOwn(tables, game)) throw Error('未知玩法');
  const { rules, bot, variantId } = tables[game];
  const { min, max } = rules.manifest.players;
  const [floor, ceiling] = library[game].players;
  if (rules.manifest.id !== game || floor !== min || ceiling !== max)
    throw Error('试验桌人数或规则标识不符');
  return { rules, bot, ...(variantId ? { variantId } : {}) };
}
