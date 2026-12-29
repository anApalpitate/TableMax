import { expect, it, vi } from 'vitest';
import { FrameBudget, reusableAtlas } from './budget';
it('reduces only sustained animation load and returns gradually to normal', () => {
  const b = new FrameBudget();
  expect(b.sample(0, true)).toBe(1);
  for (let i = 1; i <= 5; i++) expect(b.sample(i * 45, true)).toBe(1);
  expect(b.sample(270, true)).toBe(0.8);
  for (let i = 1; i < 24; i++) expect(b.sample(270 + 16 * i, true)).toBe(0.8);
  expect(b.sample(654, true)).toBe(1);
});
it('ignores idle water, background pauses and isolated spikes', () => {
  const b = new FrameBudget();
  for (let i = 0; i < 50; i++) expect(b.sample(i * 75, false)).toBe(1);
  let now = 4000;
  for (let i = 0; i < 45; i++)
    expect(b.sample((now += i % 6 === 0 ? 500 : 45), true)).toBe(1);
});
it('finishes a slow animation with a sharp stationary frame', () => {
  const budget = new FrameBudget();
  for (let i = 0; i < 6; i++) budget.sample(i * 50, true);
  expect(budget.sample(300, true)).toBe(0.8);
  expect(budget.sample(350, false)).toBe(1);
  expect(budget.sample(360, true)).toBe(1);
});
it('reuses public paint while it is alive', () => {
  const draw = vi.fn(() => ({}) as HTMLCanvasElement);
  const atlas = reusableAtlas(draw);
  expect(atlas()).toBe(atlas());
  expect(draw).toHaveBeenCalledTimes(1);
});
