// A twelve-column ring fits a pair, trio or quartet on either long edge.
// Walk clockwise. The empty centre stays available for the crest and tally.
export function councilCell(count: number, index: number) {
  if (
    !Number.isInteger(count) ||
    !Number.isInteger(index) ||
    count < 7 ||
    count > 10 ||
    index < 0 ||
    index >= count
  )
    return;
  const north = Math.ceil((count - 2) / 2),
    south = count - 2 - north;
  if (index === north) return { row: 2, column: 10, span: 3 };
  if (index === count - 1) return { row: 2, column: 1, span: 3 };
  const top = index < north;
  const size = top ? north : south;
  const span = 12 / size;
  const offset = top ? index : count - 2 - index;
  return { row: top ? 1 : 3, column: 1 + offset * span, span };
}
