import { describe, it, expect } from 'vitest';
import { coverTone } from './cover-tone';
describe('cover light', () => {
  const pick = (...samples: number[][]) =>
    coverTone(Uint8ClampedArray.from(samples.flat()));
  it('falls back for blocked, monochrome or transparent art', () => {
    expect(pick()).toBeUndefined();
    expect(
      pick([22, 23, 25, 255], [253, 243, 235, 255], [255, 0, 0, 0]),
    ).toBeUndefined();
  });
  it('follows the real swatch and combines reds either side of 0°', () => {
    expect(pick([10, 230, 10, 255])).toBe('hsl(120 53% 49%)');
    expect(pick([12, 12, 210, 255])).toBe('hsl(240 53% 49%)');
    expect(pick([220, 0, 7, 255], [215, 7, 0, 255], [1, 2, 255, 255])).toBe(
      'hsl(0 53% 49%)',
    );
  });
  it('remains deterministic when the grid is filtered and repainted', () => {
    const warm = [220, 125, 22, 255],
      cold = [22, 55, 95, 220];
    const mixed = pick(warm, cold);
    expect(mixed).toBe(pick(cold, warm));
    expect(mixed).not.toBe(pick(cold));
  });
});
