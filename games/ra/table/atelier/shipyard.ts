import {
  aqua,
  blue,
  bronze,
  cache,
  coral,
  cream,
  edge,
  gold,
  ink,
  ivory,
  mesh,
  mint,
  ruby,
  sand,
  sienna,
  teal,
  water,
  wood,
  type Clay,
} from './clay';
import { papyrus, sun } from './relics';
import { pose, cos, sin, type V, type Point } from './space';
import type { Diorama } from './kiln';
import type { Pose } from './space';

export const river = mesh((b) =>
  b.quad([-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], water),
);

const shell = mesh((b) => {
  // A flaring keel. Only the ends of the hull rise above the recessed cargo.
  const rail = (s: number, h: number, d: number, x: number): V[] =>
    Array.from({ length: 53 }, (_, i) => {
      const u = (i - 26) / 26,
        ends = Math.max(0, (Math.abs(u) - 0.81) / 0.19);
      return [
        u * x,
        h + 0.88 * ends ** 2.28,
        s * d * (1 - 0.26 * u ** 4 - 0.7 * ends ** 2),
      ];
    });
  for (const s of [1, -1]) {
    let row = rail(s, -0.94, 0.52, 4.42);
    for (const [h, d, x, c] of [
      [-0.68, 0.89, 4.57, wood(0x723423)],
      [-0.53, 0.979, 4.665, bronze],
      [-0.488, 0.99, 4.67, edge],
      [-0.225, 1.021, 4.753, teal],
      [-0.16, 1.047, 4.78, blue],
      [-0.123, 1.047, 4.81, gold],
      [-0.114, 1.028, 4.82, edge],
      [-0.11, 0.967, 4.81, gold],
      [-0.155, 0.939, 4.78, bronze],
      [-0.16, 0.837, 4.69, ink],
    ] as const) {
      const next = rail(s, h, d, x);
      b.band(row, next, c, false);
      row = next;
    }
    const bands = [rail(s, -0.472, 1.002, 4.68), rail(s, -0.208, 1.035, 4.76)];
    for (let i = 1; i < bands[0]!.length; i++) {
      const l = bands[0]!,
        u = bands[1]!;
      const a = l[i - 1]!,
        z = l[i]!,
        m = u[i - 1]!,
        n = u[i]!;
      b.quad(a, z, n, m, i % 2 === 0 ? blue : 0x088789);
      b.rod(a, m, 0.013, gold, 4);
      const mid: V = [(a[0] + z[0]) * 0.5, (a[1] + z[1]) * 0.5, z[2] * 1.009];
      if (i % 2 === 1) b.tri(m, n, mid, gold);
    }
    b.path(rail(s, -0.195, 1.044, 4.753), 0.026, edge, 5);
    b.path(rail(s, -0.472, 1.011, 4.68), 0.017, gold, 5);
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1]!,
        z = row[i]!;
      b.quad(a, z, [z[0], z[1], 0], [a[0], a[1], 0], 0x0b3b53);
    }
    const raised = rail(s, -0.14, 0.73, 4.57);
    b.path(raised, 0.022, 0x14768a, 6);
  }
  for (let i = -3; i <= 3; i++)
    b.rod([i, -0.133, -0.717], [i, -0.135, 0.718], 0.017, 0x107078, 5);
  for (const s of [1, -1]) {
    const prow: Point[] = [
      [4.23, -0.33],
      [4.39, 0.07],
      [4.61, 0.5],
      [4.67, 0.86],
      [4.64, 1.32],
      [4.78, 1.4],
      [4.95, 1.25],
      [4.95, 0.63],
      [4.85, 0.19],
      [4.66, -0.19],
      [4.4, -0.56],
    ];
    const contour = (z: number): V[] => prow.map(([x, y]) => [x * s, y, z]);
    const a = contour(-0.11),
      brow = contour(0.12);
    b.band(a, brow, gold);
    b.cap(brow, teal);
    b.cap(a, teal);
    b.path(brow, 0.054, gold, 7);
    b.path(
      [
        [4.42 * s, -0.16, 0.17],
        [4.72 * s, 0.22, 0.17],
        [4.82 * s, 0.68, 0.17],
        [4.8 * s, 1.29, 0.17],
      ],
      0.041,
      blue,
      7,
    );
    b.egg([4.79 * s, 0.8, 0.162], [0.068, 0.11, 0.042], coral, 5);
  }
});
export function barque(scene: Diorama, dock: Pose) {
  scene.put(shell, dock);
  for (const sign of [-1, 1]) {
    scene.piece(
      dock,
      papyrus,
      pose([4.775 * sign, 1.49, 0.018], 0.9, 0.028, 0, -sign * 0.19),
    );
    scene.piece(dock, sun, pose([4.801 * sign, 0.6, 0.231], 0.59, 0.91));
  }
}

function frieze(b: Clay, n: number) {
  const width = 10.9;
  b.slab(0, -0.19, 0, width, 0.12, 3.2, sienna, 0.18, 0.041, sand);
  b.slab(0, -0.113, 0, width - 0.14, 0.11, 3.1, ivory, 0.16, 0.034, cream);
  b.slab(0, -0.019, -1.37, width - 0.23, 0.04, 0.134, blue, 0.04, 0.012, gold);
  b.slab(0, 0.019, -1.31, width - 0.23, 0.021, 0.048, gold, 0.011);
  for (let i = 0; i < n; i++) {
    const widthStep = (width - 0.25) / n;
    const x = (i + 0.5 - n / 2) * widthStep;
    b.slab(
      x,
      0,
      0.051,
      widthStep - 0.012,
      0.018,
      2.42,
      i % 2 === 0 ? ivory : sand,
      0.033,
    );
  }
  b.slab(0, 0.008, 0.95, 10.46, 0.052, 0.314, ink, 0.11, 0.018, gold);
  for (let i = 0; i < 39; i++) {
    const x = (i - 19) * 0.256;
    b.quad(
      [x - 0.12, 0.062, 0.95],
      [x, 0.062, 0.821],
      [x + 0.12, 0.062, 0.95],
      [x, 0.062, 1.073],
      i % 4 === 1 ? coral : i % 2 === 0 ? aqua : gold,
    );
  }
  b.slab(
    0,
    0.006,
    -0.244,
    10.24,
    0.086,
    1.94,
    wood(0x90492b),
    0.17,
    0.034,
    gold,
  );
  b.slab(0, 0.084, -0.24, 10.08, 0.035, 1.831, teal, 0.15, 0.018, gold);
  b.slab(0, 0.115, -0.24, 9.98, 0.023, 1.773, 0x0b4554, 0.15, 0.009, ink);
}
export const quay = mesh((b) => frieze(b, 11));
export const shrine = cache((color: number) =>
  mesh((b) => {
    b.slab(0, -0.78, 0, 1.04, 0.18, 0.77, sand, 0.093, 0.041, ivory);
    b.slab(0, -0.63, 0, 0.953, 0.15, 0.739, bronze, 0.075, 0.021, edge);
    b.slab(0, -0.49, 0, 0.919, 0.12, 0.702, color, 0.073, 0.013, gold);
    b.slab(0, -0.389, 0, 0.863, 0.19, 0.64, ivory, 0.067, 0.032, cream);
    b.slab(0, -0.22, 0, 0.898, 0.1, 0.65, blue, 0.064, 0.019, gold);
    b.slab(0, -0.135, 0, 0.921, 0.1, 0.68, color, 0.052, 0.018, edge);
    b.slab(0, -0.047, 0, 0.89, 0.058, 0.629, ink, 0.052, 0.015, teal);
    for (const s of [-1, 1]) {
      b.slab(s * 0.413, -0.461, 0.257, 0.088, 0.342, 0.1, gold, 0.02);
      b.egg([s * 0.412, -0.225, 0.27], [0.046, 0.059, 0.053], ruby, 5);
    }
  }),
);
export const roundel = cache((color: number) =>
  mesh((b) => {
    b.spin(
      [
        [-0.51, 0.42],
        [-0.45, 0.49],
        [-0.344, 0.49],
        [-0.26, 0.46],
        [-0.13, 0.45],
        [-0.12, 0.513],
        [-0.04, 0.51],
        [-0.025, 0.491],
        [-0.03, 0],
      ],
      [sienna, ivory, sand, color, blue, gold, edge, ink],
      32,
    );
    b.ring(-0.065, 0.43, 0.025, 0.056, gold, 32);
    b.array(12, (i, t) => {
      const x = 0.464 * cos(t),
        z = 0.464 * sin(t);
      b.rod(
        [x, -0.28, z],
        [x, -0.114, z],
        0.021,
        i % 2 === 0 ? mint : coral,
        4,
      );
    });
  }),
);
