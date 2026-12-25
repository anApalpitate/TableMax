import { it, expect } from 'vitest';
import { councilCell } from './council-layout';
it('fills both long edges clockwise without crossing the public tally', () => {
  for (const n of [7, 8, 9, 10]) {
    const cells = Array.from({ length: n }, (_, i) => councilCell(n, i)!);
    const taken = new Set<string>();
    for (const c of cells)
      for (let x = c.column; x < c.column + c.span; x++) {
        expect(x).toBeLessThanOrEqual(12);
        expect(taken.has(c.row + '-' + x)).toBe(false);
        taken.add(c.row + '-' + x);
      }
    expect(taken.size).toBe(30);
    expect(cells.filter((c) => c.row === 2).map((c) => c.column)).toEqual([
      10, 1,
    ]);
    for (let x = 4; x <= 9; x++) expect(taken.has('2-' + x)).toBe(false);
    const lower = cells.filter((c) => c.row === 3).map((c) => c.column);
    expect(lower).toEqual([...lower].sort((a, b) => b - a));
  }
  for (const n of [5, 6, 11]) expect(councilCell(n, 0)).toBeUndefined();
});
