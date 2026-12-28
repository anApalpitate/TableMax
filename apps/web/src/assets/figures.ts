import { portraitPng } from './portrait-png';

// A small orthographic renderer for painted wooden figures. All dimensions
// are world coordinates. The same surface can be viewed from either side.
type Part = [
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  color: number,
  roll: number,
];
const cream = 0xffeac6,
  ivory = 0xfff9ea,
  ink = 0x37202a,
  rose = 0xef8979,
  gold = 0xffbe46;
const coats = [
  0x379889,
  0xe86840,
  0xf0b34f,
  0xac653e,
  0x294864,
  0xed9447,
  0x8dabb6,
  ivory,
  0x839297,
  0xd38755,
  0xc56237,
  0x9a603a,
  0xd69751,
  0xba6845,
  0x719ec4,
  0xa993c2,
  0xf7b44b,
  0xf28b2b,
  0xf39a98,
  ivory,
  0xffedd2,
  0xb76642,
  0x7db05c,
  0x78be54,
  0xffcd42,
  0xdce9e4,
];
export function avatarParts(id: string) {
  return /^avatar-[1-9]\d?$/.test(id)
    ? miniatureParts(Number(id.slice(7)), false, false)
    : [];
}
export function miniatureParts(n: number, blink = false, mounted = true) {
  const body = coats[n - 1];
  if (!body) return [];
  const pieces: Part[] = [];
  function oval(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    tone: number,
    roll = 0,
  ) {
    pieces.push([x, y, z, a, b, c, tone, roll]);
  }
  function ball(x: number, y: number, z: number, r: number, tone: number) {
    oval(x, y, z, r, r, r, tone);
  }
  const both = (f: (s: number) => void) => {
    f(-1);
    f(1);
  };
  const accent = [0xd8533d, 0x14736f, 0x315386, 0xcc5034][n % 4]!;
  const ears = [
    1, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22,
  ].includes(n);
  const tall = n === 3 || n === 10 || n === 21;
  const top = tall ? 0.12 : 0.025;
  const base = n === 17 ? 0.92 : 1;
  const earTone = n === 8 ? 0x302932 : n === 13 || n === 21 ? 0x74442e : body;
  // Plinth, shoulders, collar, brass clasp.
  if (mounted) oval(0, 0.85, 0, 0.66, 0.13, 0.48, 0x653827);
  if (mounted) oval(0, 0.79, 0, 0.64, 0.11, 0.47, 0xecad4f);
  oval(0, 0.6, 0, 0.49, 0.26, 0.4, body);
  oval(0, 0.63, 0.23, 0.29, 0.2, 0.24, cream);
  both((s) => oval(0.376 * s, 0.625, 0.05, 0.125, 0.224, 0.19, body, 0.54 * s));
  oval(0, 0.5, 0.04, 0.47, 0.14, 0.415, accent);
  oval(0.24, 0.644, 0.36, 0.1, 0.205, 0.058, accent, -0.37);
  ball(0.085, 0.55, 0.447, 0.062, gold);
  if (n === 11) oval(0.5, 0.31, -0.28, 0.3, 0.49, 0.24, 0x91412b, 0.35);
  if (n === 23) {
    oval(0, 0.455, -0.21, 0.795, 0.467, 0.37, 0x285d49);
    both((s) => {
      oval(0.638 * s, 0.38, -0.035, 0.138, 0.232, 0.18, 0xc4a455, 0.61 * s);
      oval(0.638 * s, 0.38, 0.019, 0.114, 0.193, 0.179, 0x327859, 0.61 * s);
      oval(0.53 * s, 0.592, 0.028, 0.137, 0.119, 0.16, 0x569648);
    });
  }
  if (n === 14) {
    for (let i = -8; i <= 8; i++) {
      const a = 0.21 * i;
      oval(
        0.642 * Math.sin(a),
        -0.084 - 0.567 * Math.cos(a),
        -0.089,
        0.086,
        0.251,
        0.157,
        i % 2 === 0 ? 0x743726 : 0xa2522b,
        a + 0.13,
      );
    }
  }
  if (n === 17 || n === 20)
    for (let i = 0; i < 17; i++) {
      const a = (i * 2 * Math.PI) / 17;
      ball(
        Math.cos(a) * 0.61,
        Math.sin(a) * 0.56 - 0.078,
        -0.072,
        n === 20 ? 0.168 : 0.224,
        n === 20 ? ivory : 0xbb4a21,
      );
    }
  if (n === 4 || n === 6 || n === 2)
    both((s) => {
      oval(0.445 * s, -0.51, 0.01, 0.17, 0.355, 0.21, body, 0.47 * s);
      oval(
        0.445 * s,
        -0.54,
        0.11,
        0.107,
        0.242,
        0.119,
        n === 2 ? cream : rose,
        0.47 * s,
      );
    });
  if (ears && n !== 6)
    both((s) => {
      const wide = n === 15 || n === 7,
        flop = n === 13 || n === 21 || n === 20;
      const x = s * (wide ? 0.63 : flop ? 0.635 : 0.5);
      const y = wide ? -0.168 : flop ? -0.18 : n === 16 ? -0.583 : -0.47;
      const a = wide ? 0.315 : flop ? 0.19 : n === 16 ? 0.135 : 0.207;
      const b = wide
        ? 0.407
        : flop
          ? 0.34
          : n === 22
            ? 0.32
            : n === 16
              ? 0.153
              : 0.216;
      const rot = flop ? -0.41 * s : 0.36 * s;
      oval(x, y, -0.03, a, b, 0.22, earTone, rot);
      if (!flop)
        oval(
          x,
          y,
          0.065,
          a * 0.69,
          b * 0.7,
          0.155,
          n === 8 ? 0x65515a : n === 15 ? cream : 0xf3b291,
          rot,
        );
    });
  if (n === 3)
    both((s) => {
      oval(0.273 * s, -0.535, -0.03, 0.167, 0.438, 0.157, body, s * 0.29);
      oval(0.273 * s, -0.536, 0.049, 0.108, 0.336, 0.095, 0xf59482, s * 0.29);
    });
  if (n === 10)
    both((s) => {
      for (let j = 0; j < 5; j++)
        ball(s * (0.29 + j * 0.026), -0.52 - j * 0.08, -0.03, 0.067, 0x7b4332);
      for (let j = 0; j < 4; j++)
        ball(s * (0.34 + 0.073 * j), -0.65 - j * 0.036, -0.03, 0.055, 0x7b4332);
    });
  if (n === 21)
    both((s) =>
      oval(s * 0.382, -0.59, -0.04, 0.106, 0.229, 0.097, 0xedc991, s * 0.53),
    );
  const head = n === 20 ? 0xc78e67 : n === 14 ? 0xf4cd99 : body;
  oval(0, top - 0.08, 0, 0.652 * base, 0.57, 0.553, head);
  if (n === 2 || n === 6 || n === 11)
    both((s) =>
      oval(
        0.423 * s,
        0.088,
        0.085,
        0.297,
        0.21,
        0.224,
        n === 2 ? cream : body,
        -s * 0.31,
      ),
    );
  if (n === 5 || n === 4 || n === 2 || n === 14)
    both((s) =>
      oval(s * 0.223, 0.012, 0.328, 0.285, 0.354, 0.211, cream, s * 0.184),
    );
  if (n === 9)
    both((s) => {
      oval(0.303 * s, -0.1, 0.376, 0.276, 0.203, 0.164, ivory, -0.34 * s);
      oval(0.302 * s, -0.052, 0.397, 0.285, 0.15, 0.162, 0x30353e, -0.35 * s);
      oval(0.238 * s, -0.08, 0.524, 0.111, 0.114, 0.031, 0x625751);
      oval(0.544 * s, 0.037, 0.253, 0.117, 0.08, 0.075, 0x30353e, -0.2 * s);
    });
  if (n === 8 || n === 13 || n === 21)
    both((s) => {
      if (n === 13 && s === -1) return;
      if (n === 21 && s === 1) return;
      oval(
        s * 0.265,
        -0.064,
        0.407,
        0.171,
        0.204,
        0.134,
        n === 13 || n === 21 ? 0x895239 : 0x40333a,
        s * 0.55,
      );
    });
  if (n === 23) {
    both((s) => {
      for (let k = 0; k < 3; k++)
        ball(
          s * (0.373 + 0.062 * k),
          -0.298 + 0.105 * k,
          0.317 - k * 0.023,
          0.046,
          0xe6ce62,
        );
      ball(0.084 * s, 0.115, 0.509, 0.022, 0x375e33);
    });
  }
  if (n === 6 || n === 18 || n === 11 || n === 22)
    for (let i = -1; i <= 1; i++)
      oval(
        i * 0.144,
        -0.417,
        0.338,
        0.044,
        i === 0 ? 0.2 : 0.146,
        0.086,
        n === 22 ? 0x60302a : n === 18 ? ink : 0xa55028,
        -i * 0.2,
      );
  if (n === 10)
    both((s) => {
      for (let j = 0; j < 3; j++)
        ball(
          s * (0.4 + 0.045 * j),
          0.068 + 0.078 * j,
          0.425 - 0.052 * j,
          0.051,
          ivory,
        );
    });
  if (n === 25 || n === 5 || n === 22 || n === 20)
    for (let i = -1; i <= 1; i++)
      oval(
        0.147 * i,
        -0.584,
        0.16,
        0.132,
        0.171,
        0.14,
        n === 20 ? ivory : n === 22 ? 0x653022 : body,
        0.41,
      );
  if (n === 20) both((s) => ball(0.32 * s, -0.48, 0.2, 0.13, ivory));
  if (n === 18)
    both((s) => {
      for (let j = 0; j < 2; j++)
        oval(
          0.5 * s,
          0.02 + 0.13 * j,
          0.324,
          0.105,
          0.039,
          0.064,
          ink,
          -s * 0.23,
        );
    });
  const beak = n === 4 || n === 5 || n === 25;
  const eyes = n === 24 ? -0.322 : n === 16 ? -0.24 : -0.081;
  const gap = n === 24 ? 0.329 : n === 16 ? 0.292 : 0.24;
  both((s) => {
    const radius = n === 4 ? 0.123 : n === 24 ? 0.107 : 0.074;
    const x = gap * s;
    if (n === 24) {
      ball(x, eyes, 0.313, 0.249, body);
      ball(x, eyes, 0.462, 0.175, ivory);
    }
    if (n === 4) ball(x, eyes, 0.46, 0.176, 0xf7bd55);
    const z = n === 24 ? 0.606 : n === 4 ? 0.601 : 0.528;
    if (blink) {
      oval(x, eyes + 0.014, z, radius * 1.18, 0.019, 0.039, ink, -s * 0.045);
    } else {
      oval(x, eyes, z, radius, radius * 1.27, 0.068, ink);
      ball(x - 0.018, eyes - 0.032, z + 0.059, radius * 0.32, 0xfffefa);
    }
    if (![4, 9, 16, 18].includes(n))
      oval(0.385 * s, 0.09, 0.427, 0.077, 0.042, 0.032, 0xf39777);
  });
  if (beak) {
    oval(
      0,
      0.112,
      0.553,
      n === 25 ? 0.223 : 0.131,
      n === 4 ? 0.154 : 0.081,
      0.151,
      0xe98620,
    );
    if (n === 25) oval(0, 0.166, 0.556, 0.173, 0.068, 0.12, 0xd8651e);
  } else if (n === 15) {
    for (let i = 0; i <= 12; i++)
      ball(
        0.019 * i - 0.09 * Math.sin(i * 0.29),
        0.103 + 0.31 * Math.sin(i * 0.197),
        0.55 + 0.016 * i,
        0.131 - i * 0.004,
        body,
      );
  } else if (n === 19 || n === 16 || n === 21 || n === 22) {
    const w = n === 16 ? 0.447 : n === 19 ? 0.214 : 0.309;
    oval(
      0,
      0.185,
      0.439,
      w,
      w * 0.637,
      0.216,
      n === 16 ? 0xca9ec2 : n === 19 ? 0xed686e : 0xf4c6a3,
    );
    both((s) =>
      oval(
        s * w * 0.399,
        0.164,
        0.634,
        0.037,
        0.053,
        0.031,
        0x79453f,
        -s * 0.235,
      ),
    );
    if (n === 16)
      both((s) => oval(0.233 * s, 0.369, 0.497, 0.066, 0.103, 0.049, ivory));
  } else if (n === 24 || n === 23) {
    oval(0, 0.224, 0.368, 0.402, 0.196, 0.193, 0xd5df85);
    for (let i = -4; i <= 4; i++)
      ball(
        0.045 * i,
        0.239 - 0.004 * i * i,
        0.553 - 0.002 * i * i,
        0.024,
        0x395637,
      );
  } else {
    both((s) => oval(0.097 * s, 0.16, 0.448, 0.185, 0.148, 0.166, cream));
    oval(
      0,
      0.084,
      0.61,
      n === 7 ? 0.109 : 0.089,
      n === 7 ? 0.137 : 0.066,
      0.058,
      n === 3 ? rose : ink,
    );
    for (let i = -3; i <= 3; i++)
      ball(0.033 * i, 0.23 - 0.004 * i * i, 0.605, 0.018, ink);
    if (n === 11 || n === 3)
      both((s) => oval(s * 0.038, 0.257, 0.571, 0.036, 0.06, 0.022, ivory));
    if (n === 26 || n === 6 || n === 12)
      both((s) => {
        for (let i = 0; i < 2; i++)
          oval(
            0.41 * s,
            0.174 + 0.063 * i,
            0.445,
            0.158,
            0.012,
            0.019,
            ink,
            s * (0.06 + i * 0.19),
          );
      });
    if (n === 12)
      both((s) =>
        oval(0.13 * s, -0.305, 0.46, 0.125, 0.033, 0.046, 0xebc58d, -s * 0.12),
      );
  }
  return pieces;
}

// Intersect the viewing ray with each transformed ellipsoid. A shared
// depth buffer hides back surfaces, including the ears behind the head.
export function renderFigure(
  n: number,
  yaw: number,
  size: number,
  blink = false,
) {
  const parts = miniatureParts(n, blink);
  const pixels = new Uint8ClampedArray(size * size * 4);
  const depths = new Float32Array(size * size).fill(-3);
  const C = Math.cos(yaw),
    S = Math.sin(yaw);
  const scale = size * 0.494;
  for (const [x, y, z, rx, ry, rz, tone, roll] of parts) {
    const co = Math.cos(roll),
      si = Math.sin(roll);
    const ax = (co * C) / rx,
      ay = si / rx,
      az = (-co * S) / rx;
    const bx = (-si * C) / ry,
      by = co / ry,
      bz = (si * S) / ry;
    const cx = S / rz,
      cz = C / rz;
    const a = az * az + bz * bz + cz * cz;
    const left = size / 2 + (C * x + S * z) * scale,
      top = size / 2 + y * scale,
      dz = C * z - S * x;
    const extent = Math.ceil(Math.max(rx, ry, rz) * scale);
    const x1 = Math.max(0, Math.floor(left - extent)),
      x2 = Math.min(size, Math.ceil(left + extent));
    const y1 = Math.max(0, Math.floor(top - extent)),
      y2 = Math.min(size, Math.ceil(top + extent));
    const red = tone >> 16,
      green = (tone >> 8) & 255,
      blue = tone & 255;
    for (let j = y1; j < y2; j++)
      for (let i = x1; i < x2; i++) {
        const index = j * size + i;
        const dx = (i + 0.5 - left) / scale,
          dy = (j + 0.5 - top) / scale;
        const u = ax * dx + ay * dy,
          v = bx * dx + by * dy,
          w = cx * dx;
        const b = u * az + v * bz + w * cz;
        const det = b * b - a * (u * u + v * v + w * w - 1);
        if (det <= 0) continue;
        const d = (Math.sqrt(det) - b) / a;
        if (dz + d <= depths[index]!) continue;
        depths[index] = dz + d;
        const p = u + az * d,
          q = v + bz * d,
          r = w + cz * d;
        const nx = ax * p + bx * q + cx * r,
          ny = ay * p + by * q,
          nz = az * p + bz * q + cz * r;
        const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        const light = (-0.46 * nx - 0.67 * ny + 0.58 * nz) * inv;
        const gloss = Math.max(0, (-0.264 * nx - 0.369 * ny + 0.89 * nz) * inv);
        const spec =
          gloss ** 22 * (tone === ink ? 65 : 36) +
          Math.max(0, (0.87 * nx - 0.51 * ny) * inv) ** 5 * 56;
        const diffuse = 0.63 + 0.42 * Math.max(0, light) - 0.068 * ny * inv;
        const at = index * 4;
        pixels[at] = red * diffuse + spec + 6;
        pixels[at + 1] = green * diffuse + spec * 0.956 + 2;
        pixels[at + 2] = blue * (diffuse + 0.02) + spec * 0.83 + 4;
        pixels[at + 3] = 255;
      }
  }
  // Screen-space contact shadows give each painted piece a visible joint.
  for (let j = 1; j < size - 1; j++)
    for (let i = 1; i < size - 1; i++) {
      const at = j * size + i,
        depth = depths[at]!;
      if (depth === -3) continue;
      let occlusion = 0;
      for (const distance of [2, 5, 9]) {
        const k = Math.max(1, Math.round((distance * size) / 180));
        if (i < k || j < k || i + k >= size || j + k >= size) continue;
        for (const offset of [-k, k, -k * size, k * size]) {
          const dz = depths[at + offset]! - depth;
          if (dz > 0.037 + distance * 0.007 && dz < 0.53)
            occlusion += offset < 0 ? 0.04 : 0.024;
        }
      }
      for (let k = at * 4; k < at * 4 + 3; k++)
        pixels[k] = pixels[k]! * (1 - occlusion);
    }
  return pixels;
}

const images = new Map<string, string>();
// Keep one straight-on image per seat. In the fallback only the hovered
// piece turns. Avoid retaining all seven uncompressed views of all 26 seats.
let lastPose: { key: string; url: string } | undefined;
export function figureURL(id: string, turn = 0, blink = false) {
  if (!/^avatar-[1-9]\d?$/.test(id)) return '';
  const n = Number(id.slice(7));
  if (!coats[n - 1]) return '';
  turn = Number.isFinite(turn)
    ? Math.max(-3, Math.min(3, Math.round(turn)))
    : 0;
  const key = n + '/' + turn + (blink ? '/closed' : '');
  const cached = images.get(key);
  if (cached) return cached;
  if (lastPose?.key === key) return lastPose.url;
  const size = 192;
  const pixels = renderFigure(n, -0.115 + turn * 0.13, size, blink);
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const context = canvas.getContext('2d');
      if (context) {
        const frame = context.createImageData(size, size);
        frame.data.set(pixels);
        context.putImageData(frame, 0, 0);
        const image = canvas.toDataURL('image/webp', 0.95);
        if (image.startsWith('data:image/')) {
          images.set(key, image);
          return image;
        }
      }
    } catch {
      // No canvas export. Reuse only the model pixels already in memory.
    }
  }
  const url = portraitPng(pixels, size);
  if (turn) lastPose = { key, url };
  else images.set(key, url);
  return url;
}
