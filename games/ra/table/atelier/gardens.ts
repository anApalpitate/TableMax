import {
  aqua,
  blue,
  bronze,
  cream,
  edge,
  gold,
  ink,
  ivory,
  mesh,
  mint,
  sand,
  sienna,
  stone,
  teal,
  wood,
  type Clay,
} from './clay';
import { cos, sin, PI, pose, type V } from './space';
import type { Diorama } from './kiln';
import { lotus, rushes } from './relics';
import type { Layout } from '../design';

const redStone = stone(0xba7140);

function frond(b: Clay, i: number) {
  const color = [0x33875a, 0x096550, 0x52934e, 0x64984a][i % 4]!;
  const side = i % 2 === 0 ? 0x70ab54 : 0x20634c;
  const mid = (u: number): V => [u, Math.sin(u * PI) * 0.226 - u * 0.105, 0];
  for (let j = 0; j < 9; j++) {
    const f = j / 9,
      w = Math.sqrt(Math.max(0.001, Math.sin(((j + 0.4) * PI) / 9))) * 0.121;
    const a = mid(f),
      z = mid(f + 1 / 9);
    b.rod(a, z, 0.011, 0x4d7431, 4, 0.006);
    for (const s of [-1, 1]) {
      const left: V = [a[0] + w * 0.51, a[1] - 0.037, w * s];
      const right: V = [z[0] + w * 0.77, z[1] - 0.035, s * w * 1.38];
      b.tri(a, z, left, color);
      b.tri(z, left, right, side);
    }
  }
}

const palm = mesh((b) => {
  const trunk = (u: number): V => [sin(u * 1.65) * 0.156, u * 1.25, 0];
  for (let i = 0; i < 8; i++)
    b.rod(
      trunk(i / 8),
      trunk((i + 1) / 8),
      0.068,
      wood(i % 2 === 0 ? 0x86502c : 0x9d5a29),
      7,
      0.088,
    );
  b.array(10, (i, t) =>
    b.local(
      pose(
        trunk(1),
        0.73 + sin(i * 11) * 0.14,
        0,
        t,
        i % 2 === 1 ? 0.38 : -0.23,
      ),
      () => frond(b, i),
    ),
  );
  b.array(5, (_, t) =>
    b.egg(
      [0.15 + 0.099 * sin(t), 1.19, 0.105 * cos(t)],
      [0.051, 0.081, 0.054],
      0x9f5c25,
      4,
    ),
  );
});
const sphinxTower = mesh((b) => {
  b.slab(0, 0, 0, 0.56, 0.083, 0.55, redStone, 0.043, 0.026, ivory);
  b.slab(0, 0.08, 0, 0.47, 0.072, 0.47, ivory, 0.028, 0.023, cream);
  b.slab(0, 0.15, 0, 0.438, 0.126, 0.433, blue, 0.026, 0.016, gold);
  const edgeAt = (x: number, y: number): V[] => [
    [x, y, -x],
    [x, y, x],
    [-x, y, x],
    [-x, y, -x],
  ];
  b.band(edgeAt(0.175, 0.26), edgeAt(0.118, 1.39), ivory);
  b.band(edgeAt(0.118, 1.39), edgeAt(0.118, 1.446), teal);
  b.band(edgeAt(0.118, 1.446), edgeAt(0, 1.704), gold);
  b.array(4, (_, t) =>
    b.local(pose([0, 0, 0], 1, 0, t), () => {
      const a = (x: number, h: number): V => [x, h, 0.19 - h * 0.05];
      b.rod(a(-0.071, 0.28), a(-0.061, 1.375), 0.006, sand, 4);
      b.rod(a(0.071, 0.28), a(0.061, 1.375), 0.006, sand, 4);
      for (let i = 0; i < 6; i++) {
        const y = 0.359 + i * 0.169;
        b.rod(a(-0.045, y), a(0.043, y + 0.052), 0.012, bronze, 4);
        b.rod(
          a(-0.045, y + 0.034),
          a(0.037, y + 0.102),
          0.012,
          i % 2 === 0 ? bronze : ink,
          4,
        );
      }
    }),
  );
});
const limestone = mesh((b) => {
  b.slab(0, -0.197, 0, 1.288, 0.134, 0.919, sienna, 0.133, 0.026, bronze);
  b.slab(0, -0.086, 0, 1.267, 0.079, 0.892, sand, 0.13, 0.026, ivory);
  b.slab(0, -0.02, -0.005, 1.23, 0.034, 0.849, ivory, 0.112, 0.023, cream);
  b.slab(0, 0.008, 0.333, 1.11, 0.021, 0.079, teal, 0.017, 0.005, edge);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      b.slab(
        0.539 * sign,
        0.018,
        0.191 - 0.119 * i,
        0.052,
        0.017,
        0.089,
        i % 2 === 0 ? blue : gold,
        0.013,
      );
    }
  }
});
const sandbar = mesh((b) => {
  b.egg([0, 0, 0], [1.28, 0.119, 0.533], sand, 8);
  b.egg([0.117, 0.043, 0], [1.164, 0.139, 0.53], ivory, 8);
  b.egg([-0.33, 0.056, 0.31], [0.547, 0.102, 0.198], ivory, 7);
  b.egg([-0.61, 0.171, 0.38], [0.083, 0.061, 0.091], redStone, 4);
  b.egg([-0.44, 0.17, 0.312], [0.139, 0.074, 0.098], sand, 5);
});
const temple = mesh((b) => {
  for (let i = 0; i < 4; i++)
    b.slab(
      0,
      0.052 * i,
      0,
      0.94 - 0.086 * i,
      0.066,
      0.66 - 0.068 * i,
      i % 2 === 0 ? sand : ivory,
      0.018,
      0.011,
      cream,
    );
  for (let i = -2; i <= 2; i++) {
    b.local(pose([i * 0.14, 0.19, 0.146]), () => {
      b.spin(
        [
          [0, 0.071],
          [0.058, 0.062],
          [0.071, 0.045],
          [0.26, 0.04],
          [0.294, 0.063],
          [0.317, 0.064],
          [0.34, 0.05],
        ],
        [sand, teal, ivory, blue, edge, cream],
        8,
      );
    });
  }
  b.slab(0, 0.195, -0.068, 0.593, 0.365, 0.18, redStone, 0.02, 0.021, sand);
  b.slab(0, 0.508, 0, 0.727, 0.09, 0.39, ivory, 0.02, 0.019, cream);
  b.slab(0, 0.589, 0, 0.766, 0.043, 0.4, teal, 0.014, 0.016, gold);
});
const linework = mesh((b) => {
  const n = 11;
  for (let i = 0; i < n; i++) {
    const x = (i - 5) * 0.104;
    b.quad(
      [x - 0.05, 0.002, 0],
      [x, 0.002, -0.081],
      [x + 0.05, 0.002, 0],
      [x, 0.002, 0.058],
      i % 2 === 0 ? aqua : ink,
    );
    b.tri(
      [x - 0.035, 0.004, 0],
      [x, 0.004, -0.061],
      [x + 0.035, 0.004, 0],
      i % 3 === 0 ? gold : mint,
    );
  }
});
export function grounds(scene: Diorama, l: Layout) {
  const { w, h, lens, scale: u, gallery, treasury, mode } = l;
  const sea = scene.surface;
  const result = mode === 'sale' || mode === 'handover';
  if (gallery) {
    for (const seat of l.seats) {
      const { x, y, w: d } = seat.center;
      scene.put(limestone, lens.seat(x, y + d * 0.231, sea + 0.12 * u, d, 0));
      scene.put(
        sandbar,
        lens.seat(
          x,
          y - d * 0.42,
          sea - 0.09 * u,
          d * 0.71,
          0.023,
          0.311 * sin(x),
        ),
      );
      scene.put(
        rushes,
        lens.seat(x + d * 0.472, y - d * 0.205, sea, d * 0.413),
      );
      scene.put(
        palm,
        lens.seat(x - d * 0.449, y - d * 0.164, sea, d * 0.469, 0.093, 2.15),
      );
      scene.put(
        temple,
        lens.seat(
          x + d * 0.359,
          y - d * 0.377,
          sea + 0.081 * u,
          d * 0.427,
          0,
          0.33,
        ),
      );
      scene.put(
        lotus(1),
        lens.seat(x + d * 0.53, y + d * 0.248, sea, d * 0.241),
      );
    }
  }
  if (treasury) {
    const ledge = lens.seat(
      w * 0.5,
      h * 0.196,
      0.12 * u,
      Math.max(w * 0.745, u * 6.23),
      -0.087,
    );
    scene.piece(ledge, limestone, pose([0, 0, 0], [1, 0.19, 0.181]));
  }
  for (const sign of [-1, 1]) {
    if (gallery || treasury || result) {
      const x = w * 0.5 + sign * w * 0.492;
      const y = gallery ? h * 0.505 : treasury ? h * 0.22 : h * 0.319;
      scene.put(sandbar, lens.seat(x, y, sea, u * 1.59, 0.023, sign * 1.346));
      scene.put(
        sphinxTower,
        lens.seat(
          x - sign * 0.278 * u,
          y - u * 0.223,
          sea + 0.098 * u,
          u * (gallery ? 1.36 : 1.05),
          0.02,
          sign * 0.28,
        ),
      );
      scene.put(
        palm,
        lens.seat(
          x - sign * 0.674 * u,
          y - u * 0.488,
          sea,
          u * (gallery ? 1.41 : 0.902),
          0,
          sign * 1.223,
        ),
      );
      scene.put(
        palm,
        lens.seat(
          x - sign * 0.044 * u,
          y + u * 0.45,
          sea,
          u * 1.176,
          0.03,
          sign * 4.26,
        ),
      );
    }
    scene.put(
      rushes,
      lens.seat(w * 0.5 + sign * w * 0.489, l.middle + 0.38 * u, sea, 1.41 * u),
    );
    if (gallery)
      scene.put(
        linework,
        lens.seat(w * 0.5 + sign * w * 0.425, h * 0.973, u * 0.09, u * 1.25),
      );
  }
}
