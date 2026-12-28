import { REGIONS } from '../data/germany';
import {
  badges,
  clamp,
  regionColors,
  regionPin,
  toScreen,
  type Camera,
  type Network,
  type Point,
  type Size,
} from './geography';

type Brush = CanvasRenderingContext2D;
type Spot = Network['cities'][number] & Point;
export type Boundary = Point & { w: number; h: number };
const between = (a: Point, b: Point, t = 0.5) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
const font = (n = 16) =>
  'bold ' + n + 'px TMText,"Microsoft YaHei UI", "PingFang SC", sans-serif';
function plate(
  c: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x - w / 2, y - h / 2, w, h, r);
  c.fill();
}
function disk(c: Brush, r: number, y: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(0, y, r, r * 0.81, 0, 0, 7);
  c.fill();
}
function face(c: Brush, color: string, ...points: number[]) {
  c.beginPath();
  c.moveTo(points[0]!, points[1]!);
  for (let i = 2; i < points.length; i += 2)
    c.lineTo(points[i]!, points[i + 1]!);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
// Printed stock has no ownership. Only seats in the saved projection get houses.
function house(c: Brush, x: number, n: number, color: string) {
  c.save();
  c.translate(x, -2);
  face(c, '#42251190', -14, 12, 1, 17, 21, 10, 13, 2);
  face(c, '#533025', -13, 11, -13, -9, -2, -19, 6, -19, 16, -8, 16, 8, 8, 12);
  face(c, color, -12, 10, -12, -8, -2, -17, 8, -8, 8, 10);
  face(c, color, 8, -8, 15, -10, 15, 7, 8, 10);
  face(c, '#032c4277', 8, -8, 15, -10, 15, 7, 8, 10);
  face(
    c,
    '#ffe39c',
    -15,
    -8,
    -2,
    -21,
    6,
    -22,
    19,
    -10,
    9,
    -6,
    -2,
    -17,
    -14,
    -5,
  );
  face(c, color, -2, -21, 6, -22, 19, -10, 10, -9);
  face(c, '#fff6bc44', -2, -21, 6, -22, 19, -10, 10, -9);
  c.restore();
  c.font = font();
  c.fillStyle = '#fff';
  c.fillText(String(n), x - 2, -1);
}
function miniature(
  c: Brush,
  s: Spot,
  r: number,
  step: number,
  chosen: boolean,
  color: string,
  compact: boolean,
) {
  const n = s.owners.length;
  c.save();
  c.translate(s.x, s.y);
  if (compact && n) {
    // A grouped token is the ownership overview. Zooming in exposes each seat's
    // house, and selecting the city always gives its full occupancy ledger.
    disk(c, r + 2, 2, '#3a2116');
    disk(c, r + 2, -1, chosen ? color : '#fff2b7');
    for (let i = 0; i < n; i++) {
      c.fillStyle = s.owners[i]!.color;
      c.beginPath();
      c.moveTo(0, -1);
      c.ellipse(
        0,
        -1,
        r,
        r * 0.85,
        0,
        (i * 2 * Math.PI) / n - Math.PI / 2,
        ((i + 1) * 2 * Math.PI) / n - Math.PI / 2,
      );
      c.closePath();
      c.fill();
    }
    if (n < step) disk(c, 3, -1, '#fff4cb');
    c.restore();
    return;
  }
  const w = Math.max(r, n * 13);
  if (chosen) {
    plate(c, 0, -1, 2 * w + 17, 2 * r + 18, r + 9, '#fff4bf');
    plate(c, 0, -1, 2 * w + 13, 2 * r + 14, r + 6, color);
  }
  plate(c, 1, 5, 2 * w + 3, 1.68 * r + 4, r, '#26181170');
  plate(c, 0, 3, 2 * w + 2, 1.68 * r + 2, r, '#63371a');
  plate(c, 0, 1, 2 * w + 1, 1.68 * r + 2, r, '#be7e2d');
  plate(c, 0, -1, 2 * w, 1.68 * r + 2, r, '#fff4c5');
  plate(
    c,
    0,
    -1,
    2 * w - 4,
    1.68 * r - 3,
    r,
    n === step ? '#574935' : chosen ? '#ffd759' : '#f0c572',
  );
  if (!n) {
    c.save();
    c.scale(r / 18, r / 18);
    disk(c, 13, 0, '#df9c4e');
    for (const [x, y, h] of [
      [-10, 0, 9],
      [1, -4, 12],
      [-3, 4, 9],
    ] as const) {
      face(c, '#6e4124', x, y - h, x + 5, y - h + 2, x + 5, y + 3, x, y + 1);
      face(
        c,
        '#b56c2d',
        x + 5,
        y - h + 2,
        x + 10,
        y - h,
        x + 10,
        y,
        x + 5,
        y + 3,
      );
      face(
        c,
        '#fffbce',
        x,
        y - h,
        x + 5,
        y - h - 3,
        x + 10,
        y - h,
        x + 5,
        y - h + 2,
      );
      plate(c, x + 3, y - h + 5, 1.6, 2, 0, '#ffde73');
    }
    c.restore();
  } else
    s.owners.forEach((p, i) => house(c, (i - (n - 1) / 2) * 25, p.no, p.color));
  if (step > n && r > 12 && n > 0)
    for (let i = 0; i < step - n; i++)
      plate(c, (i - (step - n - 1) / 2) * 8, r * 0.78, 6, 4, 2, '#15564e');
  c.restore();
}

// The outer illustration was painted horizontally. Only the central plate
// and the six region paths share the portrait coordinates of the rule data.
function terrainLayer(c: Brush, o: PaintOptions) {
  const {
    size,
    camera,
    terrain: [wide, classic],
  } = o;
  const origin = toScreen({ x: 0, y: 0 }, camera, size);
  c.save();
  c.translate(origin.x, origin.y);
  c.scale(camera.scale, camera.scale);
  if (wide?.naturalWidth) {
    c.drawImage(wide, -300, -225, 1800, 1350);
    if (
      origin.x > 300 * camera.scale ||
      origin.x + 1500 * camera.scale < size.width
    ) {
      c.save();
      c.scale(-1, 1);
      c.drawImage(wide, 300, -225, 1800, 1350);
      c.drawImage(wide, -3300, -225, 1800, 1350);
      c.restore();
    }
  }
  if (classic?.naturalWidth && !o.light) {
    c.translate(1200, 0);
    c.rotate(Math.PI / 2);
    // A few transparent strips blend to the outer terrain on all four sides.
    const w = classic.naturalWidth / 900,
      h = classic.naturalHeight / 1200;
    const strip = (x: number, y: number, dx: number, dy: number) =>
      c.drawImage(classic, x * w, y * h, dx * w, dy * h, x, y, dx, dy);
    strip(36, 36, 828, 1128);
    for (let d = 0; d < 36; d += 3) {
      c.globalAlpha = (d + 2) / 36;
      strip(d, d, 900 - d * 2, 3);
      strip(d, 1197 - d, 900 - d * 2, 3);
      strip(d, d + 3, 3, 1194 - d * 2);
      strip(897 - d, d + 3, 3, 1194 - d * 2);
    }
  }
  c.restore();
}
export interface PaintOptions {
  light?: boolean | undefined;
  size: Size;
  camera: Camera;
  map: Network;
  terrain: HTMLImageElement[];
  color: string;
  step: number;
  regions: string[];
  choosing: boolean;
  selected: string | null;
  path: string[];
  focus: number | null;
  hover: string | null;
}
// A fixed view of the illustrated terrain is independent of bids, cash,
// hovered cities and chosen regions. Retain at most one raster per visible
// map, bounded to 16 MiB. Very large maps and light mode avoid a second surface.
type Ground = { canvas: HTMLCanvasElement; key: string };
const terrainTiles = new WeakMap<Brush, Ground>();
const outlines = new Map<string, Path2D>();
export function regionOutline(path: string) {
  let shape = outlines.get(path);
  if (!shape) {
    shape = new Path2D(path);
    outlines.set(path, shape);
  }
  return shape;
}
export function discardGround(c: Brush) {
  const item = terrainTiles.get(c);
  if (item) {
    item.canvas.width = item.canvas.height = 0;
    terrainTiles.delete(c);
  }
}
function paintGround(c: Brush, o: PaintOptions, density: number) {
  const { width, height } = c.canvas;
  if (
    o.light ||
    width * height > 4_194_304 ||
    !o.terrain.some((img) => img.naturalWidth)
  ) {
    discardGround(c);
    terrainLayer(c, o);
    return;
  }
  const key = JSON.stringify([
    width,
    height,
    density,
    o.size.width,
    o.size.height,
    o.camera.x,
    o.camera.y,
    o.camera.scale,
    o.terrain.map((img) => [
      img.currentSrc,
      img.naturalWidth,
      img.naturalHeight,
    ]),
  ]);
  const tile = terrainTiles.get(c) ?? {
    canvas: document.createElement('canvas'),
    key: '',
  };
  if (tile.key !== key) {
    const surface = tile.canvas;
    if (surface.width !== width) surface.width = width;
    if (surface.height !== height) surface.height = height;
    const ctx = surface.getContext('2d');
    if (!ctx || ctx.isContextLost?.()) {
      discardGround(c);
      terrainLayer(c, o);
      return;
    }
    ctx.resetTransform();
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    terrainLayer(ctx, o);
    tile.key = key;
    terrainTiles.set(c, tile);
  }
  c.save();
  c.resetTransform();
  c.drawImage(tile.canvas, 0, 0);
  c.restore();
}

export function paint(c: Brush, o: PaintOptions) {
  const {
    size,
    camera,
    map,
    color,
    step,
    regions,
    choosing,
    selected,
    path,
    focus,
    hover,
  } = o;
  const { width, height } = size,
    { scale } = camera;
  const screen = (p: Point) => toScreen(p, camera, size);
  const density = Math.min(
    window.devicePixelRatio || 1,
    o.light ? 1 : 2,
    Math.sqrt(12e6 / (width * height)),
  );
  const resolution = {
    w: Math.round(width * density),
    h: Math.round(height * density),
  };
  if (c.canvas.width !== resolution.w || c.canvas.height !== resolution.h) {
    c.canvas.width = resolution.w;
    c.canvas.height = resolution.h;
  }
  c.setTransform(density, 0, 0, density, 0, 0);
  c.clearRect(0, 0, width, height);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineCap = 'round';
  paintGround(c, o, density);
  c.save();
  const origin = screen({ x: 1200, y: 0 });
  c.translate(origin.x, origin.y);
  c.rotate(Math.PI / 2);
  c.scale(scale, scale);

  c.fillStyle = 'rgba(252,218,141,.12)';
  c.fillRect(-225, -300, 1350, 1800);
  for (const reg of REGIONS) {
    const shape = regionOutline(reg.path);
    const active = regions.includes(reg.id);
    c.fillStyle = active
      ? choosing
        ? '#fffab038'
        : '#fff6ca10'
      : choosing
        ? '#10373725'
        : '#1233388c';
    c.fill(shape);
    if (choosing && active) {
      c.lineWidth = 6 / scale;
      c.strokeStyle = '#fff4c7';
      c.stroke(shape);
      c.lineWidth = 3 / scale;
      c.strokeStyle = regionColors[reg.id]!;
      c.stroke(shape);
    }
  }
  c.restore();
  const vignette = c.createRadialGradient(
    width * 0.5,
    height * 0.48,
    Math.min(width, height) * 0.28,
    width * 0.5,
    height * 0.48,
    Math.hypot(width, height) * 0.56,
  );
  vignette.addColorStop(0, '#0b1a1f00');
  vignette.addColorStop(1, '#002e4290');
  c.fillStyle = vignette;
  c.fillRect(0, 0, width, height);
  const edgeWidth = clamp(2.5 * scale, 1.5, 4);
  const priority = (id: string) =>
    id === selected ? 5 : id === hover ? 4 : path.includes(id) ? 3 : 0;
  const spots = map.cities
    .map((s) => ({ ...s, ...screen(s) }))
    .filter(
      (s) =>
        s.x >= -50 && s.x <= width + 50 && s.y >= -40 && s.y <= height + 40,
    )
    .sort(
      (a, b) =>
        priority(b.id) - priority(a.id) || b.owners.length - a.owners.length,
    );
  const edges = map.edges
    .map((e) => {
      const leg = path.findIndex(
        (id, i) =>
          (id === e.from && path[i + 1] === e.to) ||
          (id === e.to && path[i + 1] === e.from),
      );
      const active = e.a.active && e.b.active;
      const selectedEdge = leg >= 0;
      return {
        ...e,
        start: screen(e.a),
        end: screen(e.b),
        active,
        leg,
        selectedEdge,
        priority: selectedEdge
          ? focus === leg
            ? 4
            : 3
          : Math.max(priority(e.from), priority(e.to)) > 0
            ? 2
            : active
              ? 1
              : 0,
      };
    })
    .sort((a, b) => a.priority - b.priority);
  for (const edge of edges) {
    const { start, end, active, selectedEdge, leg } = edge;
    c.beginPath();
    c.moveTo(start.x, start.y);
    c.lineTo(end.x, end.y);
    const cable = (width: number, fill: string) => {
      c.lineWidth = width;
      c.strokeStyle = fill;
      c.stroke();
    };
    if (selectedEdge) {
      cable(focus === leg ? 17 : 12, '#fff4d6');
      cable(focus === leg ? 13 : 9, color);
      c.setLineDash([4, 9]);
      cable(3, '#fff7cb');
      c.setLineDash([]);
    } else if (active) {
      cable(edgeWidth * 2.4, '#452713d1');
      cable(edgeWidth * 1.2, '#d89858');
      cable(edgeWidth * 0.5, '#fff1c7');
    } else cable(edgeWidth, '#3a2c2688');
  }
  if (choosing)
    for (const r of REGIONS) {
      const a = screen(badges[r.id]!),
        b = regionPin(r.id, camera, size);
      if (Math.abs(a.x - b.x) > 34) {
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.strokeStyle = '#2a342b';
        c.lineWidth = 5;
        c.stroke();
        c.strokeStyle = '#ffebb7';
        c.lineWidth = 3;
        c.stroke();
        plate(c, a.x, a.y, 11, 11, 6, '#fff5d5');
        plate(c, a.x, a.y, 7, 7, 4, regionColors[r.id]!);
      }
    }
  const hits: (Boundary & { id: string })[] = [];
  const occupied: Boundary[] = [];
  const room = ({ x, y, w, h }: Boundary) =>
    x - w > 0 &&
    x + w < width &&
    y - h > 0 &&
    y + h < height &&
    occupied.every(
      (b) => Math.abs(x - b.x) >= w + b.w || Math.abs(y - b.y) >= h + b.h,
    );
  const grouped = new Set<string>();
  const radii = new Map<string, number>();
  for (const s of spots) {
    const nearest = Math.min(
      Infinity,
      ...spots
        .filter((t) => s !== t)
        .map((t) => Math.hypot(t.x - s.x, t.y - s.y)),
    );
    const close = spots.some(
      (t) =>
        s !== t &&
        t.active &&
        Math.abs(t.y - s.y) < 40 &&
        Math.abs(t.x - s.x) <
          16 * (Math.max(1, t.owners.length) + Math.max(1, s.owners.length)),
    );
    if (close || scale < 0.72) grouped.add(s.id);
    radii.set(
      s.id,
      Math.min(Math.max(6, nearest * 0.39), clamp(4 + scale * 10, 7, 21)) +
        (priority(s.id) >= 4 ? 4 : 0),
    );
  }
  const radius = (s: Spot) => radii.get(s.id)!;
  for (const s of spots) {
    const r = radius(s);
    const houses = grouped.has(s.id) ? 0 : s.owners.length;
    if (s.active)
      occupied.push({
        x: s.x,
        y: s.y - (houses ? 6 : 0),
        w: Math.max(r, 13 * houses) + 3,
        h: houses ? 21 : r + 2,
      });
  }
  function label(s: Spot) {
    const chosen = selected === s.id || hover === s.id;
    const r = radius(s),
      w = 8 * s.name.length + 7;
    const candidates = [
      [0, r + 14],
      [0, -r - 16],
      [w + r + 4, 0],
      [-w - r - 4, 0],
    ];
    const place = candidates
      .map(([dx, dy]) => ({ x: s.x + dx!, y: s.y + dy!, w, h: 12 }))
      .find(room);
    if (!place) return;
    occupied.push(place);
    hits.push({ ...place, id: s.id });
    const { x, y } = place;
    plate(c, x, y + 1, 2 * w - 2, 22, 6, '#1d130a73');
    plate(
      c,
      x,
      y,
      2 * w - 2,
      22,
      5,
      chosen ? color : path.includes(s.id) ? '#874018' : '#273832',
    );
    c.fillStyle = '#fff8db';
    c.font = font();
    c.fillText(s.name, x, y + 0.5);
  }
  const named = spots.filter((s) => !choosing && s.active);
  named.filter((s) => priority(s.id) > 0).forEach(label);
  if (!choosing)
    for (const e of edges.reverse()) {
      if (!e.active) continue;
      const text = String(e.cost);
      const n = clamp(16 + 2 * Math.log2(scale), 16, 21);
      const w = text.length === 1 ? n * 0.65 : n * 0.86,
        h = n * 0.7;
      const place = [0.5, 0.37, 0.63, 0.25, 0.75]
        .map((t) => ({ ...between(e.start, e.end, t), w, h }))
        .find(room);
      if (!place) continue;
      occupied.push(place);
      const { x, y } = place;
      plate(c, x, y + 1, w * 2, h * 2, h, '#432509');
      plate(
        c,
        x,
        y,
        w * 2 - 2,
        h * 2 - 2,
        h,
        e.selectedEdge ? '#ffdb5b' : '#fff2ca',
      );
      c.fillStyle = '#502c15';
      c.font = font(n);
      c.fillText(text, x, y + 0.5);
    }
  named.filter((s) => !priority(s.id)).forEach(label);
  for (const s of spots.reverse()) {
    if (!s.active || choosing) {
      plate(c, s.x, s.y, choosing ? 10 : 7, choosing ? 10 : 7, 6, '#493627');
      plate(c, s.x, s.y - 1, choosing ? 7 : 5, choosing ? 7 : 5, 4, '#fff0a3');
    } else
      miniature(
        c,
        s,
        radius(s),
        step,
        s.id === selected || s.id === hover,
        color,
        grouped.has(s.id),
      );
  }
  return hits;
}
