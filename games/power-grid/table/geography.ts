import { CITIES, EDGES, getCity } from '../data/germany';
import type { PowerGridView } from '../types';
import { seatColors } from './model';

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type Camera = Point & { scale: number };
export const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(x, max));
export const position = ({ x, y }: Point) => ({ x: 1200 - y, y: x });
export const town = (id: string) => position(getCity(id));
export const badges: Record<string, Point> = {
  south: { x: 224, y: 470 },
  southwest: { x: 462, y: 214 },
  northwest: { x: 735, y: 222 },
  north: { x: 1016, y: 365 },
  northeast: { x: 948, y: 660 },
  east: { x: 565, y: 586 },
};
export const regionColors: Record<string, string> = {
  north: '#057b75',
  northeast: '#ce4f11',
  northwest: '#b33e68',
  southwest: '#146c9e',
  south: '#7040a0',
  east: '#996414',
};
export function network(grid: PowerGridView) {
  const cities = CITIES.map((c) => ({
    ...c,
    ...position(c),
    active: !grid.regions.length || grid.regions.includes(c.region),
    owners: grid.seatOrder.flatMap((id, i) =>
      grid.players[id]!.cities.includes(c.id)
        ? [{ id, no: i + 1, color: seatColors[i]! }]
        : [],
    ),
  }));
  const index = Object.fromEntries(cities.map((c) => [c.id, c]));
  const edges = EDGES.map((e) => ({
    ...e,
    a: index[e.from]!,
    b: index[e.to]!,
  }));
  return { cities, index, edges };
}
export type Network = ReturnType<typeof network>;
export const toScreen = ({ x, y }: Point, cam: Camera, size: Size) => ({
  x: size.width / 2 + (x - cam.x) * cam.scale,
  y: size.height / 2 + (y - cam.y) * cam.scale,
});
export function regionPin(id: string, cam: Camera, size: Size) {
  const natural = toScreen(badges[id]!, cam, size);
  // On a short table the board fits vertically, leaving room for labels in
  // the margins. Spread the enamel pins horizontally without moving cities.
  const spacing = clamp(
    0.46 / cam.scale,
    1,
    Math.max(1, (size.width - 92) / (860 * cam.scale)),
  );
  return {
    ...natural,
    x: clamp(
      size.width / 2 + (natural.x - size.width / 2) * spacing,
      46,
      size.width - 46,
    ),
  };
}
export const toWorld = ({ x, y }: Point, cam: Camera, size: Size) => ({
  x: cam.x + (x - size.width / 2) / cam.scale,
  y: cam.y + (y - size.height / 2) / cam.scale,
});
const minScale = ({ width, height }: Size) =>
  Math.min(width / 1320, height / 980);
export function bound(cam: Camera, size: Size) {
  const scale = clamp(
    cam.scale,
    minScale(size),
    Math.max(3.8, minScale(size) * 4),
  );
  const w = Math.min(900, size.width / (2 * scale)),
    h = Math.min(675, size.height / (2 * scale));
  return {
    x: clamp(cam.x, w - 300, 1500 - w),
    y: clamp(cam.y, h - 225, 1125 - h),
    scale,
  };
}
export function zoom(cam: Camera, size: Size, point: Point, factor: number) {
  const origin = toWorld(point, cam, size);
  const { scale } = bound({ ...cam, scale: cam.scale * factor }, size);
  const after = toWorld(point, { ...cam, scale }, size);
  return bound(
    { x: cam.x + origin.x - after.x, y: cam.y + origin.y - after.y, scale },
    size,
  );
}
export function fit(points: Point[], size: Size, pad = 45, max = Infinity) {
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  const scale = Math.min(
    max,
    (size.width - pad * 2) / Math.max(1, right - left),
    (size.height - pad * 2) / Math.max(1, bottom - top),
  );
  return bound({ x: (left + right) / 2, y: (top + bottom) / 2, scale }, size);
}
export function closestCity(
  map: Network,
  point: Point,
  cam: Camera,
  size: Size,
) {
  let distance = 26;
  let target: string | null = null;
  for (const c of map.cities) {
    if (!c.active) continue;
    const pt = toScreen(c, cam, size);
    const d = Math.hypot(pt.x - point.x, pt.y - point.y);
    if (d < distance) {
      distance = d;
      target = c.id;
    }
  }
  return target;
}
