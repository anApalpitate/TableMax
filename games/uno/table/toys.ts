import { Miniature as K } from '@tablemax/web-host';
import { COLORS, type Card } from '../types';
import { pigment, seatColors, stamp } from './paint';

const { mesh, pose, metal, wood, inlay, stone, glow, PI, sin, cos } = K;
const brass = metal(0xd89339),
  gold = metal(0xffcc72),
  ivory = 0xfff3cf,
  rubber = 0x121c29,
  chrome = metal(0xd9eded),
  jade = 0x086b64,
  red = 0xd63938;

export const table = mesh((b) => {
  b.slab(0, -0.08, 0, 4, 0.06, 4, wood(0xab622f), 0.14, 0.01);
  b.slab(0, -0.025, 0, 3.85, 0.025, 3.89, stone(0x107971), 0.12, 0.005);
});
export const sheet = K.cache((index: number) =>
  mesh((b) => {
    b.slab(0, -0.03, 0, 1, 0.03, 1.38, 0xffedd0, 0.078, 0.012, ivory);
    b.print(0.001, 1, 1.375, index);
  }),
);
export const halo = mesh((b) => {
  b.slab(0, -0.114, 0, 1.139, 0.061, 1.512, brass, 0.11, 0.02, gold);
  b.slab(0, -0.05, 0, 1.106, 0.028, 1.485, glow(0xffed6a), 0.105, 0.011);
});
export const stack = K.cache((layers: number) =>
  mesh((b) => {
    for (let i = 0; i < layers; i++) {
      b.local(
        pose([0, (i - layers) * 0.037, 0], 1, 0, 0.022 * sin(i * 35)),
        () => {
          b.slab(
            0,
            0,
            0,
            1,
            0.036,
            1.384,
            i % 2 ? 0xffefcb : 0xb0a38a,
            0.078,
            0.006,
          );
        },
      );
    }
  }),
);
export const face = (card: Card | null) => sheet(stamp(card));
export const axle = mesh((b) => {
  b.spin(
    [
      [-0.16, 0.93],
      [-0.105, 0.999],
      [-0.048, 0.999],
      [-0.034, 0.98],
      [-0.025, 0.975],
      [0, 0.975],
      [0.025, 0.957],
      [0.032, 0.938],
    ],
    [wood(0x9b4f28), wood(0xc37840), brass, 0x743616, brass, gold, jade],
    80,
  );
  b.drum(0.025, 0.954, 0.03, 0x12394d, 80);
  b.ring(0.057, 0.916, 0.009, 0.007, brass, 72);
  b.ring(0.058, 0.475, 0.017, 0.009, gold, 64);
  b.array(60, (i, t) => {
    b.local(pose([0.87 * sin(t), 0.053, 0.87 * cos(t)], 1, 0, t), () => {
      b.slab(
        0,
        0,
        0,
        i % 5 ? 0.011 : 0.027,
        0.01,
        i % 5 ? 0.032 : 0.057,
        i % 5 ? ivory : gold,
        0.003,
        0.002,
      );
    });
  });
  b.drum(0.056, 0.464, 0.027, 0x0e695d, 64);
});
export const knob = K.cache((i: number) =>
  mesh((b) => {
    const paint = pigment(COLORS[i]!);
    b.spin(
      [
        [-0.14, 0.51],
        [-0.098, 0.537],
        [-0.04, 0.524],
        [0, 0.498],
        [0.02, 0.455],
        [0.066, 0.458],
        [0.108, 0.452],
        [0.134, 0.415],
      ],
      [rubber, brass, gold, 0x263338, paint, inlay(paint), paint],
      36,
    );
    b.array(36, (_, a) =>
      b.rod(
        [0.445 * sin(a), 0.026, 0.445 * cos(a)],
        [0.444 * sin(a), 0.102, 0.444 * cos(a)],
        0.012,
        paint,
        5,
      ),
    );
    b.drum(0.121, 0.42, 0.015, paint, 48);
    b.ring(0.138, 0.354, 0.012, 0.008, glow(i === 1 ? 0xffe466 : 0xffebbd), 44);
  }),
);
export const colorBase = K.cache((value: number) =>
  mesh((b) => {
    b.slab(0, -0.24, 0, 1.26, 0.103, 1.604, wood(0x703526), 0.185, 0.034);
    b.slab(0, -0.147, 0, 1.25, 0.09, 1.597, brass, 0.18, 0.022, gold);
    b.slab(0, -0.076, 0, 1.199, 0.076, 1.542, inlay(value), 0.14, 0.012);
    b.slab(0, -0.013, 0, 1.168, 0.012, 1.519, value, 0.112, 0.005);
  }),
);
export const raceCar = K.cache((seat: number) =>
  mesh((b) => {
    const c = inlay(seatColors[seat % seatColors.length]!);
    b.slab(0, 0.063, 0, 0.98, 0.147, 0.467, rubber, 0.129, 0.032);
    b.slab(0, 0.144, 0, 1.085, 0.172, 0.522, c, 0.125, 0.032);
    b.egg([0.318, 0.244, 0], [0.232, 0.097, 0.234], c, 8);
    b.slab(0.293, 0.305, 0, 0.363, 0.025, 0.11, ivory, 0.02, 0.007);
    for (const side of [-1, 1]) {
      b.rod(
        [-0.41, 0.202, 0.259 * side],
        [0.33, 0.202, 0.259 * side],
        0.024,
        chrome,
        8,
      );
      for (const x of [-0.315, 0.325]) {
        const z = side * 0.248;
        b.rod([x, 0.134, z - 0.071], [x, 0.134, z + 0.071], 0.158, rubber, 20);
        b.rod([x, 0.134, z - 0.077], [x, 0.134, z + 0.077], 0.097, chrome, 20);
        b.rod([x, 0.134, z - 0.088], [x, 0.134, z + 0.088], 0.058, c, 18);
      }
      b.egg(
        [0.497, 0.239, 0.126 * side],
        [0.058, 0.062, 0.069],
        glow(0xffe8a4),
        6,
      );
      b.rod(
        [-0.43, 0.267, 0.171 * side],
        [-0.47, 0.389, 0.171 * side],
        0.028,
        rubber,
        9,
      );
      b.rod(
        [-0.485, 0.245, 0.189 * side],
        [-0.54, 0.232, 0.192 * side],
        0.043,
        chrome,
        9,
      );
    }
    b.slab(-0.458, 0.365, 0, 0.138, 0.061, 0.66, c, 0.016, 0.009);
    b.slab(-0.453, 0.426, 0, 0.133, 0.007, 0.127, ivory, 0.004, 0.002);
    b.egg([-0.065, 0.303, 0], [0.223, 0.115, 0.221], rubber);
    b.egg([-0.099, 0.408, 0], [0.161, 0.169, 0.169], ivory, 10);
    b.egg([-0.012, 0.443, 0], [0.106, 0.073, 0.171], 0x153951, 10);
    b.slab(-0.145, 0.564, 0, 0.112, 0.008, 0.055, c, 0.014, 0.003);
    b.slab(0.503, 0.139, 0, 0.103, 0.055, 0.688, chrome, 0.026, 0.007);
  }),
);
export const arrow = mesh((b) => {
  for (const s of [-1, 1])
    b.local(pose([-0.05, 0, s * 0.148], 1, 0, s * 0.654), () =>
      b.slab(0, 0, 0, 0.61, 0.067, 0.117, glow(0xffe3a0), 0.033, 0.01),
    );
});
export const stripe = mesh((b) =>
  b.slab(0, 0, 0, 1, 0.054, 0.124, ivory, 0.038, 0.014),
);
export const tallChest = mesh((b) => {
  b.drum(0.006, 0.42, 0.049, wood(0xb5682e));
  b.drum(0.053, 0.405, 0.074, brass);
  b.drum(0.127, 0.36, 0.058, rubber);
  b.drum(0.183, 0.297, 0.08, gold);
  b.drum(0.205, 0.127, 0.195, gold);
  b.spin(
    [
      [0.373, 0.16],
      [0.423, 0.202],
      [0.52, 0.316],
      [0.67, 0.4],
      [0.88, 0.47],
      [0.927, 0.47],
      [0.938, 0.412],
      [0.79, 0.384],
      [0.599, 0.285],
      [0.431, 0.122],
    ],
    [brass, brass, metal(0xfdb84a), gold, brass, gold, brass, brass, 0x996020],
    46,
  );
  for (const sign of [-1, 1]) {
    const handle = Array.from({ length: 16 }, (_, i): K.V => {
      const v = (i / 15) * PI;
      return [sign * (0.298 + 0.272 * sin(v)), 0.656 + 0.192 * cos(v), 0];
    });
    b.path(handle, 0.047, gold, 8);
  }
  b.egg([0, 0.703, 0.395], [0.122, 0.123, 0.05], red, 7);
});
export const lamps = mesh((b) => {
  b.slab(0, 0, 0, 1, 0.145, 0.339, brass, 0.084, 0.025);
  b.slab(0, 0.131, 0, 0.971, 0.055, 0.3, 0x213245, 0.081, 0.018);
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 0.316;
    b.egg([x, 0.193, 0], [0.131, 0.075, 0.131], rubber, 8);
    b.egg(
      [x, 0.225, 0],
      [0.102, 0.072, 0.102],
      glow([0xff4935, 0xffc232, 0x5fe9ad][j]!),
      8,
    );
  }
});
export const pins = mesh((b) => {
  b.drum(0, 0.5, 0.13, metal(0xf0b369), 20);
  b.drum(0.13, 0.434, 0.099, brass, 20);
  b.slab(0, 0.229, 0, 0.547, 0.01, 0.096, 0x734127, 0.02, 0);
});
