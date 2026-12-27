import { digitIndex, faceIndex, scarabIndex } from '../assets';
import {
  aqua,
  blue,
  bronze,
  cache,
  coral,
  cream,
  edge,
  glow,
  gold,
  inlay,
  ink,
  ivory,
  mesh,
  metal,
  ruby,
  sand,
  sienna,
  teal,
  wood,
  type Clay,
} from './clay';
import { cos, PI, pose, sin, type Point, type V } from './space';

const arch: Point[] = [
  ...Array.from({ length: 17 }, (_, i): Point => [
    0.499 * sin((i / 16 - 0.5) * PI),
    -0.33 - 0.247 * cos((i / 16 - 0.5) * PI),
  ]),
  [0.499, 0.5],
  [0.48, 0.55],
  [0.43, 0.575],
  [-0.43, 0.575],
  [-0.48, 0.55],
  [-0.499, 0.5],
];
export const stoneFace = cache((key: string) =>
  mesh((b) => {
    b.relief(arch, -0.129, -0.036, wood(0x8e4327), 0.025, sand);
    b.relief(arch, -0.059, -0.001, ivory, 0.023, cream);
    b.print(0.001, 0.963, 1.111, faceIndex(key));
  }),
);
export const faceDown = mesh((b) => {
  b.relief(arch, -0.132, -0.044, sienna, 0.022, sand);
  b.relief(arch, -0.058, -0.007, gold, 0.028, edge, blue);
  b.print(0.001, 0.7, 0.74, scarabIndex);
});
export const berth = mesh((b) => {
  b.relief(arch, -0.138, -0.093, bronze, 0.021, metal(0xdea856), ink);
  b.local(pose([0, 0, 0.01], 0.92), () =>
    b.relief(arch, -0.099, -0.054, 0x06384d, 0.018, teal, 0x0b4761),
  );
  b.print(-0.051, 0.35, 0.37, scarabIndex);
});
export const rune = mesh((b) => {
  b.relief(arch, -0.01, 0.013, glow(0x7de5ca), 0.011, glow(0xffefa6));
});
export const disk = cache((value: number) =>
  mesh((b) => {
    const reverse = value < 0;
    const n = 56;
    // The origin is the enamel face, so moving the token does not shift its hit.
    b.spin(
      [
        [-0.145, 0],
        [-0.145, 0.455],
        [-0.122, 0.493],
        [-0.099, 0.5],
        [-0.042, 0.5],
        [-0.023, 0.486],
        [-0.026, 0],
      ],
      [ink, bronze, edge, metal(0xb26324), edge, ink],
      n,
    );
    b.ring(-0.035, 0.494, 0.032, 0.04, edge, n);
    b.ring(-0.026, 0.396, 0.021, 0.027, gold, n);
    b.spin(
      [
        [-0.023, 0.378],
        [-0.009, 0.355],
        [-0.004, 0.31],
        [-0.004, 0],
      ],
      reverse ? [teal, blue, 0x103946] : [bronze, edge, metal(0xf2af42)],
      n,
    );
    b.array(32, (i, t) =>
      b.local(pose([0, -0.014, 0], 1, 0, t), () => {
        if (i % 2 === 0) {
          const tint = i % 4 === 0 ? coral : aqua;
          b.quad(
            [0.39, 0, 0],
            [0.426, 0, -0.052],
            [0.466, 0, 0],
            [0.426, 0, 0.052],
            gold,
          );
          b.quad(
            [0.398, 0.001, 0],
            [0.426, 0.011, -0.037],
            [0.458, 0.001, 0],
            [0.426, 0.011, 0.037],
            tint,
          );
        } else {
          b.tri([0.405, 0, -0.02], [0.454, 0.006, 0], [0.405, 0, 0.02], edge);
        }
      }),
    );
    b.print(
      0,
      reverse ? 0.564 : 0.586,
      0.611,
      reverse ? scarabIndex : digitIndex(value),
    );
  }),
);
export const socket = mesh((b) => {
  b.spin(
    [
      [-0.218, 0],
      [-0.218, 0.54],
      [-0.19, 0.59],
      [-0.16, 0.575],
      [-0.059, 0.566],
      [-0.034, 0.538],
      [-0.067, 0.499],
      [-0.116, 0.468],
      [-0.116, 0],
    ],
    [ink, bronze, edge, blue, gold, bronze, ink, 0x0d303b],
    36,
  );
  b.ring(-0.17, 0.583, 0.02, 0.045, gold, 36);
});
export const choiceLight = mesh((b) => {
  b.ring(-0.071, 0.566, 0.031, 0.026, glow(0xffe670), 48);
  b.ring(-0.07, 0.512, 0.018, 0.033, glow(0x63ffe2), 48);
  b.array(8, (_, t) =>
    b.local(pose([0, -0.064, 0], 1, 0, t), () => {
      b.tri(
        [0.569, 0, -0.035],
        [0.643, 0, 0],
        [0.569, 0, 0.035],
        glow(0xffe7a3),
      );
    }),
  );
});
export const ankh = mesh((b) => {
  b.local(pose([0, 0, -0.165]), () => b.ring(0, 0.23, 0.085, 0.065, gold, 20));
  b.slab(0, 0, 0.105, 0.09, 0.074, 0.55, gold, 0.012, 0.019, edge);
  b.slab(0, 0, 0.08, 0.44, 0.074, 0.086, gold, 0.013, 0.019, edge);
});

function feather(b: Clay, start: V, end: V, r: number, c: number) {
  const [x, y, z] = start,
    [dx, dy, dz] = end;
  const len = Math.hypot(dx - x, dz - z);
  const a = Math.atan2(z - dz, dx - x);
  b.local(pose(start, 1, 0, a, Math.atan2(dy - y, len)), () => {
    const contour: Point[] = [
      [-0.025, 0],
      [0.011, -r * 0.76],
      [len * 0.57, -r],
      [len * 0.91, -r * 0.69],
      [len, 0],
      [len * 0.9, r * 0.64],
      [len * 0.51, r],
      [0.015, r * 0.75],
    ];
    b.relief(contour, 0, r * 0.59, c, 0.012, gold);
    b.rod(
      [0.008, r * 0.61, 0],
      [len * 0.87, r * 0.61, 0],
      r * 0.065,
      edge,
      4,
      0.001,
    );
  });
}

export function fan(b: Clay, s: number) {
  const wing: Point[] = [
    [0.18, 0.21],
    [0.32, -0.19],
    [0.52, -0.38],
    [0.9, -0.4],
    [1.34, -0.46],
    [1.1, -0.15],
    [0.7, 0.17],
    [0.26, 0.28],
  ];
  b.local(pose([0, -0.123, 0], [s, 1, 1]), () => {
    b.relief(wing, -0.119, -0.067, bronze, 0.017, edge);
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      feather(
        b,
        [0.26 + 0.62 * u, -0.062, -0.076 - 0.216 * u],
        [0.43 + 0.86 * u, -0.087, 0.2 - 0.6 * u],
        0.066,
        u < 0.69 ? teal : blue,
      );
    }
    for (let i = 0; i < 8; i++) {
      const u = i / 7;
      feather(
        b,
        [0.29 + 0.45 * u, -0.012, -0.206 - 0.14 * u],
        [0.44 + 0.61 * u, -0.022, 0.028 - 0.31 * u],
        0.071,
        i % 2 === 0 ? blue : aqua,
      );
    }
    b.path(
      [
        [0.22, 0.043, -0.18],
        [0.49, 0.054, -0.36],
        [0.88, 0.048, -0.38],
        [1.36, 0.022, -0.46],
      ],
      0.036,
      gold,
      8,
    );
    b.egg([0.48, 0.047, -0.235], [0.092, 0.051, 0.087], inlay(ruby), 6);
    b.egg([0.74, 0.034, -0.291], [0.046, 0.038, 0.051], gold, 5);
  });
}

export const wings = mesh((b) => {
  fan(b, 1);
  fan(b, -1);
  b.spin(
    [
      [-0.38, 0.46],
      [-0.24, 0.62],
      [-0.19, 0.6],
      [-0.12, 0.61],
      [-0.087, 0.55],
      [-0.14, 0],
    ],
    [blue, edge, teal, gold, ink],
    44,
  );
  b.ring(-0.12, 0.557, 0.077, 0.054, edge, 44);
});
export const sun = mesh((b) => {
  b.array(20, (i, t) =>
    b.local(pose([0, 0, 0], 1, 0, t), () => {
      b.tri(
        [0.265, 0, -0.051],
        [i % 2 === 0 ? 0.53 : 0.445, -0.008, 0],
        [0.265, 0, 0.051],
        edge,
      );
      b.tri(
        [0.265, 0.009, -0.038],
        [i % 2 === 0 ? 0.49 : 0.41, 0.002, 0],
        [0.265, 0.009, 0.038],
        i % 2 === 0 ? gold : coral,
      );
    }),
  );
  b.drum(0, 0.341, 0.065, gold, 36);
  b.ring(0.053, 0.343, 0.056, 0.05, edge, 40);
  b.egg([0, 0.075, 0], [0.283, 0.112, 0.283], inlay(0xe84517), 10);
});
export const papyrus = mesh((b) => {
  b.spin(
    [
      [-0.57, 0.18],
      [-0.49, 0.24],
      [-0.44, 0.2],
      [-0.32, 0.19],
      [-0.295, 0.222],
      [-0.22, 0.23],
      [0.12, 0.446],
      [0.208, 0.433],
    ],
    [gold, bronze, teal, edge, blue, aqua, gold],
    16,
  );
  b.array(10, (i, t) =>
    b.local(pose([0, 0, 0], 1, 0, t), () => {
      b.quad(
        [0.187, -0.33, 0],
        [0.408, 0.04, 0.129],
        [0.495, 0.288, 0],
        [0.407, 0.04, -0.129],
        i % 2 === 0 ? teal : blue,
      );
      b.rod([0.205, -0.278, 0], [0.501, 0.278, 0], 0.016, edge, 5, 0.007);
    }),
  );
  b.egg([0, 0.193, 0], [0.404, 0.125, 0.404], inlay(0xb75a17), 6);
});
export const stela = cache((color: number) =>
  mesh((b) => {
    b.slab(0, -0.39, 0, 0.99, 0.112, 0.902, sienna, 0.13, 0.031, ivory);
    b.slab(0, -0.29, 0, 0.86, 0.18, 0.8, color, 0.133, 0.022, gold);
    b.slab(0, -0.115, 0, 0.9, 0.115, 0.79, blue, 0.1, 0.018, gold);
  }),
);
export const lotus = cache((tint: number) =>
  mesh((b) => {
    const pale = tint === 0 ? 0xfff0b5 : 0xff98af;
    b.egg([0, -0.01, 0], [0.69, 0.03, 0.51], 0x176e59);
    b.egg([0.25, -0.013, -0.21], [0.32, 0.018, 0.41], 0x439872);
    for (let layer = 0; layer < 2; layer++)
      b.array(8, (_, t) => {
        b.local(
          pose(
            [0, 0.039, 0],
            layer === 0 ? 1 : 0.67,
            0,
            t + 0.28 * layer,
            0.39 + 0.36 * layer,
          ),
          () => {
            b.egg(
              [0.22, 0, 0],
              [0.243, 0.064, 0.109],
              layer === 0 ? pale : cream,
              4,
            );
          },
        );
      });
    b.egg([0, 0.242, 0], [0.133, 0.089, 0.133], gold, 5);
  }),
);
export const rushes = mesh((b) => {
  for (let i = 0; i < 15; i++) {
    const x = sin(61 * i) * 0.35,
      z = cos(38 * i) * 0.32;
    const h = 0.41 + sin(i * 0.78 + 0.41) * 0.15;
    b.local(pose([x * 0.45, 0, z * 0.45], 1, 0, 45 * i), () => {
      b.tri(
        [-0.074, 0, 0],
        [0.074, 0, 0],
        [x, h, 0],
        i % 2 === 0 ? 0x53a66b : 0x15745d,
      );
      if (i % 4 === 1)
        b.rod([0, 0, 0], [x * 0.32, h * 1.19, 0.09], 0.022, 0x256449, 4, 0.008);
    });
  }
});
