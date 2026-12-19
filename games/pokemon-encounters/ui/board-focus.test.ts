import { expect, it } from 'vitest';
import { topology } from '../shared/topology';
import { nextSelectableSlot } from './board-focus';

it('keeps horizontal travel on one row of the original six-card board', () => {
  const grid = topology({ columns: 3, rows: 2 });
  expect(nextSelectableSlot(0, 'ArrowRight', grid, [0, 2, 3])).toBe(2);
  expect(nextSelectableSlot(2, 'ArrowRight', grid, grid.slots)).toBeNull();
  expect(nextSelectableSlot(3, 'ArrowLeft', grid, grid.slots)).toBeNull();
  expect(nextSelectableSlot(2, 'ArrowDown', grid, grid.slots)).toBe(5);
});

it('skips ineligible expansion targets without turning movement into a selection', () => {
  const grid = topology({ columns: 3, rows: 3 });
  const legal = [1, 7, 8];
  expect(nextSelectableSlot(1, 'ArrowDown', grid, legal)).toBe(7);
  expect(nextSelectableSlot(7, 'ArrowUp', grid, legal)).toBe(1);
  expect(nextSelectableSlot(7, 'ArrowLeft', grid, legal)).toBeNull();
  expect(nextSelectableSlot(7, 'ArrowRight', grid, legal)).toBe(8);
  expect(nextSelectableSlot(7, 'Enter', grid, legal)).toBeNull();
  expect(legal).toEqual([1, 7, 8]);
});
