import type { topology } from '../shared/topology';

/** Find the next legal card on the same physical row or column. */
export function nextSelectableSlot(
  index: number,
  key: string,
  grid: ReturnType<typeof topology>,
  legal: readonly number[],
) {
  const forward = key === 'ArrowRight' || key === 'ArrowDown';
  if (!forward && key !== 'ArrowLeft' && key !== 'ArrowUp') return null;
  const axis =
    key === 'ArrowRight' || key === 'ArrowLeft'
      ? grid.rows[grid.row(index)]!
      : grid.columns[grid.column(index)]!;
  const step = forward ? 1 : -1;
  for (
    let position = axis.indexOf(index) + step;
    position >= 0 && position < axis.length;
    position += step
  ) {
    const slot = axis[position]!;
    if (legal.includes(slot)) return slot;
  }
  return null;
}
