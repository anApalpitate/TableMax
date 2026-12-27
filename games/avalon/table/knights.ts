import { Miniature as M } from '@tablemax/web-host';
const { metal, wood, stone, inlay, glow, pose, mesh, cache, sin, cos } = M;
type Clay = M.Clay;
export const gilt = metal(0xffbc49),
  light = metal(0xffe398),
  bronze = metal(0x9f481b),
  silver = metal(0xd8ebfa),
  steel = metal(0x8493aa),
  ink = 0x161e36,
  cream = stone(0xfff4c9),
  mahogany = wood(0x803919);
export const enamel = [
  0x1f74ba, 0xd73c42, 0x19886b, 0x994ac2, 0xe98021, 0x477bcc, 0xcb3c70,
  0x326856, 0x5c4ca5, 0x00879b,
];

// Painted devices are seat colours, independent of hidden allegiances.
export function devices() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  for (let i = 0; i < 10; i++) {
    c.save();
    c.translate(((i % 4) + 0.5) * 256, (Math.floor(i / 4) + 0.5) * 256);
    c.fillStyle = '#fff0a8';
    c.strokeStyle = '#ffc059';
    c.lineWidth = 10;
    c.lineJoin = 'round';
    const path = new Path2D(
      [
        'M0 -102L27 -35 92 -20 41 22 57 88 0 53 -57 88 -41 22 -92 -20 -27 -35Z',
        'M-90 -66L-28 -6 0 -96 28 -6 90 -66 67 43 -67 43ZM-64 60H64V79H-64Z',
        'M0 -102 Q-73 -17 -14 28 Q-67 -70 -100 12 Q-56 -8 -31 32 H-68V52H-17 L0 92 17 52H68V32H31Q56 -8 100 12Q67 -70 14 28Q73 -17 0 -102',
        'M49 -89 A96 96 0 1 0 93 34 A74 74 0 0 1 49 -89 M52 -52L64 -22 96 -14 64 -6 52 24 40 -6 8 -14 40 -22Z',
        'M0 -104L29 -23 104 0 29 23 0 104 -29 23 -104 0 -29 -23Z',
        'M-93 -50 H-34V-102H34V-50H93V10H34V91H-34V10H-93Z',
        'M-90 -31 Q-101 -96 -35 -85L0 -50 35 -85Q101 -96 90 -31L0 81Z',
        'M0 -97L61 -26H30L82 40H22V83H-22V40H-82L-30 -26H-61Z',
        'M-93 31L0 -77 93 31 64 54 0 -21 -64 54Z M0 7L35 50 0 91 -35 50Z',
        'M0 -103L68 -16 39 -16 80 39 0 91 -80 39 -39 -16 -68 -16Z',
      ][i]!,
    );
    c.stroke(path);
    c.fill(path);
    c.restore();
  }
  return canvas;
}
function shield(b: Clay, index: number, c: number) {
  const shape: M.Point[] = [
    [-0.29, -0.27],
    [0, -0.34],
    [0.29, -0.27],
    [0.26, 0.06],
    [0.19, 0.22],
    [0, 0.36],
    [-0.19, 0.22],
    [-0.26, 0.06],
  ];
  b.relief(shape, 0, 0.08, bronze, 0.026, light, gilt);
  b.relief(
    shape.map(([x, z]) => [x * 0.87, z * 0.87]),
    0.081,
    0.097,
    inlay(c),
    0.01,
    light,
    inlay(c),
  );
  b.print(0.102, 0.44, 0.46, index, 4);
  for (const x of [-0.22, 0.22])
    b.egg([x, 0.11, -0.2], [0.024, 0.023, 0.024], light, 4);
}
function weapon(b: Clay, i: number, c: number) {
  const pole = i % 3 === 0;
  const y = pole ? 1.45 : 0.9;
  b.rod([0, 0.09, 0], [0, y, 0], 0.026, pole ? mahogany : bronze, 9);
  b.rod([0, y - 0.16, 0], [0, y - 0.12, 0], 0.04, gilt);
  b.rod([0, y - 0.46, 0], [0, y - 0.36, 0], 0.039, gilt);
  if (pole) {
    b.rod([0, y, 0], [0, y + 0.09, 0], 0.032, gilt, 5, 0.078);
    b.rod([0, y + 0.09, 0], [0, y + 0.33, 0], 0.078, silver, 5, 0.001);
    b.quad(
      [0, y - 0.02, 0],
      [0, y - 0.27, 0],
      [0.18, y - 0.29, 0.05],
      [0.18, y - 0.03, 0.05],
      c,
    );
    b.tri(
      [0.18, y - 0.03, 0.05],
      [0.18, y - 0.29, 0.05],
      [0.47, y - 0.04, -0.01],
      c,
    );
    b.rod([0, y - 0.02, 0], [0.18, y - 0.03, 0.05], 0.013, light);
  } else if (i % 3 === 1) {
    b.rod([0, y - 0.19, 0], [0, y + 0.44, 0], 0.034, bronze);
    b.egg([0, y + 0.48, 0], [0.062, 0.084, 0.062], gilt, 5);
    for (const side of [-1, 1]) {
      const x = side * 0.177;
      b.quad(
        [0, y + 0.16, 0],
        [x, y + 0.05, 0],
        [x, y + 0.51, 0],
        [0, y + 0.34, 0],
        steel,
      );
      b.tri(
        [x, y + 0.05, 0],
        [x, y + 0.51, 0],
        [x * 1.51, y + 0.29, 0.01],
        silver,
      );
      b.rod([0, y + 0.27, 0], [x, y + 0.27, 0], 0.03, gilt, 6, 0.016);
    }
  } else {
    b.rod([-0.13, y - 0.17, 0], [0.13, y - 0.17, 0], 0.035, gilt);
    b.rod([0, y - 0.18, 0], [0, y + 0.32, 0], 0.072, silver, 4, 0.054);
    b.rod([0, y + 0.32, 0], [0, y + 0.49, 0], 0.054, silver, 4, 0.001);
    b.rod([0, y - 0.15, 0.07], [0, y + 0.27, 0.054], 0.007, steel, 4);
    b.egg([0, y - 0.16, 0.06], [0.043, 0.051, 0.032], inlay(c), 4);
  }
}
export const knight = cache((i: number) =>
  mesh((b) => {
    const c = enamel[i]!;
    b.drum(0, 0.45, 0.055, mahogany, 28, 0.475);
    b.ring(0.046, 0.48, 0.046, 0.052, gilt, 28);
    b.drum(0.073, 0.441, 0.043, inlay(c), 28, 0.409);
    b.ring(0.11, 0.405, 0.018, 0.019, light, 28);
    b.spin(
      [
        [0.15, 0.384],
        [0.4, 0.365],
        [0.72, 0.24],
        [0.78, 0.22],
      ],
      c,
      12,
    );
    b.spin(
      [
        [0.16, 0.39],
        [0.2, 0.387],
      ],
      gilt,
      12,
    );
    for (const sign of [-1, 1]) {
      const x = 0.145 * sign;
      b.egg([x, 0.191, 0.188], [0.144, 0.094, 0.178], steel, 5);
      b.rod([x, 0.236, 0.11], [x, 0.373, 0.08], 0.117, steel, 8, 0.093);
      b.rod([x, 0.32, 0.08], [x, 0.377, 0.08], 0.119, gilt, 10);
      b.rod([x * 2, 0.605, 0.03], [x * 2.62, 0.46, 0.18], 0.107, steel);
      b.egg([x * 2.6, 0.46, 0.18], [0.116, 0.1, 0.099], bronze, 5);
      b.local(pose([x * 2, 0.589, 0], 1, 0.14, 0, -0.36 * sign), () => {
        b.drum(0, 0.168, 0.068, gilt, 12, 0.174);
        b.egg([0, 0.059, 0], [0.168, 0.146, 0.17], silver, 5);
      });
    }
    b.spin(
      [
        [0.336, 0.27],
        [0.492, 0.272],
        [0.689, 0.314],
        [0.77, 0.19],
      ],
      silver,
      16,
    );
    b.ring(0.366, 0.283, 0.022, 0.064, bronze, 16);
    b.ring(0.674, 0.318, 0.05, 0.038, gilt, 16);
    b.egg([0, 0.491, 0.252], [0.076, 0.098, 0.05], inlay(c), 5);
    // Closed sallet with a separate brow, cheek plates, visor and etched breathing slits.
    b.local(pose([0, 0.741, 0], 1, -0.19, 0), () => {
      b.spin(
        [
          [0, 0.205],
          [0.067, 0.307],
          [0.176, 0.354],
          [0.328, 0.354],
          [0.417, 0.34],
          [0.52, 0.28],
          [0.584, 0.171],
          [0.608, 0],
        ],
        [steel, silver, ink, steel, silver, silver, steel],
        24,
      );
      b.ring(0.004, 0.289, 0.033, 0.048, gilt, 24);
      b.ring(0.315, 0.372, 0.043, 0.042, light, 24);
      b.ring(0.166, 0.363, 0.032, 0.022, gilt, 24);
      b.rod([0, 0.046, 0.31], [0, 0.35, 0.367], 0.022, gilt, 6, 0.045);
      b.rod([0, 0.354, 0.354], [0, 0.564, 0.19], 0.047, gilt, 6, 0.026);
      b.rod([0, 0.562, 0.187], [0, 0.608, 0], 0.028, gilt, 6);
      for (const s of [-1, 1]) {
        b.egg(
          [s * 0.126, 0.248, 0.333],
          [0.043, 0.053, 0.032],
          glow(0xffce6a),
          5,
        );
        b.egg([s * 0.344, 0.288, 0], [0.055, 0.084, 0.095], gilt, 6);
        b.egg([s * 0.395, 0.288, 0], [0.021, 0.049, 0.047], inlay(c), 5);
        for (let j = 0; j < 3; j++) {
          const a = (0.23 + j * 0.166) * s;
          b.rod(
            [0.332 * sin(a), 0.112, 0.332 * cos(a)],
            [0.363 * sin(a), 0.156, 0.363 * cos(a)],
            0.011,
            ink,
            5,
          );
        }
      }
    });
    b.local(pose([-0.213, 0.48, 0.266], 1, 1.17, -0.22, -0.1), () =>
      shield(b, i, c),
    );
    b.local(pose([0.312, 0.03, 0.252], 1, 0, 0, -0.148), () => weapon(b, i, c));
  }),
);
export const plume = cache((i: number) =>
  mesh((b) => {
    const c = enamel[i]!;
    b.drum(1.29, 0.089, 0.092, gilt, 12, 0.115);
    const sign = i % 2 === 0 ? -1 : 1;
    for (let k = 0; k < 3; k++) {
      b.local(
        pose(
          [0, 1.36, -0.115 + k * 0.043],
          1,
          -0.24 - k * 0.15,
          0,
          sign * (0.65 - 0.255 * k),
        ),
        () => {
          b.rod([0, 0, 0], [0, 0.195, 0], 0.038, c, 8, 0.087);
          b.egg(
            [0, 0.204, -0.025],
            [0.076, 0.139, 0.081],
            k === 1 ? light : c,
            6,
          );
          b.rod(
            [0, 0.3, -0.03],
            [0, 0.356, -0.14],
            0.055,
            k === 1 ? light : c,
            7,
            0.016,
          );
        },
      );
    }
  }),
);
export const crown = mesh((b) => {
  b.drum(1.24, 0.245, 0.15, inlay(0xce2535), 18, 0.22);
  b.ring(1.25, 0.28, 0.044, 0.093, gilt, 24);
  b.array(9, (_, a) => {
    b.local(pose([sin(a) * 0.244, 1.28, cos(a) * 0.244], 1, 0, a), () => {
      b.tri([-0.105, 0, 0], [0.105, 0, 0], [0, 0.25, 0.062], gilt);
      b.egg([0, 0.22, 0.055], [0.036, 0.041, 0.036], light, 4);
      b.egg([0, 0.049, 0.036], [0.037, 0.05, 0.032], inlay(0xec2430), 5);
    });
  });
});
export const raised = mesh((b) => {
  b.ring(0.004, 0.601, 0.086, 0.072, gilt, 36);
  b.ring(0.05, 0.558, 0.046, 0.054, glow(0xffd353), 36);
  b.array(16, (_, a) =>
    b.tri(
      [0.545 * sin(a - 0.08), 0.069, 0.545 * cos(a - 0.08)],
      [0.545 * sin(a + 0.08), 0.069, 0.545 * cos(a + 0.08)],
      [0.68 * sin(a), 0.04, 0.68 * cos(a)],
      light,
    ),
  );
});
export const scroll = mesh((b) => {
  for (const sign of [-1, 1]) {
    b.rod(
      [0, 0.414, 0.381],
      [sign * 0.315, 0.414 + sign * 0.053, 0.385],
      0.103,
      cream,
      10,
    );
    b.rod(
      [sign * 0.265, 0.414 + sign * 0.043, 0.385],
      [sign * 0.294, 0.414 + sign * 0.05, 0.385],
      0.108,
      gilt,
      10,
    );
  }
  b.rod([0, 0.412, 0.413], [0, 0.445, 0.558], 0.13, inlay(0xd52625), 12);
  b.rod([0, 0.446, 0.558], [0, 0.449, 0.565], 0.072, gilt, 4);
});
export const party = mesh((b) => {
  for (const s of [-1, 1]) {
    b.rod([s * 0.38, 0.014, -0.26], [s * 0.57, 1.21, -0.35], 0.02, gilt);
    b.egg([s * 0.57, 1.237, -0.35], [0.057, 0.071, 0.057], light, 5);
    b.quad(
      [s * 0.568, 1.18, -0.35],
      [s * 0.523, 0.894, -0.35],
      [s * 0.83, 0.972, -0.31],
      [s * 0.838, 1.231, -0.31],
      0xffb833,
    );
    b.tri(
      [s * 0.816, 1.225, -0.31],
      [s * 0.802, 0.97, -0.31],
      [s * 1.02, 1.131, -0.37],
      0xffd760,
    );
    b.tri(
      [s * 0.62, 1.064, -0.314],
      [s * 0.72, 1.15, -0.278],
      [s * 0.73, 1.035, -0.274],
      0xb73922,
    );
  }
});
