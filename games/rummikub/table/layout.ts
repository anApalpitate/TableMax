import { useLayoutEffect, useState, type RefObject } from 'react';

export function useSize(ref: RefObject<HTMLElement | null>) {
  const [box, set] = useState({ width: 844, height: 390 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      const width = el.clientWidth,
        height = el.clientHeight;
      if (width > 0 && height > 0)
        set((old) =>
          old.width === width && old.height === height
            ? old
            : { width, height },
        );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return box;
}

export function rackSize(w: number, h: number, count: number) {
  const wing = Math.max(51, Math.floor(Math.min(w * 0.067, h * 0.17)));
  const width = w - 2 * wing - 26;
  const rows = Math.max(14, count) * 44 <= width ? 1 : 2;
  const size = Math.max(
    44,
    Math.floor(
      Math.min(
        width / Math.ceil(Math.max(14, count) / rows),
        h * (rows === 1 ? 0.156 : 0.131),
      ),
    ),
  );
  const columns = Math.max(1, Math.floor(width / size));
  const lines = Math.max(1, Math.min(rows, Math.ceil(count / columns)));
  return { wing, size, columns, lines, scroll: count > columns * lines };
}

// The public table uses the projected lengths only. Spread out sparse
// positions, then pack whole runs before reducing the tile size.
export function tableSize(
  width: number,
  height: number,
  sets: { count: number; enabled: boolean }[],
  player: boolean,
) {
  const minimum = player ? 44 : 28;
  const freeWidth = width - 30;
  const max = Math.floor(
    Math.min(
      width * 0.103,
      height * 0.51,
      player ? Math.max(52, width * 0.083) : width * 0.104,
    ),
  );
  for (let size = max; size >= minimum; size--) {
    let rows = 1,
      row = 0;
    for (const set of sets) {
      const length = size * set.count + (set.enabled ? 46 : 0) + 12;
      if (length > freeWidth) {
        rows = Infinity;
        break;
      }
      if (row > 0 && row + length + 14 > freeWidth) {
        rows++;
        row = 0;
      }
      row += length + (row ? 14 : 0);
    }
    if (rows * (Math.ceil(size * 1.28) + 21) + 10 <= height) return size;
  }
  return minimum;
}

/** Find the narrowest set of rows that fits without changing their count.
 * This keeps the last row from being stranded below an otherwise full table. */
export function balancedWidth(
  width: number,
  groups: { count: number; enabled: boolean }[],
  size: number,
) {
  const lengths = groups.map(
    (group) => group.count * size + (group.enabled ? 46 : 0) + 12,
  );
  const rows = (limit: number) => {
    let count = 1,
      row = 0;
    for (const length of lengths) {
      if (row && row + 14 + length > limit) {
        count++;
        row = 0;
      }
      row += length + (row ? 14 : 0);
    }
    return count;
  };
  let left = Math.max(0, ...lengths),
    right = Math.max(1, width - 16);
  const n = rows(right);
  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (rows(mid) > n) left = mid + 1;
    else right = mid;
  }
  return right + 1;
}
