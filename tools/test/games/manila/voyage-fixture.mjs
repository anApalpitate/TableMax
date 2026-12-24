import { rules, bot } from '../../../../games/manila/index.ts';
import { RandomSource } from '../../../../packages/platform-core/src/random.ts';

// A reproducible legal dice stream in the isolated service, including retries.
// Only the rule engine rolls and docks. No client is sent the random source.
export const seed = 23882;
export const voyageGame = (diceSeed) => ({
  bot,
  rules: {
    ...rules,
    apply(state, raw, seat, context) {
      const random = new RandomSource(diceSeed);
      for (let i = 0; i < 3 * state.movement; i++) random.next();
      return rules.apply(state, raw, seat, { ...context, random });
    },
  },
});
export const names = ['远帆', '江阳', '哨兵', '阿兰', '小船长'];
export const sequence = [
  'cargo-silk-0',
  'cargo-jade-0',
  'cargo-ginseng-0',
  'port-0',
  'pirate-0',
  'cargo-silk-1',
  'cargo-jade-1',
  'shipyard-0',
  'port-1',
];
