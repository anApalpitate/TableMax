/**
 * Local coordinates use +Y up and +Z towards the observer. Objects and their
 * interaction surfaces share the same perspective projection, including tilt.
 */
export type V = [number, number, number];
export type Point = [number, number];
export interface Pose {
  x: V;
  y: V;
  z: V;
  o: V;
}
export const { cos, sin, PI } = Math;
export const tau = 2 * PI;
export const zero: V = [0, 0, 0];
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const norm = (v: V): V => times(v, 1 / (Math.hypot(...v) || 1));
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const mix = (x: number, y: number, t: number) => x + (y - x) * t;
export const limit = (x: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, x));
export const ease = (x: number) => 1 - (1 - limit(x)) ** 3;
export function pose(
  o: V = zero,
  size: number | V = 1,
  pitch = 0,
  turn = 0,
  roll = 0,
): Pose {
  const [a, b, c] = typeof size === 'number' ? ([size, size, size] as V) : size;
  const cx = cos(pitch),
    sx = sin(pitch),
    cy = cos(turn),
    sy = sin(turn),
    cz = cos(roll),
    sz = sin(roll);
  return {
    x: [cy * cz * a, cy * sz * a, -sy * a],
    y: [
      (sx * sy * cz - cx * sz) * b,
      (sx * sy * sz + cx * cz) * b,
      sx * cy * b,
    ],
    z: [
      (cx * sy * cz + sx * sz) * c,
      (cx * sy * sz - sx * cz) * c,
      cx * cy * c,
    ],
    o,
  };
}
export function rotate(p: Pose, [a, b, c]: V): V {
  const { x, y, z } = p;
  return [
    x[0] * a + y[0] * b + z[0] * c,
    x[1] * a + y[1] * b + z[1] * c,
    x[2] * a + y[2] * b + z[2] * c,
  ];
}
export const at = (p: Pose, v: V) => add(p.o, rotate(p, v));
export function mount(p: Pose, q: Pose): Pose {
  return {
    o: at(p, q.o),
    x: rotate(p, q.x),
    y: rotate(p, q.y),
    z: rotate(p, q.z),
  };
}

export class Lens {
  readonly s: number;
  readonly c: number;
  readonly distance: number;
  readonly front: number;
  constructor(
    readonly w: number,
    readonly h: number,
    readonly angle: number,
  ) {
    this.s = sin(angle);
    this.c = cos(angle);
    this.front = PI * 0.5 - angle;
    this.distance = Math.max(w * 1.35, h * 2.7);
  }
  ratio(p: V) {
    return 1 - (this.s * p[1] + this.c * p[2]) / this.distance;
  }
  /** Inverse projection on a horizontal plane. */
  on(x: number, y: number, level = 0): V {
    const sy = this.h * 0.5 - y;
    const z =
      (level * this.c - sy * (1 - (level * this.s) / this.distance)) /
      (this.s - (sy * this.c) / this.distance);
    const p: V = [0, level, z];
    p[0] = (x - this.w * 0.5) * this.ratio(p);
    return p;
  }
  screen(p: V): Point {
    const f = 1 / this.ratio(p);
    return [
      this.w * 0.5 + p[0] * f,
      this.h * 0.5 - (p[1] * this.c - p[2] * this.s) * f,
    ];
  }
  seat(
    x: number,
    y: number,
    level: number,
    size: number,
    pitch = 0,
    turn = 0,
    roll = 0,
  ): Pose {
    const p = this.on(x, y, level);
    return pose(p, size * this.ratio(p), pitch, turn, roll);
  }
}
