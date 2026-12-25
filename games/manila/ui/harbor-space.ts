import { sceneAxis as axis } from '@tablemax/web-host';

const trackEnd = 13;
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
