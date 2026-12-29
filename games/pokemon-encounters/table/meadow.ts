import type { TableProps } from '@tablemax/web-host';
import { Mesh, Material as M, tau } from './geometry';
import { base, mid, standCentre, type Layout, type Rect } from './layout';

export type Figure = ReturnType<NonNullable<TableProps['avatarParts']>>;

// The top of the turned wooden stand is at height 37. The figure's feet,
// the receiving shadow and the camera all share this world-space origin.
export function footing(layout: Layout, tilt: number, lift: number) {
  const { stage, unit } = layout;
  if (!layout.publicTable) {
    // On the player's table leave both draw piles and the entire card grid
    // free. The small companion stands beside the tray on the near bank.
    const margin = Math.min(layout.sources[0]!.x, stage.x + stage.w * 0.04);
    const size = Math.min(margin * 0.377, stage.h * 0.155);
    return {
      x: (margin * 0.49) / unit,
      y: ((stage.y + stage.h * 0.91) / unit + 37 * lift) / tilt,
      size: margin >= 58 ? size / unit : 0,
      yaw: 0.32,
    };
  }
  const size = Math.min(stage.w * 0.382, stage.h * 0.343) / unit;
  return {
    x: mid(stage) / unit,
    y:
      ((stage.y + standCentre(layout)) / unit + 31 * lift) / tilt -
      size * 0.136,
    size,
    // Face in toward the trays on both the wide and central podiums.
    yaw: Math.max(
      -0.285,
      Math.min(0.285, (0.5 - mid(stage) / layout.w) * 0.84),
    ),
  };
}

export function figureMesh(
  layout: Layout,
  parts: Figure,
  tilt: number,
  lift: number,
) {
  const mesh = new Mesh();
  const { x: x0, y: y0, size: scale, yaw } = footing(layout, tilt, lift);
  if (!scale) return mesh;
  if (!layout.publicTable) {
    // One turned rim beneath the feet, drawn in the same depth pass.
    mesh.drum(x0, y0, 1, scale * 1.14, 27, 0x8b4931, M.wood, 1, 36, 0.53);
    mesh.drum(x0, y0, 28, scale * 1.18, 4, 0xf6c55d, M.brass, 1, 36, 0.53);
    mesh.drum(x0, y0, 32, scale * 1.12, 4, 0x187865, M.wood, 1, 36, 0.53);
    mesh.drum(x0, y0, 36, scale * 0.95, 1, 0xffdf90, M.wood, 1, 36, 0.53);
  }
  const pitch = Math.asin(tilt) * 0.78,
    c = Math.cos(pitch),
    s = Math.sin(pitch);
  const turn = Math.sin(yaw),
    side = Math.cos(yaw);
  const world = (x: number, y: number, z: number): [number, number, number] => [
    x0 + (side * x + turn * y) * scale,
    y0 + (side * y - turn * x) * scale,
    37 + z * scale,
  ];
  for (const [x, y, z, rx, ry, rz, color, roll] of parts) {
    const cos = Math.cos(roll),
      sin = Math.sin(roll);
    mesh.ellipsoid(
      (a, b, d) => {
        const right = x + a * rx * cos - b * ry * sin;
        const up = 0.852 - y - a * rx * sin - b * ry * cos;
        const front = z + d * rz;
        // Turn the face first, then pitch toward the lens. Pitching the
        // entire tilted silhouette around the deck normal offsets its crown.
        const depth = side * front - turn * right;
        return [
          x0 + (side * right + turn * front) * scale,
          y0 + (depth * c - up * s) * scale,
          37 + (up * c + depth * s + 0.042) * scale,
        ];
      },
      color,
      Math.max(rx, ry, rz) > 0.3 ? 28 : 14,
    );
  }
  // Two rounded, planted paws. No extra plinth underneath the character.
  for (const sign of [-1, 1]) {
    const coat = parts[0]?.[6] ?? 0xffedc2;
    mesh.ellipsoid(
      (a, b, d) =>
        world(sign * 0.224 + a * 0.183, 0.092 + b * 0.22, 0.125 + d * 0.126),
      coat,
      20,
    );
    mesh.ellipsoid(
      (a, b, d) =>
        world(sign * 0.224 + a * 0.152, 0.158 + b * 0.166, 0.112 + d * 0.109),
      0xffebc7,
      16,
    );
  }
  return mesh;
}

export function terrain(layout: Layout, draw: boolean) {
  const mesh = new Mesh();
  const u = layout.unit,
    w = layout.w / u,
    h = layout.h / u;
  const tilt = layout.publicTable ? 0.744 : 0.653;
  const lift = Math.sqrt(1 - tilt * tilt);
  const depth = (y: number, z = 0) => (y + z * lift) / tilt;
  let seed = 315;
  const dice = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const pick = (colors: number[]) =>
    colors[Math.floor(dice() * colors.length)]!;
  const grass = 0x83bf57;
  const bark = 0x8a5437;
  const cream = 0xffebbc;
  const sand = 0xe2a956;
  const cedar = 0xb35f2d;
  const dark = 0x194441;
  const gold = 0xffc457;
  const water = 0x47c8cb;
  const river = (y: number) => w * (0.53 + 0.45 * Math.sin(y * 0.0036 - 2.45));
  const ground = depth(h * 0.194);
  function landscape() {
    mesh.block(w / 2, ground + h, -32, w + 240, h * 2, 32, grass, M.grass);
    for (let i = -150; i < w + 220; i += 120) {
      const a = 55 + dice() * 45;
      const x = i + 25 * dice();
      mesh.round(x, ground - 68, 0, 104, 55, a * 0.88, 0xb6dedd, M.far);
      mesh.round(
        x,
        ground - 49,
        0,
        103,
        48,
        a * 0.84,
        pick([0x67c5b2, 0x77bdb9, 0x83cdbb]),
        M.far,
      );
      mesh.round(
        x + 15,
        ground - 22,
        -5,
        111,
        44,
        a * 0.93,
        pick([0x519f86, 0x53ac82, 0x6abf7a]),
        M.far,
      );
    }
    for (let x = -20; x < w + 80; x += 184) {
      const y = ground - 80 + dice() * 21;
      for (const k of [-1, 0, 1]) {
        const r = 21 + dice() * 14;
        mesh.round(
          x + 24 * k,
          y,
          34 + 13 * (1 - Math.abs(k)),
          r,
          r * 0.7,
          r * 0.8,
          0xfffdf2,
          M.cloud,
          10,
        );
      }
    }
    for (let y = ground; y < depth(h + 106); y += 18) {
      const a = river(y),
        b = river(y + 18);
      for (const [width, z, col, m] of [
        [55, 0.5, 0x83ad4b, M.grass],
        [47, 1.2, 0xffde8d, 0],
        [42, 1.7, water, M.stream],
      ] as const) {
        mesh.quad(
          [a - width, y, z],
          [b - width, y + 18, z],
          [b + width, y + 18, z],
          [a + width, y, z],
          col,
          m,
        );
      }
      const bank = dice() < 0.5 ? 1 : -1;
      const radius = 3 + dice() * 7;
      mesh.round(
        a + (37 + dice() * 8) * bank,
        y,
        1,
        radius,
        radius * 0.82,
        radius * 0.59,
        pick([0x7f9b83, 0xafbea5, 0x9fa888]),
        M.stone,
        6,
        3,
      );
    }
  }
  function collides(x: number, y: number, r: number) {
    const sx = x * u,
      sy = y * tilt * u;
    return layout.boards.some(
      ({ frame: b }) =>
        sx > b.x - r * u &&
        sx < b.x + b.w + r * u &&
        sy > b.y - r * u &&
        sy < b.y + b.h + 3 * r * u,
    );
  }
  function oak(x: number, y: number, r: number) {
    if (collides(x, y, r * 1.2)) return;
    mesh.drum(x, y, 0, r * 0.19, r * 1.5, bark, M.wood, 0.7, 6);
    mesh.round(
      x,
      y,
      r * 0.35,
      r * 0.72,
      r * 0.7,
      r * 0.44,
      0x518346,
      M.leaf,
      8,
      4,
    );
    for (let k = 0; k < 4; k++) {
      const a = (k * tau) / 3;
      mesh.round(
        x + (k ? Math.sin(a) * r * 0.5 : 0),
        y + (k ? Math.cos(a) * r * 0.45 : 0),
        r * (k ? 1.3 : 1.93),
        r * 0.81,
        r * 0.75,
        r * 0.88,
        k ? pick([0x4da956, 0x75b943, 0x5aa64a, 0x74bc4a]) : 0x9ed542,
        M.leaf,
        8,
        5,
      );
    }
    for (let k = 0; k < 5; k++) {
      const a = tau * dice();
      const n = r * (0.09 + dice() * 0.06);
      mesh.round(
        x + Math.cos(a) * r * 0.92,
        y + Math.sin(a) * r * 0.86,
        r * (1.72 + dice() * 0.3),
        n,
        n,
        n * 1.16,
        pick([0xf57240, 0xffbd3f, 0xf05e42]),
        0,
        6,
        4,
      );
    }
  }
  function pine(x: number, y: number, r: number) {
    if (collides(x, y, r)) return;
    mesh.drum(x, y, 0, r * 0.14, r * 1.18, bark, M.wood, 0.98, 7);
    for (let i = 0; i < 3; i++) {
      mesh.drum(
        x,
        y,
        (0.72 + i * 0.69) * r,
        (1 - i * 0.21) * r,
        r * 1.48,
        [0x1a7d57, 0x29985e, 0x49ae63][i]!,
        M.leaf,
        0.06,
        9,
      );
    }
  }
  function fence(x: number, y: number, length: number) {
    for (let i = 0; i < length; i++) {
      mesh.block(x + i * 21, y, 1, 7, 7, 30, cream, M.wood);
      mesh.drum(x + i * 21, y, 31, 5, 5, sand, M.wood, 0.01, 4);
    }
    for (const height of [9, 21])
      mesh.block(
        x + (length - 1) * 10.5,
        y - 3,
        height,
        length * 21,
        4,
        6,
        0xf5ce7c,
        M.wood,
      );
  }
  function trailStation(x: number, y: number, s: number) {
    if (collides(x, y, 40)) return;
    mesh.drum(x, y, 0, s * 37, s * 8, cedar, M.wood, 1, 14);
    mesh.drum(x, y, s * 8, s * 30, s * 48, cream, 0, 1, 14);
    mesh.drum(x, y, s * 55, s * 35, s * 10, 0x8b3e35, M.wood, 1, 16);
    mesh.drum(x, y, s * 65, s * 35, s * 18, 0xe45a4b, 0, 0.65, 16);
    mesh.round(x, y, s * 84, s * 17, s * 17, s * 7, 0xf87762, 0);
    for (const side of [-1, 1]) {
      mesh.block(
        x + s * side * 19,
        y + s * 22,
        s * 23,
        s * 11,
        s * 5,
        s * 16,
        0x4c8786,
      );
    }
    mesh.block(x, y + s * 28, s * 8, s * 13, s * 5, s * 28, dark);
    mesh.block(x, y + s * 33, 0, s * 19, s * 15, s * 5, sand);
    mesh.round(x, y + s * 36, s * 55, s * 8, s * 3, s * 8, dark);
    mesh.round(x, y + s * 38, s * 55, s * 6, s * 3, s * 6, 0xfff6da);
  }
  function sprigs() {
    for (let i = 0; i < 470; i++) {
      const x = dice() * w,
        y = ground + dice() * depth(h * 0.85);
      if (Math.abs(river(y) - x) < 44) continue;
      const r = 2 + dice() * 4;
      const color = pick([0x7aad36, 0x9cdc48, 0xc4e85a, 0x51ab4f, 0x80c239]);
      for (let j = -1; j <= 1; j++)
        mesh.tri(
          [x + j * r, y, 0],
          [x + j * r + r * 0.9, y, 0],
          [x + j * r * 2, y - r, r * (1 + dice())],
          color,
          M.leaf,
        );
      if (i % 3) continue;
      const petal = pick([0xfffadc, 0xfffefa, 0xffe165, 0xfa8b82]);
      const scale = 0.52 + 0.65 * dice();
      for (let k = 0; k < 5; k++) {
        const a = (tau * k) / 5;
        mesh.drum(
          x + Math.cos(a) * 4 * scale,
          y + Math.sin(a) * 4 * scale,
          6,
          2.5 * scale,
          1.5,
          petal,
          0,
          0.85,
          5,
        );
      }
      mesh.drum(x, y, 7, 2 * scale, 2, 0xffa220, 0, 1.05, 6);
    }
  }
  function trays(frame: Rect) {
    const x = mid(frame) / u,
      y = depth((frame.y + frame.h * 0.5) / u, 29);
    const width = frame.w / u,
      d = frame.h / u / tilt;
    const radius = Math.min(width * 0.1, d * 0.14);
    function layer(
      z: number,
      high: number,
      inset: number,
      c: number,
      m: number,
    ) {
      mesh.block(
        x,
        y,
        z,
        width - inset * 2,
        d - inset * 2,
        high,
        c,
        m,
        Math.max(5, radius - inset),
      );
    }
    layer(0, 10, 3, 0x65331f, M.wood);
    layer(9, 12, 0, 0xb86130, M.wood);
    layer(21, 4, -1, 0x7e3920, M.wood);
    layer(25, 4, -1, gold, M.brass);
    layer(29, 5, 0, 0xf0a65a, M.wood);
    layer(34, 1, 3, 0xffdb87, M.wood);
    layer(35, 1, 7, 0x945124, M.wood);
    layer(36, 1, 10, 0x414436, M.wood);
    layer(37, 0.7, 12, 0x316557, 0);
    for (const ix of [-1, 1])
      for (const iy of [-1, 1]) {
        const a = x + ix * (width * 0.5 - 11),
          b = y + iy * (d * 0.5 - 11);
        mesh.drum(a, b, 35, 4, 1, 0x995222, M.brass);
        mesh.drum(a, b, 36, 3, 2, gold, M.brass);
      }
  }
  function stand(cx: number, cy: number, r: number, tall: boolean) {
    const x = cx / u,
      y = depth(cy / u, tall ? 53 : 31),
      radius = r / u;
    const drum = (
      z: number,
      high: number,
      scale: number,
      c: number,
      m: number,
      top = 1,
    ) => mesh.drum(x, y, z, radius * scale, high, c, m, top, 52, 0.518);
    drum(0, 10, 0.99, 0x6e3523, M.wood);
    drum(10, 6, 1, gold, M.brass);
    drum(16, tall ? 28 : 9, 0.96, 0x99552e, M.wood);
    const rise = tall ? 44 : 25;
    drum(rise, 4, 1, 0x693929, M.wood);
    drum(rise + 4, 5, 1, gold, M.brass, 0.98);
    drum(rise + 9, 1, 0.926, 0x078174, M.brass);
    drum(rise + 10, 1, 0.85, 0xffd476, M.brass);
    drum(rise + 11, 1, 0.815, tall ? 0xffecaa : 0xfada94, M.wood);
    for (let i = 0; i < 28; i++) {
      const a = (tau * i) / 28;
      mesh.drum(
        x + Math.cos(a) * radius * 0.9,
        y + Math.sin(a) * radius * 0.486,
        rise + 10,
        2,
        1,
        cream,
        M.brass,
        1,
        6,
      );
    }
  }
  landscape();
  for (let x = -10; x < w + 60; x += 36 + dice() * 52) {
    if (Math.abs(x - river(ground)) > 48)
      pine(x, ground + 19 + dice() * 32, 10 + dice() * 18);
  }
  fence(w * 0.375, ground + 65, Math.floor((w * 0.25) / 21));
  trailStation(w * (layout.publicTable ? 0.4 : 0.33), ground + 64, 1.07);
  trailStation(w * 0.925, ground + 53, 0.79);
  for (const edge of [-1, 1]) {
    const at = (d: number) => w * (edge === 1 ? 1 : 0) - edge * d;
    for (let i = 0; i < 13; i++) {
      const x = at(dice() * 56 - 8),
        y = ground + i * h * 0.097;
      if (Math.abs(river(y) - x) > 43)
        (i % 3 ? oak : pine)(x, y, 18 + dice() * 27);
    }
    oak(at(68), ground + 76, 29);
    oak(at(83), depth(h + 31), 45);
    oak(at(142), depth(h + 51), 31);
  }
  sprigs();
  const foreground = mesh.size / 5;
  for (const board of layout.boards) trays(board.frame);
  const stage = layout.stage;
  if (!draw || layout.publicTable)
    stand(
      mid(stage),
      stage.y + standCentre(layout),
      Math.min(stage.w * 0.448, stage.h * 0.56),
      layout.score,
    );
  if ((draw || layout.publicTable) && !layout.score)
    for (const p of layout.sources)
      stand(mid(p), base(p) - p.h * 0.07, p.w * 0.541, false);
  return { mesh, foreground, tilt, lift, w, h };
}
