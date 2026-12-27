import { Miniature as M } from '@tablemax/web-host';

const { metal, wood, stone, glow, inlay, mesh, pose, PI, cos, sin, tau } = M;
const gold = metal(0xfabe52),
  brass = metal(0xbc7328),
  ivory = stone(0xffebc1);
const dark = wood(0x472021);

export const surround = mesh((b) => {
  const layers: [number, number, number, number][] = [
    [1.17, -0.072, 0.04, dark],
    [1.164, -0.034, 0.025, gold],
    [1.124, -0.012, 0.021, brass],
    [1.107, 0.006, 0.012, 0x512017],
    [1.085, 0.015, 0.012, gold],
    [1.065, 0.026, 0.008, glow(0xd8c9ae)],
    [1.016, 0.032, 0.013, brass],
  ];
  for (const [s, y, h, c] of layers)
    b.slab(0, y, 0, s, h, s, c, 0.006, 0.007, c === dark ? brass : gold);
  for (const sign of [-1, 1]) {
    for (const dir of [-1, 1]) {
      const x = sign * 0.566,
        z = dir * 0.566;
      b.egg([x, -0.003, z], [0.013, 0.011, 0.013], gold, 5);
      b.rod([x, -0.003, z], [x - sign * 0.064, -0.003, z], 0.004, brass, 5);
      b.rod([x, -0.003, z], [x, -0.003, z - dir * 0.064], 0.004, brass, 5);
    }
  }
});

// The sculpted palette has a genuine thumb hole and a thumb cut at the edge.
// Its pigments are ornaments. No unseen work is used as the waiting image.
export const palette = mesh((b) => {
  const sections = (h: number, inner: boolean, scale: number): M.V[] =>
    Array.from({ length: 88 }, (_, i) => {
      const t = (i * tau) / 88;
      const bite = 0.22 * Math.max(0, cos(t - 2.25)) ** 19;
      return inner
        ? [-0.215 + 0.067 * cos(t), h, 0.095 + 0.09 * sin(t)]
        : [scale * (0.52 - bite) * cos(t), h, scale * (0.388 - bite) * sin(t)];
    });
  const top = sections(0.035, false, 0.99),
    hole = sections(0.035, true, 1);
  b.band(sections(-0.045, false, 1), sections(0.02, false, 1), wood(0x93421d));
  b.band(sections(0.02, false, 1), top, gold);
  b.band(hole, sections(-0.045, true, 1), wood(0x8b4b26));
  b.band(top, hole, wood(0xffc370));
  const paints = [
    0xce2736, 0xf36b10, 0xffcc0a, 0x34ad76, 0x127db8, 0x702597, 0xfffdf6,
  ];
  paints.forEach((paint, i) => {
    const t = 2.98 + i * 0.745;
    const x = 0.405 * cos(t),
      z = 0.297 * sin(t);
    b.egg([x, 0.053, z], [0.073, 0.04, 0.063], inlay(paint), 10);
    b.egg([x + 0.032, 0.05, z - 0.038], [0.037, 0.028, 0.04], inlay(paint), 7);
    b.egg(
      [x - 0.025, 0.079, z + 0.016],
      [0.018, 0.012, 0.015],
      glow(0xffdeac),
      5,
    );
  });
  for (const i of [-1, 1]) {
    b.local(
      pose([0.053, 0.108 + i * 0.044, -0.016], 0.9, 0, 0.92 + i * 0.199),
      () => {
        b.rod(
          [-0.63, 0, 0],
          [0.272, 0, 0],
          0.014,
          wood(i < 0 ? 0x441714 : 0x8d2926),
          12,
          0.024,
        );
        b.rod([0.26, 0, 0], [0.45, 0, 0], 0.027, gold, 12, 0.036);
        b.rod([0.45, 0, 0], [0.576, 0, 0], 0.036, 0xd37239, 14, 0.045);
        b.rod(
          [0.563, 0, 0],
          [0.661, 0, 0.019],
          0.045,
          inlay(i < 0 ? 0x168aa5 : 0xf02a25),
          14,
          0.004,
        );
      },
    );
  }
});

export const stand = mesh((b) => {
  b.drum(0, 0.49, 0.016, brass, 100);
  b.drum(0.016, 0.48, 0.013, ivory, 100);
  b.drum(0.029, 0.457, 0.122, wood(0x813626), 96);
  b.array(104, (_, t) => {
    b.rod(
      [cos(t) * 0.453, 0.028, sin(t) * 0.453],
      [cos(t) * 0.453, 0.152, sin(t) * 0.453],
      0.012,
      wood(0xc76032),
      8,
    );
  });
  b.drum(0.151, 0.47, 0.015, gold, 96);
  b.drum(0.166, 0.486, 0.024, stone(0xffebbd), 96);
  b.drum(0.19, 0.466, 0.006, 0xad2425, 96);
  b.ring(0.196, 0.46, 0.009, 0.004, gold, 96);
});

export const barrier = mesh((b) => {
  b.spin(
    [
      [0, 0],
      [0, 0.042],
      [0.006, 0.043],
      [0.01, 0.042],
      [0.016, 0.024],
      [0.026, 0.015],
      [0.043, 0.011],
      [0.056, 0.008],
      [0.22, 0.007],
      [0.224, 0.014],
      [0.235, 0.014],
      [0.24, 0.008],
    ],
    gold,
    28,
  );
  b.egg([0, 0.257, 0], [0.024, 0.025, 0.024], gold, 10);
});
export const cord = mesh((b) => {
  b.path(
    Array.from({ length: 35 }, (_, i) => [
      i / 34,
      0.232 - 0.09 * sin((i * PI) / 34),
      0,
    ]),
    0.011,
    0xb32636,
    9,
  );
});
export const light = mesh((b) => {
  b.drum(0.037, 0.004, 0.38, brass, 10);
  b.drum(0.028, 0.018, 0.015, gold, 20);
  b.spin(
    [
      [-0.038, 0.077],
      [-0.017, 0.074],
      [0.003, 0.063],
      [0.02, 0.041],
      [0.03, 0.015],
    ],
    0x203d42,
    30,
  );
  b.ring(-0.043, 0.077, 0.008, 0.006, gold, 36);
  b.drum(-0.044, 0.071, 0.005, glow(0xffe3a9), 32);
  b.egg([0, -0.047, 0], [0.026, 0.024, 0.026], glow(0xffefa3), 8);
});

export const fern = mesh((b) => {
  b.spin(
    [
      [0, 0.096],
      [0.019, 0.103],
      [0.046, 0.107],
      [0.155, 0.135],
      [0.217, 0.116],
      [0.22, 0.105],
    ],
    0x198779,
    42,
  );
  b.ring(0.012, 0.103, 0.014, 0.015, gold);
  b.ring(0.193, 0.128, 0.01, 0.013, gold);
  b.ring(0.21, 0.121, 0.013, 0.013, gold);
  b.drum(0.211, 0.11, 0.003, 0x3d151c);
  const leaves = [0x10796b, 0x309950, 0x79aa3b, 0x198a79, 0x125842];
  b.array(13, (index, t) => {
    const height = 0.19 + (0.21 * ((index * 7) % 13)) / 12;
    const spread = 0.14 + 0.16 * (1 - height / 0.4) + 0.008 * (index % 5);
    b.local(pose([0, 0.211, 0], 1, 0, t * 3), () => {
      const points = (n: number, z: number): M.V => {
        const f = n / 14,
          bulge = sin(PI * f) ** 0.72;
        const dip = n % 4 === 0 ? 0.84 : 1;
        return [
          0.02 + spread * f ** 1.65,
          height * (1.6 * f - 0.66 * f * f) + bulge * 0.016 * Math.abs(z),
          z * bulge * 0.058 * dip,
        ];
      };
      const spine = Array.from({ length: 15 }, (_, i) => points(i, 0));
      b.path(spine, 0.0025, 0xc1bf44, 5);
      for (const dir of [-1, 1]) {
        const edge = spine.map((_, i) => points(i, dir));
        b.band(
          spine,
          edge,
          leaves[(index + (dir === 1 ? 1 : 0)) % leaves.length]!,
          false,
        );
      }
    });
  });
});

export const wall = mesh((b) => {
  b.slab(0, -0.9, -0.68, 9, 2.5, 0.08, glow(0xcd8149), 0, 0);
  for (let i = -26; i <= 26; i++) {
    b.slab(
      i * 0.126,
      -0.45,
      -0.632,
      0.123,
      1.65,
      0.026,
      i % 2 === 0 ? glow(0xc57b48) : glow(0xd5864d),
      0.006,
      0.004,
    );
    b.slab(i * 0.126 - 0.059, -0.45, -0.611, 0.003, 1.65, 0.01, gold, 0.001);
  }
  for (const y of [-0.265, 0.624, 0.651])
    b.slab(0, y, -0.591, 9, 0.012, 0.036, gold);
});

export const arch = mesh((b) => {
  const curve = (radius: number, depth: number): M.V[] => [
    [-radius, -0.6, depth],
    ...Array.from({ length: 85 }, (_, i): M.V => [
      -cos((i * PI) / 84) * radius,
      0.108 + sin((i * PI) / 84) * 0.565,
      depth,
    ]),
    [radius, -0.6, depth],
  ];
  const exterior = curve(1, 0),
    inside = curve(0.916, 0.02);
  b.cap(curve(1, -0.05), glow(0x0b3738));
  b.band(exterior, inside, 0x865022, false);
  b.band(inside, curve(0.875, -0.03), gold, false);
  b.cap(curve(0.875, -0.03), glow(0x15565a));
  for (const r of [0.996, 0.98, 0.944, 0.889, 0.883])
    b.path(curve(r, 0.031), 0.004, gold, 7);
  b.array(64, (i) => {
    const a = (PI * i) / 63;
    b.egg(
      [cos(a) * 0.961, 0.108 + 0.565 * sin(a), 0.032],
      [0.005, 0.005, 0.005],
      gold,
      4,
    );
  });
  // Fan of narrow enamel ribs behind the central exhibit.
  for (let i = 0; i <= 22; i++) {
    const theta = (PI * i) / 22;
    const p: M.V = [0.857 * cos(theta), 0.1 + 0.55 * sin(theta), 0.015];
    b.rod([0, -0.255, 0.015], p, 0.0016, glow(0x5f8b73), 5);
  }
  for (const r of [0.692, 0.73, 0.855])
    b.path(curve(r, 0.025), 0.0025, glow(0x699481), 5);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      b.rod(
        [sign * (1 + i * 0.022), -0.58, 0.033],
        [sign * (1 + i * 0.022), 0.15, 0.033],
        0.012,
        metal(0xdf994c),
        8,
      );
  }
});
export const floor = mesh((b) => {
  b.slab(0, -0.04, 0, 8, 0.03, 5, 0x73402e);
  for (let j = -5; j < 14; j++)
    for (let i = -13; i < 14; i++) {
      const x = i * 0.23,
        y = j * 0.23;
      b.slab(
        x,
        -0.01,
        y,
        0.229,
        0.01,
        0.229,
        stone((i + j) % 2 === 0 ? 0xe9ad6d : 0xffda99),
        0,
        0.001,
      );
    }
});

// Auction props use the same lit brass, paper and velvet as the cases.
const letter = (closed: boolean) =>
  mesh((b) => {
    b.slab(0, -0.065, 0, 1, 0.075, 0.69, wood(0xb26531), 0.035, 0.018, gold);
    b.slab(0, 0.01, 0, 0.97, 0.03, 0.66, glow(0xd3a867), 0.022, 0.012);
    const lt: M.V = [-0.48, 0.052, -0.326],
      rt: M.V = [0.48, 0.052, -0.326];
    const lb: M.V = [-0.48, 0.052, 0.326],
      rb: M.V = [0.48, 0.052, 0.326];
    const peak: M.V = [0, 0.078, 0.084];
    b.tri(lb, rb, [0, 0.068, -0.013], glow(0xd7b275));
    b.tri(lt, rt, peak, glow(0xe6c186));
    b.path([lt, peak, rt], 0.007, brass, 5);
    if (closed) {
      b.drum(0.081, 0.17, 0.039, 0x95121d);
      b.ring(0.117, 0.173, 0.023, 0.019, gold);
    }
  });
const medal = (deed: boolean) =>
  mesh((b) => {
    for (const sign of [-1, 1])
      b.local(pose([0.16 * sign, 0, 0.28], 1, 0, 0.26 * sign), () => {
        b.relief(
          [
            [-0.112, -0.13],
            [0.112, -0.13],
            [0.116, 0.39],
            [0, 0.3],
            [-0.116, 0.39],
          ],
          -0.06,
          -0.014,
          0x9f2c27,
          0.008,
          gold,
        );
        b.rod([-0.078, -0.007, 0.03], [-0.079, -0.007, 0.34], 0.009, gold);
        b.rod([0.078, -0.007, 0.03], [0.079, -0.007, 0.34], 0.009, gold);
      });
    b.drum(0, 0.487, 0.041, brass, 54);
    b.ring(0.041, 0.49, 0.071, 0.055, gold, 58);
    b.drum(0.042, 0.435, 0.038, deed ? 0x197f72 : 0xec3b32, 52);
    b.ring(0.084, 0.381, 0.011, 0.012, gold, 54);
    b.array(36, (_, t) =>
      b.egg(
        [cos(t) * 0.444, 0.092, sin(t) * 0.444],
        [0.017, 0.014, 0.017],
        gold,
        4,
      ),
    );
  });
export const props: Record<string, M.Mesh> = {
  letter: letter(false),
  sealed: letter(true),
  deed: medal(true),
  sold: medal(false),
  stairs: mesh((b) => {
    for (let i = 0; i < 5; i++) {
      const h = 0.086 * (i + 1);
      b.slab(
        -0.394 + 0.197 * i,
        -0.078,
        0.23 - h / 2,
        0.197,
        0.12,
        h,
        wood(0xbc4529),
        0.006,
        0.018,
        brass,
      );
      b.slab(
        -0.394 + 0.197 * i,
        0.04,
        0.23 - h,
        0.19,
        0.034,
        0.019,
        gold,
        0.006,
      );
    }
    b.rod([-0.4, 0.068, 0.014], [0.326, 0.068, -0.313], 0.023, gold, 12);
    b.rod([0.32, 0.068, -0.31], [0.434, 0.068, -0.36], 0.084, gold, 12, 0);
  }),
  clock: mesh((b) => {
    b.drum(-0.04, 0.475, 0.08, wood(0x5e2015), 72);
    b.drum(0.024, 0.451, 0.027, glow(0x0e4245), 72);
    b.ring(0.02, 0.495, 0.071, 0.065, gold, 72);
    b.ring(0.056, 0.338, 0.013, 0.013, brass, 72);
    b.array(36, (_, t) =>
      b.rod(
        [cos(t) * 0.357, 0.055, sin(t) * 0.357],
        [cos(t) * 0.41, 0.055, sin(t) * 0.41],
        0.005,
        gold,
      ),
    );
  }),
  fixed: mesh((b) => {
    b.relief(
      [
        [-0.43, 0.34],
        [0.43, 0.34],
        [0.43, -0.15],
        [0.21, -0.38],
        [-0.21, -0.38],
        [-0.43, -0.15],
      ],
      -0.075,
      0.025,
      wood(0xc36822),
      0.034,
      gold,
      glow(0xe0a654),
    );
    b.local(pose([0, 0.034, -0.244]), () => {
      b.drum(0, 0.076, 0.016, dark);
      b.ring(0.01, 0.091, 0.023, 0.02, gold);
    });
    b.rod([0, 0.068, -0.24], [0, -0.013, -2], 0.017, brass);
    b.path(
      [
        [-0.2, 0.059, 0.038],
        [0.19, 0.059, 0.038],
      ],
      0.014,
      brass,
    );
    b.path(
      [
        [-0.15, 0.059, 0.16],
        [0.15, 0.059, 0.16],
      ],
      0.014,
      brass,
    );
  }),
  double: mesh((b) => {
    for (const sign of [-1, 1])
      b.local(
        pose([sign * 0.146, 0.045 * sign, sign * 0.06], 1, 0, sign * 0.14),
        () => {
          b.slab(
            0,
            0,
            0,
            0.662,
            0.065,
            0.649,
            wood(0xb34f2c),
            0.012,
            0.017,
            gold,
          );
          b.slab(
            0,
            0.065,
            0,
            0.602,
            0.017,
            0.59,
            glow(0xe7cc9a),
            0.008,
            0.01,
            brass,
          );
          b.slab(
            0,
            0.082,
            0,
            0.511,
            0.008,
            0.51,
            glow(sign === 1 ? 0x135453 : 0xa02c2e),
          );
        },
      );
  }),
};
