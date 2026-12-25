// A saved meld is indivisible. Try shelves in reading order before giving
// the player a scrollable strip. All dimensions are local CSS pixels.
type Shelf = { first: number; end: number; width: number };
function shelves(widths: number[], available: number, gap: number) {
  // First minimize the number of shelves, then balance their spare width.
  const n = widths.length;
  const best: { rows: number; cost: number; shelf: Shelf }[] = [];
  for (let first = n - 1; first >= 0; first--) {
    let width = 0;
    for (let end = first + 1; end <= n; end++) {
      width += widths[end - 1]! + (end === first + 1 ? 0 : gap);
      if (width > available) break;
      const tail = best[end];
      if (end !== n && !tail) continue;
      const rows = 1 + (tail?.rows ?? 0);
      const cost = (available - width) ** 2 + (tail?.cost ?? 0);
      const old = best[first];
      if (!old || rows < old.rows || (rows === old.rows && cost < old.cost))
        best[first] = { rows, cost, shelf: { first, end, width } };
    }
  }
  if (!best[0]) return;
  const result: Shelf[] = [];
  for (let i = 0; i < n;) {
    const row = best[i]!.shelf;
    result.push(row);
    i = row.end;
  }
  return result;
}

export function workshopLayout(
  width: number,
  height: number,
  sizes: readonly number[],
) {
  if (
    !sizes.length ||
    !Number.isFinite(width + height) ||
    width < 1 ||
    height < 1 ||
    sizes.some((n) => !Number.isInteger(n) || n < 3 || n > 13)
  )
    return;
  const limit = Math.floor(Math.min(width * 0.094, height * 0.39, 210));
  const fit = (tile: number, side: boolean, compact = false) => {
    const block = Math.round(tile * 1.41);
    const padding = compact ? 4 : Math.max(5, Math.round(tile * 0.13));
    const gutter = Math.max(3, Math.round(tile * 0.067));
    const gap = compact ? 6 : Math.max(8, Math.round(tile * 0.27));
    const header = compact
      ? 32
      : side
        ? 58
        : Math.max(34, Math.round(tile * 0.48));
    const groupHeight =
      padding * 2 + block + (side ? 0 : header) + (compact ? 0 : 5);
    const widths = sizes.map(
      (n) => n * tile + (n - 1) * gutter + padding * 2 + (side ? header : 0),
    );
    const rows = shelves(widths, width, gap);
    if (!rows || rows.length * (groupHeight + gap) - gap > height) return;
    const margin =
      (height - rows.length * groupHeight - (rows.length - 1) * gap) / 2;
    const groups: { x: number; y: number; width: number; height: number }[] =
      [];
    for (const [line, row] of rows.entries()) {
      let x = Math.floor((width - row.width) / 2);
      for (let i = row.first; i < row.end; i++) {
        groups.push({
          x,
          y: Math.floor(margin + line * (groupHeight + gap)),
          width: widths[i]!,
          height: groupHeight,
        });
        x += widths[i]! + gap;
      }
    }
    return { tile, block, padding, gutter, side, compact, header, groups };
  };
  function solve(side: boolean) {
    let lo = 40,
      hi = limit,
      solution;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2),
        candidate = fit(mid, side);
      if (candidate) {
        solution = candidate;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return solution;
  }
  const top = solve(false),
    side = solve(true);
  if (!top && !side) return fit(38, true, true);
  return !top || (side && side.tile > top.tile * 1.08) ? side : top;
}
