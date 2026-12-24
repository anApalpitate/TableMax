// A position belongs to an oriented world interval. Its CSS projection can
// grow or reverse direction without changing the ordered game objects.
export function axis(start: number, end: number, units: number) {
  const span = end - start;
  if (
    !Number.isFinite(span) ||
    !Number.isFinite(units) ||
    span === 0 ||
    units <= 0
  )
    return;
  const project = (value: number) =>
    value === units ? end : start + (value / units) * span;
  const read = (pixel: number) =>
    pixel === start ? 0 : ((pixel - start) / span) * units;
  return { project, read };
}

const trackEnd = 13;

// Larger tables get a bounded amount of extra room. This is measured once in
// usable CSS pixels, never by device pixel ratio or a second display zoom.
export function tableFrame(
  width: number,
  height: number,
  baseWidth: number,
  baseHeight: number,
  max: number,
) {
  const scale = Math.max(
    1,
    Math.min(max, width / baseWidth, height / baseHeight),
  );
  return {
    width: Math.round(baseWidth * scale),
    height: Math.round(baseHeight * scale),
    scale,
  };
}
type Track = Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>;
export function voyageAxis(rect: Track, vertical: boolean) {
  return vertical
    ? axis(rect.bottom, rect.top, trackEnd)
    : axis(rect.left, rect.right, trackEnd);
}
const percent = axis(0, 100, trackEnd)!;
export function railPercent(position: number) {
  return percent.project(Math.min(trackEnd, Math.max(0, position))) + '%';
}
export function readRail(rect: Track, vertical: boolean, x: number, y: number) {
  if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom)
    return;
  const value = voyageAxis(rect, vertical)?.read(vertical ? y : x);
  if (value === undefined || !Number.isFinite(value)) return;
  return Math.round(value);
}

// The berth projection holds the logical marker steady. The tip of the
// painted boat may be inset to leave room for the jetty at the end.
export function voyageOffset(
  rect: Track,
  vertical: boolean,
  from: number,
  to: number,
  artCenter: number,
  anchorCenter: number,
) {
  const camera = voyageAxis(rect, vertical);
  if (!camera) return;
  return camera.project(from) - camera.project(to) + anchorCenter - artCenter;
}
