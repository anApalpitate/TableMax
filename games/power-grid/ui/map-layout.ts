import { chooseSceneBox } from '@tablemax/web-host';
import {
  BOARD_HEIGHT,
  GERMANY_CITIES,
  GERMANY_EDGES,
  GERMANY_REGIONS,
} from '../data/germany';
import { MAP_FRAME, mapProjection } from './map-camera';

export const MAP_CITIES = GERMANY_CITIES.map((city) => ({
  ...city,
  x: BOARD_HEIGHT - city.y,
  y: city.x,
}));
export const POSITIONS = Object.fromEntries(
  MAP_CITIES.map((city) => [city.id, city]),
);
type Box = { x: number; y: number; width: number; height: number };
type Label = Box & { anchorX: number; anchorY: number };
type Point = { x: number; y: number };

// Fit the supplied receipt at the same aspect and orientation as the main
// board. Preserve both terminals and all intermediate edges when inspecting
// one segment. The route must have been checked against the public rates.
export function quoteFrame(route: readonly string[]) {
  const points = route.map((id) => POSITIONS[id]);
  if (points.length < 2 || points.some((p) => !p))
    return { x: 0, y: 0, width: 1200, height: 900 };
  const xs = points.map((p) => p!.x),
    ys = points.map((p) => p!.y);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  const width = Math.min(
    1200,
    Math.max(360, right - left + 156, ((bottom - top + 156) * 4) / 3),
  );
  const height = (width * 3) / 4;
  return {
    x: Math.max(0, Math.min(1200 - width, (left + right - width) / 2)),
    y: Math.max(0, Math.min(900 - height, (top + bottom - height) / 2)),
    width,
    height,
  };
}

export function onPreview(path: readonly string[], from: string, to: string) {
  const index = path.indexOf(from);
  return index >= 0 && (path[index - 1] === to || path[index + 1] === to);
}
function intersects(a: Box, b: Box, gap = 0) {
  return (
    a.x < b.x + b.width + gap &&
    b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap &&
    b.y < a.y + a.height + gap
  );
}
function centered(x: number, y: number, width: number, height: number): Box {
  return { x: x - width / 2, y: y - height / 2, width, height };
}
export function layoutHouses(
  networks: readonly { cities: readonly string[] }[],
  regions: readonly string[],
  scale: number,
) {
  const houseScale = Math.max(1, Math.min(1.85, 0.8 / scale));
  const nodes = MAP_CITIES.filter((city) => regions.includes(city.region));
  const frames = nodes.map((city) => centered(city.x, city.y, 62, 34));
  const bounds: Box[] = [];
  const layouts = new Map<string, Point[]>();
  for (const [i, city] of nodes.entries()) {
    const count = networks.filter((n) => n.cities.includes(city.id)).length;
    if (!count) continue;
    // Occupants form one physical group. Never spread markers onto a neighbour.
    const span = (count - 1) * 24;
    const measure = (vertical: boolean) =>
      centered(
        city.x,
        city.y - 2 * houseScale,
        (24 + (vertical ? 0 : span)) * houseScale,
        (27 + (vertical ? span : 0)) * houseScale,
      );
    const row = measure(false),
      column = measure(true);
    const penalty = (box: Box) =>
      frames.filter((f, j) => i !== j && intersects(f, box)).length +
      bounds.filter((b) => intersects(b, box)).length * 2;
    const vertical = count > 1 && penalty(row) > penalty(column);
    bounds.push(vertical ? column : row);
    layouts.set(
      city.id,
      Array.from({ length: count }, (_, index) => {
        const offset = (index * 24 - span / 2) * houseScale;
        return {
          x: vertical ? 0 : offset,
          y: (vertical ? offset : 0) - 3 * houseScale,
        };
      }),
    );
  }
  return { houseScale, layouts, bounds };
}

type LayoutOptions = {
  selected: string | null;
  regions: readonly string[];
  available: readonly string[];
  preview: readonly string[];
  displayScale: number;
  clear: boolean;
  building: boolean;
  houseBounds: readonly Box[];
  visible: Box;
  routeFontSize: number;
  cityFontSize?: number;
  obstacles?: readonly Box[];
  regionMode?: boolean;
};

// Place type at a fixed optical size. Coordinates and reservations stay in
// world units, including the sheet controls projected back into the map.
export function mapLabels({
  selected,
  regions,
  available,
  preview,
  displayScale,
  clear,
  building,
  houseBounds,
  visible,
  routeFontSize,
  cityFontSize = 16,
  obstacles = [],
  regionMode = false,
}: LayoutOptions) {
  const cities = new Map<string, Label>(),
    routes = new Map<number, Label>();
  const font = cityFontSize / displayScale,
    gap = 2.5 / displayScale;
  const nodes = MAP_CITIES.filter((c) => regions.includes(c.region));
  const reserved: Box[] = [
    ...nodes.map((c) => centered(c.x, c.y, 64, 35)),
    ...houseBounds,
    ...obstacles,
  ];
  if (selected && POSITIONS[selected]) {
    const p = POSITIONS[selected]!;
    reserved.push(centered(p.x, p.y - 22, 16, 12));
  }
  const inside = ({ x, y, width = 0, height = 0 }: Point & Partial<Box>) =>
    x >= visible.x + gap &&
    y >= visible.y + gap &&
    x + width <= visible.x + visible.width - gap &&
    y + height <= visible.y + visible.height - gap;
  function put(
    anchorX: number,
    anchorY: number,
    width: number,
    height: number,
    points: Point[],
    force = false,
  ): Label | null {
    const box = chooseSceneBox(
      visible,
      points.map((point) => centered(point.x, point.y, width, height)),
      reserved,
      gap,
    );
    if (box) {
      reserved.push(box);
      return { ...box, anchorX, anchorY };
    }
    // A selected city can touch a corner at minimum zoom. Its one clamped
    // nameplate takes precedence over optional annotations, never a price.
    if (!force) return null;
    const x = Math.max(
      visible.x + gap,
      Math.min(anchorX - width / 2, visible.x + visible.width - width - gap),
    );
    for (const direction of [1, -1]) {
      for (let row = 0; row < 5; row++) {
        const y = Math.max(
          visible.y + gap,
          Math.min(
            anchorY +
              direction * (20 + gap + row * (height + gap)) -
              (direction < 0 ? height : 0),
            visible.y + visible.height - height - gap,
          ),
        );
        const candidate = { x, y, width, height };
        if (chooseSceneBox(visible, [candidate], reserved, gap)) {
          reserved.push(candidate);
          return { ...candidate, anchorX, anchorY };
        }
      }
    }
    return null;
  }
  function name(id: string) {
    const city = POSITIONS[id];
    if (
      !city ||
      cities.has(id) ||
      !regions.includes(city.region) ||
      !inside(city)
    )
      return;
    const x = city.x,
      y = city.y;
    const width = (city.name.length * 1.02 + 0.7) * font,
      height = font * 1.42;
    const dy = 18 + gap + height / 2,
      dx = 32 + gap + width / 2;
    const important =
      id === selected || available.includes(id) || preview.includes(id);
    const list = [
      { x, y: y + dy },
      { x, y: y - dy },
      { x: x + dx, y },
      { x: x - dx, y },
    ];
    if (important)
      for (const shift of [0.35, -0.35, 0.7, -0.7]) {
        list.push(
          { x: x + width * shift, y: y + dy },
          { x: x + width * shift, y: y - dy },
        );
      }
    if (id === preview[0] && id !== selected) {
      for (const sign of [-1, 1])
        for (const extra of [0.56, 1.15])
          list.push({ x, y: y + sign * (dy + extra * font) });
    }
    const label = put(x, y, width, height, list, id === selected);
    if (label) cities.set(id, label);
  }
  const edges = GERMANY_EDGES.flatMap((edge, index) => {
    const a = POSITIONS[edge.from]!,
      b = POSITIONS[edge.to]!;
    if (!regions.includes(a.region) || !regions.includes(b.region)) return [];
    const x = (a.x + b.x) / 2,
      y = (a.y + b.y) / 2;
    if (!inside({ x, y })) return [];
    const paid = onPreview(preview, a.id, b.id);
    const near = selected === a.id || selected === b.id;
    const target = available.includes(a.id) || available.includes(b.id);
    const priority = paid ? 0 : near ? 1 : target ? 2 : 3;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    return [{ index, x, y, priority, dx, dy, length, cost: edge.cost }];
  });
  function prices(level: number) {
    for (const { priority, x, y, index, dx, dy, length, cost } of edges) {
      if (priority !== level) continue;
      if (
        priority === 3 &&
        ((!building && displayScale < 1.08) ||
          length * displayScale < (clear ? 62 : 84))
      )
        continue;
      const width = (cost < 10 ? 1.38 : 1.72) * routeFontSize;
      const height = (priority === 0 ? 1.24 : 1.34) * routeFontSize;
      // Stay close to the line. A missing printed price is preferable to
      // pinning it over a different road. Details list all incident costs.
      const points: Point[] = [];
      const offset =
        level <= 1
          ? [0, 0.55, -0.55, 1.05, -1.05, 1.42, -1.42]
          : [0, 0.6, -0.6];
      for (const distance of offset) {
        const shift = (routeFontSize * distance) / length;
        for (const part of level < 2
          ? [0, 0.05, -0.05, 0.12, -0.12]
          : [0, 0.12, -0.12]) {
          points.push({
            x: x + dx * part - dy * shift,
            y: y + dy * part + dx * shift,
          });
        }
      }
      const label = put(x, y, width, height, points);
      if (label) routes.set(index, label);
    }
  }
  prices(0);
  if (selected) name(selected);
  const regionLabels = new Map<string, Label>();
  if (regionMode)
    for (const region of GERMANY_REGIONS) {
      const group = MAP_CITIES.filter((city) => city.region === region.id);
      const x = group.reduce((n, c) => n + c.x, 0) / group.length;
      const y = group.reduce((n, c) => n + c.y, 0) / group.length;
      const points = [{ x, y }];
      for (const r of [1, 2, 3, 4])
        for (let i = 0; i < 8; i++) {
          const angle = (i * Math.PI) / 4;
          points.push({
            x: x + r * font * Math.cos(angle),
            y: y + r * font * Math.sin(angle),
          });
        }
      const label = put(
        x,
        y,
        (region.name.length + 1) * font,
        1.8 * font,
        points,
      );
      if (label) regionLabels.set(region.id, label);
    }
  if (preview[0]) name(preview[0]);
  prices(1);
  for (const city of available) name(city);
  prices(2);
  if (building || clear || displayScale >= 0.9) {
    for (const city of nodes) name(city.id);
  }
  prices(3);
  return { cities, routes, regions: regionLabels };
}

export function visibleRect(
  surface: { width: number; height: number },
  center: Point,
  scale: number,
  safe: { top: number; left: number; bottom: number; right: number },
) {
  const camera = mapProjection(surface, center, scale);
  if (!camera) return { x: center.x, y: center.y, width: 0, height: 0 };
  const a = camera.read({ x: safe.left, y: safe.top });
  const b = camera.read({ x: safe.right, y: safe.bottom });
  const x = Math.max(MAP_FRAME.x, a.x);
  const y = Math.max(MAP_FRAME.y, a.y);
  return {
    x,
    y,
    width: Math.max(0, Math.min(MAP_FRAME.x + MAP_FRAME.width, b.x) - x),
    height: Math.max(0, Math.min(MAP_FRAME.y + MAP_FRAME.height, b.y) - y),
  };
}
