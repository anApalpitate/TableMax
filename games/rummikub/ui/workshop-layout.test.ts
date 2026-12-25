import { expect, it } from 'vitest';
import { workshopLayout } from './workshop-layout';

it('centres the first group on the felt and expands it for a distant display', () => {
  const initial = workshopLayout(1180, 345, [3])!;
  expect(initial.tile).toBeGreaterThan(95);
  const g = initial.groups[0]!;
  expect(Math.abs(2 * g.x + g.width - 1180)).toBeLessThanOrEqual(1);
  expect(workshopLayout(3150, 1080, [3])!.tile).toBeGreaterThan(initial.tile);
});
it('never splits or reorders whole groups while fitting dense tables', () => {
  for (const sizes of [
    [13, 3, 3, 4, 3, 4, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4],
    Array(18).fill(3),
    [13, 13, 13, 13, 13],
    Array(35).fill(3),
  ]) {
    for (const width of [1190, 1670, 2600]) {
      const result = workshopLayout(width, Math.floor(width * 0.285), sizes)!;
      expect(result.groups).toHaveLength(sizes.length);
      result.groups.forEach((box, i) => {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y + box.height).toBeLessThanOrEqual(
          Math.floor(width * 0.285),
        );
        expect(box.width).toBeGreaterThanOrEqual(result.tile * sizes[i]);
        const prev = result.groups[i - 1];
        if (prev)
          expect(
            box.y >= prev.y + prev.height ||
              (box.y === prev.y && box.x >= prev.x + prev.width),
          ).toBe(true);
      });
    }
  }
});
it('falls back to normal readable flow for incomplete or unavailable tables', () => {
  for (const n of [0, NaN, Infinity, 110])
    expect(workshopLayout(n, 300, [13])).toBeUndefined();
  for (const groups of [[], [14], [2]])
    expect(workshopLayout(1200, 600, groups)).toBeUndefined();
});
