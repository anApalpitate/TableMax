import { Miniature as M } from '@tablemax/web-host';
const { metal, wood, stone, inlay, glow, pose, mesh, cache, sin, cos } = M;
type Clay = M.Clay;
export const gilt = metal(0xb77b37),
  light = metal(0xe3bc77),
  bronze = metal(0x643218),
  silver = metal(0xc6c4ad),
  steel = metal(0x737976),
  ink = 0x161e36,
  cream = stone(0xfff4c9),
  mahogany = wood(0x803919);
export const enamel = [
  0x123945, 0x801d2e, 0x14463a, 0x412d45, 0x7a4917, 0x203956, 0x7a3230,
  0x26492f, 0x46354b, 0x29443f,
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
    // Heraldic bearings belong to the seat, never the secret role.
    b.spin(
      [
        [0.12, 0.36],
        [0.2, 0.31],
        [0.22, 0.18],
        [0.25, 0.16],
        [0.44, 0.12],
        [1.04, 0.072],
      ],
      [bronze, gilt, mahogany, bronze, mahogany],
      32,
    );
    for (const side of [-1, 1]) {
      b.local(pose([side * 0.16, 0.095, -0.11], 0.91, 0, 0, -side * 0.31), () =>
        weapon(b, (i + Number(side > 0)) % 3, c),
      );
      b.rod(
        [side * 0.22, 0.15, 0.06],
        [side * 0.37, 0.69, 0.11],
        0.025,
        bronze,
        12,
      );
      b.egg([side * 0.37, 0.69, 0.11], [0.052, 0.07, 0.05], light, 8);
    }
    b.local(pose([0, 0.8, 0.18], 1.39, 1.15, 0), () => shield(b, i, c));
    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const y = 0.39 + j * 0.099;
        const x = side * (0.37 + 0.1 * Math.sin(j * 0.55));
        b.rod(
          [x, y, 0.12],
          [x + side * 0.066, y + 0.1, 0.1],
          0.019,
          gilt,
          6,
          0.003,
        );
        b.rod(
          [x, y, 0.12],
          [x - side * 0.031, y + 0.115, 0.12],
          0.022,
          light,
          7,
          0.002,
        );
      }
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
