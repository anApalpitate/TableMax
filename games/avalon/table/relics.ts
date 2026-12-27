import { Miniature as M } from '@tablemax/web-host';
import {
  bronze,
  gilt,
  light,
  silver,
  steel,
  ink,
  cream,
  mahogany,
} from './knights';
import type { Phase } from '../types';
const { mesh, cache, pose, stone, glow, wood, inlay, sin, cos } = M;
const ruby = inlay(0xd32634),
  sapphire = inlay(0x1d76c5);
type Clay = M.Clay;

function sword(b: Clay) {
  b.rod([0, 0.94, 0], [0, -0.76, 0], 0.105, silver, 4, 0.074);
  b.rod([0, -0.76, 0], [0, -1.04, 0], 0.074, silver, 4, 0.001);
  b.rod([0, 0.79, 0.099], [0, -0.736, 0.075], 0.012, steel);
  b.rod([0, 0.975, 0], [0, 1.544, 0], 0.062, ink, 12);
  for (let i = 0; i < 6; i++)
    b.rod([0, 1.036 + 0.08 * i, 0], [0, 1.065 + 0.08 * i, 0], 0.066, gilt, 12);
  b.rod([0, 1.53, 0], [0, 1.612, 0], 0.084, gilt);
  b.egg([0, 1.624, 0], [0.097, 0.132, 0.092], sapphire, 6);
  for (const s of [-1, 1]) {
    b.rod([0, 0.938, 0], [s * 0.392, 0.895, 0], 0.093, gilt, 10, 0.04);
    b.rod([s * 0.392, 0.895, 0], [s * 0.503, 1.028, 0], 0.049, gilt, 9, 0.037);
    b.egg([s * 0.51, 1.04, 0], [0.057, 0.069, 0.057], light, 5);
  }
  b.egg([0, 0.94, 0.1], [0.165, 0.153, 0.079], gilt, 6);
  b.egg([0, 0.946, 0.163], [0.092, 0.115, 0.05], ruby, 5);
}
function grail(b: Clay) {
  b.spin(
    [
      [0, 0],
      [0, 0.426],
      [0.09, 0.425],
      [0.193, 0.23],
      [0.22, 0.11],
      [0.52, 0.071],
      [0.76, 0.11],
      [0.823, 0.314],
      [0.994, 0.528],
      [1.263, 0.638],
      [1.329, 0.652],
      [1.33, 0.591],
      [1.054, 0.455],
      [0.992, 0],
    ],
    [
      bronze,
      gilt,
      light,
      gilt,
      gilt,
      light,
      gilt,
      gilt,
      gilt,
      light,
      light,
      bronze,
      bronze,
    ],
    24,
  );
  b.ring(0.263, 0.135, 0.063, 0.087, gilt, 18);
  b.egg([0, 0.518, 0], [0.179, 0.175, 0.181], sapphire, 7);
  b.ring(0.518, 0.191, 0.036, 0.069, gilt, 20);
  b.ring(1.19, 0.659, 0.072, 0.052, gilt);
  b.ring(1.296, 0.681, 0.076, 0.072, light);
  b.drum(1.232, 0.591, 0.024, ruby);
  b.array(12, (i, a) =>
    b.egg(
      [0.564 * sin(a), 1.083, 0.564 * cos(a)],
      [0.086, 0.106, 0.086],
      i % 2 ? ruby : sapphire,
      5,
    ),
  );
  for (const sign of [-1, 1])
    b.path(
      Array.from({ length: 17 }, (_, i) => {
        const a = (i / 16) * 3.96 - 1.81;
        return [
          sign * (0.503 + 0.329 * cos(a)),
          0.974 + 0.275 * sin(a),
          0,
        ] as M.V;
      }),
      0.052,
      gilt,
    );
}
function banner(b: Clay, h: number, c: number) {
  b.rod([0, h, 0], [0, h + 0.56, 0], 0.018, gilt);
  b.quad(
    [0, h + 0.49, 0],
    [0, h + 0.25, 0],
    [0.185, h + 0.26, 0.094],
    [0.185, h + 0.512, 0.094],
    c,
  );
  b.tri(
    [0.185, h + 0.512, 0.094],
    [0.185, h + 0.26, 0.094],
    [0.53, h + 0.411, -0.03],
    c,
  );
  b.egg([0, h + 0.57, 0], [0.049, 0.054, 0.047], gilt, 4);
}
function tower(b: Clay, h: number, paint: number, flag = false) {
  b.drum(0, 0.248, h, cream, 16, 0.196);
  b.drum(h - 0.108, 0.246, 0.126, stone(0xd59668), 16, 0.27);
  b.drum(h, 0.324, 0.568, paint, 16, 0.026);
  b.ring(h, 0.334, 0.054, 0.041, gilt, 16);
  b.ring(h * 0.3, 0.248, 0.033, 0.05, stone(0xde9061), 16);
  b.array(6, (_, a) =>
    b.local(pose([sin(a) * 0.209, h - 0.314, cos(a) * 0.209], 1, 0, a), () => {
      b.slab(0, 0, 0, 0.079, 0.157, 0.031, ink, 0.008);
      b.egg([0, 0.156, 0], [0.04, 0.054, 0.021], ink, 4);
    }),
  );
  if (flag) banner(b, h + 0.54, 0xe32c38);
  else b.egg([0, h + 0.573, 0], [0.045, 0.06, 0.045], gilt, 4);
}
function pine(b: Clay, c: number) {
  b.drum(0, 0.041, 0.21, mahogany, 7);
  for (let j = 0; j < 3; j++)
    b.drum(
      0.123 + j * 0.147,
      0.22 - j * 0.039,
      0.351,
      j === 1 ? 0x559c46 : c,
      8,
      0.009,
    );
}
function oak(b: Clay) {
  b.rod([0, 0, 0], [0, 1.12, 0], 0.213, mahogany, 8, 0.092);
  b.array(7, (i, a) => {
    const x = sin(a),
      z = cos(a);
    b.rod(
      [0, 0.46, 0],
      [x * 0.48, 1.02, z * 0.48],
      0.112,
      wood(0xad5621),
      6,
      0.04,
    );
    b.rod([0, 0.331, 0], [x * 0.43, 0, z * 0.43], 0.111, mahogany, 6, 0.042);
    b.egg(
      [x * 0.49, 1.12 + (i % 2) * 0.164, z * 0.49],
      [0.352, 0.36, 0.353],
      i % 2 ? 0xf3ad31 : 0xf17a25,
      5,
    );
    b.egg(
      [x * 0.61, 0.96 + (i % 2) * 0.164, z * 0.61],
      [0.111, 0.127, 0.111],
      ruby,
      4,
    );
  });
  b.egg([0, 1.48, 0], [0.59, 0.53, 0.548], 0xffc73c, 6);
}
function mill(b: Clay) {
  b.drum(0, 0.469, 1.121, cream, 16, 0.321);
  b.drum(1.09, 0.438, 0.49, 0xc8372a, 16, 0.05);
  b.ring(0.254, 0.479, 0.067, 0.074, wood(0xab4820));
  b.slab(0, 0, 0.434, 0.261, 0.364, 0.063, mahogany);
  b.rod([0, 1, 0], [0, 1, 0.54], 0.078, gilt);
  for (let i = 0; i < 4; i++) {
    b.local(pose([0, 1, 0.476], 1, 0, 0, (Math.PI * i) / 2 + 0.53), () => {
      b.rod([0, 0, 0], [0, 0.86, 0], 0.025, mahogany);
      b.quad(
        [0, 0.238, 0],
        [0, 0.822, 0],
        [-0.19, 0.822, 0.05],
        [-0.153, 0.238, 0.05],
        0xfff4b4,
      );
      for (let j = 0; j < 4; j++)
        b.rod(
          [0, 0.253 + j * 0.192, 0],
          [-0.175, 0.253 + j * 0.192, 0.05],
          0.012,
          mahogany,
        );
    });
  }
  b.egg([0, 1, 0.565], [0.108, 0.12, 0.09], gilt, 5);
}
export const island = cache((i: number) =>
  mesh((b) => {
    const rock = stone(0xddbe8d);
    b.spin(
      [
        [-0.33, 0.91],
        [0.057, 1.188],
        [0.175, 1.13],
        [0.254, 1.015],
        [0.283, 0.79],
        [0.283, 0],
      ],
      [rock, stone(0xffdd9f), 0xa5ce52, 0xb6dd5c, 0xbee476],
      18,
    );
    b.array(14, (j, a) => {
      const r = 1.12 + (j % 2) * 0.03;
      b.egg(
        [sin(a) * r, 0.085, cos(a) * r],
        [0.093 + (j % 3) * 0.046, 0.1 + (j % 4) * 0.03, 0.15],
        j % 2 ? rock : cream,
        4,
      );
    });
    b.array(6, (j, a) => {
      if (j === 0 || j === 3) return;
      b.local(
        pose(
          [sin(a) * 0.922, 0.221, cos(a) * 0.691],
          0.78 + ((j + i) % 3) * 0.22,
        ),
        () => pine(b, j % 2 ? 0x237a53 : 0x72c751),
      );
    });
    b.local(pose([0, 0.274, 0], 1, 0, 0.21), () => {
      if (i === 1) oak(b);
      else if (i === 2) mill(b);
      else if (i === 4) {
        b.drum(0, 0.676, 0.16, cream, 10, 0.626);
        b.drum(0.158, 0.55, 0.13, cream, 10, 0.484);
        b.local(pose([0, 0.286, 0], 1.107), () => grail(b));
      } else {
        const roof = i === 0 ? 0x2457ac : 0xb62f3e;
        b.local(pose([0, 0, -0.193], 1.08), () => tower(b, 1.19, roof, true));
        b.slab(0, 0, 0.217, 0.99, 0.641, 0.473, cream, 0.025, 0.04);
        b.slab(0, 0, 0.458, 0.293, 0.353, 0.05, mahogany);
        b.egg([0, 0.334, 0.455], [0.15, 0.165, 0.036], mahogany, 5);
        for (const s of [-1, 1]) {
          b.local(pose([s * 0.425, 0, 0.358], i === 0 ? 0.848 : 1), () =>
            tower(b, 0.819, roof),
          );
          if (i === 3)
            b.local(pose([s * 0.501, 0, -0.382], 0.813), () =>
              tower(b, 1.08, roof),
            );
        }
      }
    });
  }),
);
export const crossing = mesh((b) => {
  for (let i = 0; i < 14; i++) {
    const x = (i + 0.5) / 14 - 0.5,
      y = 0.188 + 0.12 * cos(Math.PI * x);
    b.slab(
      x,
      y,
      0,
      0.07,
      0.099,
      0.351,
      wood(i % 2 ? 0xc57231 : 0xe19546),
      0,
      0.006,
    );
    if (i % 3 === 0)
      for (const s of [-1, 1])
        b.slab(x, -0.116, 0.159 * s, 0.034, 0.59, 0.038, mahogany, 0);
    if (i > 0)
      for (const s of [-1, 1])
        b.rod(
          [x - 1 / 14, 0.32 + 0.12 * cos(Math.PI * (x - 1 / 14)), s * 0.17],
          [x, 0.32 + 0.12 * cos(Math.PI * x), s * 0.17],
          0.019,
          gilt,
        );
  }
});
export const relic = cache((phase: Phase) =>
  mesh((b) => {
    if (phase === 'quest' || phase === 'ended') {
      b.local(pose([0, -0.751, 0], 1, 0.313, -0.142), () => grail(b));
    } else if (phase === 'team' || phase === 'assassinate') {
      b.local(
        pose(
          [0, phase === 'team' ? -0.596 : -0.294, 0],
          phase === 'team' ? 0.825 : 0.746,
          0.149,
          -0.179,
          phase === 'team' ? -0.173 : -0.695,
        ),
        () => sword(b),
      );
      if (phase === 'team') {
        b.egg([0, -0.747, 0], [0.755, 0.431, 0.486], stone(0xa1a5b1), 5);
        b.egg(
          [-0.422, -0.826, 0.243],
          [0.311, 0.228, 0.254],
          stone(0xc4ced0),
          5,
        );
        b.egg(
          [0.423, -0.795, 0.223],
          [0.261, 0.248, 0.174],
          stone(0x7f96ab),
          5,
        );
      }
    } else if (phase === 'discussion') {
      b.local(pose([-0.68, -0.411, 0], 1, 0.119, 0, -0.99), () => {
        b.spin(
          [
            [0, 0.089],
            [0.086, 0.129],
            [0.16, 0.069],
            [0.526, 0.108],
            [0.612, 0.135],
            [0.91, 0.173],
            [1.16, 0.284],
            [1.266, 0.436],
            [1.371, 0.49],
            [1.411, 0.433],
            [1.238, 0.266],
            [1.172, 0],
          ],
          [
            gilt,
            gilt,
            light,
            bronze,
            gilt,
            gilt,
            gilt,
            gilt,
            light,
            bronze,
            bronze,
          ],
          18,
        );
        b.ring(0.41, 0.131, 0.04, 0.094, ruby);
        b.ring(1.298, 0.501, 0.05, 0.056, light);
        b.path(
          [
            [0.161, 0.98, 0],
            [0.441, 0.82, 0],
            [0.421, 0.479, 0],
            [0.084, 0.419, 0],
          ],
          0.044,
          gilt,
        );
      });
    } else {
      b.local(pose([0, -0.041, 0], 1, 0.192, 0, -0.228), () => {
        b.slab(0, -0.542, 0, 1.563, 1.174, 0.102, cream, 0.046, 0.013);
        for (const s of [-1, 1]) {
          b.rod([s * 0.801, 0.577, 0.074], [0, -0.131, 0.107], 0.038, gilt);
          b.rod([s * 0.791, -0.52, 0.074], [0, 0.066, 0.089], 0.026, bronze);
        }
        b.local(pose([0, 0, 0.098], 1, Math.PI / 2), () => {
          b.drum(0, 0.342, 0.131, ruby, 12);
          b.ring(0.127, 0.314, 0.05, 0.056, ruby, 16);
          b.drum(0.137, 0.186, 0.039, gilt, 4);
          b.drum(0.179, 0.086, 0.024, glow(0xffdb61), 4);
        });
      });
    }
  }),
);
