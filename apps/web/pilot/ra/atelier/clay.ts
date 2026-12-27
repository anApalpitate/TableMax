import {
  at,
  add,
  cos,
  cross,
  mount,
  norm,
  PI,
  pose,
  rotate,
  sin,
  sub,
  tau,
  times,
  zero,
  type Pose,
  type V,
  type Point,
} from './space';

export const metal = (rgb: number) => 0x1000000 + rgb;
export const water = 0x2089192;
export const decal = 0x3ffffff;
export const glow = (rgb: number) => 0x4000000 + rgb;
export const stone = (rgb: number) => 0x5000000 + rgb;
export const wood = (rgb: number) => 0x6000000 + rgb;
export const inlay = (rgb: number) => 0x7000000 + rgb;
export const gold = metal(0xe5a039),
  edge = metal(0xffce70),
  bronze = metal(0x9d5121),
  copper = metal(0xc4672b);
export const ivory = stone(0xffdea1),
  sand = stone(0xd49857),
  sienna = stone(0x9f522f);
export const aqua = 0x2ac6bf,
  blue = 0x064f72,
  teal = 0x057980,
  mint = 0x7ce1cd,
  ink = 0x102f41,
  black = 0x191c29;
export const ruby = 0xb83421,
  coral = 0xe75b29,
  cream = 0xffedb8;
export const circle = (r: number, y = 0, n = 36, d = r): V[] =>
  Array.from({ length: n }, (_, i) => [
    cos((i * tau) / n) * r,
    y,
    sin((i * tau) / n) * d,
  ]);
export function round(w: number, d: number, r: number, n = 4): Point[] {
  if (!r)
    return [
      [w * 0.5, d * 0.5],
      [-w * 0.5, d * 0.5],
      [-w * 0.5, -d * 0.5],
      [w * 0.5, -d * 0.5],
    ];
  return Array.from({ length: n * 4 }, (_, i) => {
    const c = Math.floor(i / n),
      a = (c + (i % n) / (n - 1)) * PI * 0.5;
    return [
      (c === 0 || c === 3 ? 1 : -1) * (w * 0.5 - r) + cos(a) * r,
      (c < 2 ? 1 : -1) * (d * 0.5 - r) + sin(a) * r,
    ];
  });
}

export const stride = 12;
export type Mesh = { vertices: Float32Array };
export const mesh = (build: (b: Clay) => void): Mesh => {
  const b = new Clay();
  build(b);
  return { vertices: new Float32Array(b.v) };
};
export function cache<T>(create: (key: T) => Mesh) {
  const map = new Map<T, Mesh>();
  return (key: T) => {
    let item = map.get(key);
    if (!item) {
      item = create(key);
      map.set(key, item);
    }
    return item;
  };
}

/** Sculpt a component once. All repeated pieces share its GPU buffers. */
export class Clay {
  v: number[] = [];
  private frame = pose();
  local(t: Pose, draw: () => void) {
    const parent = this.frame;
    this.frame = mount(parent, t);
    draw();
    this.frame = parent;
  }
  private vertex(p: V, c: number, n: V = zero, u = -1, v = -1) {
    const [x, y, z] = at(this.frame, p);
    const [i, j, k] = n === zero ? zero : rotate(this.frame, n);
    this.v.push(
      x,
      y,
      z,
      i,
      j,
      k,
      ((c >> 16) & 255) / 255,
      ((c >> 8) & 255) / 255,
      (c & 255) / 255,
      c >>> 24,
      u,
      v,
    );
  }
  tri(a: V, b: V, c: V, paint: number) {
    this.vertex(a, paint);
    this.vertex(b, paint);
    this.vertex(c, paint);
  }
  quad(a: V, b: V, c: V, d: V, paint: number) {
    this.tri(a, b, c, paint);
    this.tri(a, c, d, paint);
  }
  band(a: V[], b: V[], c: number | number[], closed = true) {
    for (let i = closed ? 0 : 1; i < a.length; i++) {
      const prev = (i + a.length - 1) % a.length;
      this.quad(
        a[prev]!,
        a[i]!,
        b[i]!,
        b[prev]!,
        typeof c === 'number' ? c : c[i % c.length]!,
      );
    }
  }
  cap(a: V[], paint: number) {
    for (let i = 2; i < a.length; i++) this.tri(a[0]!, a[i - 1]!, a[i]!, paint);
  }
  /** Relief with a tapered bevel. Profiles are specified in the x/z plane. */
  relief(
    points: Point[],
    bottom: number,
    top: number,
    c: number,
    bevel = 0,
    rim = c,
    face = c,
  ) {
    const loop = (y: number, f = 1): V[] =>
      points.map(([x, z]) => [x * f, y, z * f]);
    const foot = loop(bottom),
      shoulder = loop(top - bevel);
    this.band(foot, shoulder, c);
    this.cap(foot, c);
    if (!bevel) {
      this.cap(shoulder, face);
      return;
    }
    let radius = 0;
    for (const [x, z] of points)
      radius = Math.max(radius, Math.abs(x), Math.abs(z));
    const roof = loop(top, 1 - bevel / radius);
    this.band(shoulder, roof, rim);
    this.cap(roof, face);
  }
  slab(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    r = 0.025,
    bevel = 0.008,
    rim = c,
  ) {
    this.local(pose([x, y, z]), () =>
      this.relief(
        round(w, d, Math.min(r, w * 0.49, d * 0.49)),
        0,
        h,
        c,
        Math.min(h * 0.7, bevel),
        rim,
      ),
    );
  }
  /** Spin a lathe profile of [height,radius] along the Y axis. */
  spin(profile: Point[], c: number | number[], n = 36) {
    let prev: V[] | undefined;
    for (let i = 0; i < profile.length; i++) {
      const [y, r] = profile[i]!,
        row = circle(r, y, n);
      if (prev)
        this.band(
          prev,
          row,
          typeof c === 'number' ? c : c[(i - 1) % c.length]!,
        );
      prev = row;
    }
  }
  drum(y: number, r: number, h: number, c: number, n = 36, top = r) {
    this.spin(
      [
        [y, 0],
        [y, r],
        [y + h, top],
        [y + h, 0],
      ],
      c,
      n,
    );
  }
  ring(y: number, r: number, w: number, h: number, c: number, n = 44) {
    this.spin(
      [
        [y, r],
        [y + h * 0.58, r],
        [y + h, r - w * 0.41],
        [y + h * 0.7, r - w],
        [y, r - w],
      ],
      c,
      n,
    );
  }
  rod(a: V, b: V, r: number, col: number, n = 8, r2 = r) {
    const v = norm(sub(b, a));
    const x = norm(cross(v, Math.abs(v[1]) > 0.81 ? [1, 0, 0] : [0, 1, 0])),
      z = cross(x, v);
    const ring = (p: V, w: number) =>
      circle(w, 0, n).map(([i, , k]) => add(p, add(times(x, i), times(z, k))));
    const start = ring(a, r),
      end = ring(b, r2);
    this.band(start, end, col);
    this.cap(end, col);
  }
  path(points: V[], r: number, col: number, n = 6) {
    for (let i = 1; i < points.length; i++)
      this.rod(points[i - 1]!, points[i]!, r, col, n);
  }
  egg(p: V, size: V, c: number, n = 7) {
    const [a, b, d] = size;
    const section = (i: number) => {
      const f = sin((PI * i) / n),
        y = -cos((PI * i) / n);
      return circle(f, 0, n * 2).map(([x, , z]) => ({
        p: add(p, [x * a, y * b, z * d]),
        n: norm([x / a, y / b, z / d]),
      }));
    };
    let prev = section(0);
    for (let i = 1; i <= n; i++) {
      const curr = section(i);
      for (let j = 0; j < curr.length; j++) {
        const q = (j + 1) % curr.length;
        const vs = [prev[j]!, curr[j]!, curr[q]!, prev[q]!];
        for (const k of [0, 1, 2, 0, 2, 3]) this.vertex(vs[k]!.p, c, vs[k]!.n);
      }
      prev = curr;
    }
  }
  print(y: number, w: number, d: number, index: number, n = 8, dx = 0, dz = 0) {
    const u = (index % n) / n,
      v = Math.floor(index / n) / n;
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ] as Point[]) {
      this.vertex(
        [dx + (i - 0.5) * w, y, dz + (j - 0.5) * d],
        decal,
        zero,
        u + (0.003 + i * 0.994) / n,
        v + (0.003 + j * 0.994) / n,
      );
    }
  }
  array(count: number, draw: (i: number, t: number) => void) {
    for (let i = 0; i < count; i++) draw(i, (i * tau) / count);
  }
}
