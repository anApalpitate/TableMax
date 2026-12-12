import { expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { COLORS, getTile } from '../data/catalog';
import { createCoverCheck } from './cover-feasibility';
import { searchSets } from './solver';

function counts(ids: readonly string[]) {
  const out = Array<number>(53).fill(0);
  for (const id of ids) {
    const tile = getTile(id);
    const index = tile.joker
      ? 52
      : 13 * COLORS.indexOf(tile.color!) + tile.value! - 1;
    out[index]!++;
  }
  return out;
}

it('agrees with exhaustive small covers across duplicate faces, optional tiles and jokers', () => {
  const random = new RandomSource(831911);
  const check = createCoverCheck();
  let positives = 0,
    negatives = 0;
  for (let trial = 0; trial < 200; trial++) {
    const first = trial % 2 ? 1 : 9;
    const deck = COLORS.flatMap((c) =>
      Array.from({ length: 5 }, (_, i) =>
        ['a', 'b'].map(
          (copy) => `${c}-${String(first + i).padStart(2, '0')}-${copy}`,
        ),
      ).flat(),
    );
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random.next() * (i + 1));
      [deck[i], deck[j]] = [deck[j]!, deck[i]!];
    }
    const available = [
      ...deck.slice(0, 3 + Math.floor(random.next() * 8)),
      ...['joker-a', 'joker-b'].slice(0, trial % 3),
    ];
    const required = available.filter(() => random.next() < 0.45);
    const extra = trial % 4 !== 0;
    const exact = searchSets(required, available, {
      minOptional: Number(extra),
    });
    expect(exact.complete).toBe(true);
    expect(check(counts(required), counts(available), extra)).toBe(
      !!exact.melds,
    );
    if (exact.melds) positives++;
    else negatives++;
  }
  expect(positives).toBeGreaterThan(20);
  expect(negatives).toBeGreaterThan(20);
});
