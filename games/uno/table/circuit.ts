import { Miniature as K } from '@tablemax/web-host';
import { COLORS, type Card, type UnoView } from '../types';
import { pigment, seatColors } from './paint';
import { type Frame, type Box } from './layout';
import {
  source,
  recipient,
  fromHand,
  drawDelay,
  drawTime,
  playTime,
  type Transfer,
} from './travel';
import {
  table,
  knob,
  face,
  halo,
  axle,
  arrow,
  colorBase,
  raceCar,
  stack,
  pins,
  lamps,
  tallChest,
} from './toys';

export interface Cue {
  travel: Transfer;
  motion: boolean;
  at: number;
  previous: UnoView;
  game: UnoView;
}
export interface Drag {
  id: string;
  x: number;
  y: number;
}
export interface Driver {
  g: UnoView;
  f: Frame;
  cards: Card[];
  picked: string;
  held: Drag | null;
  legal: Set<string>;
  cue: Cue | null;
  focused: string;
  total: number;
}
const {
  mesh,
  pose,
  wood,
  stone,
  metal,
  inlay,
  PI,
  cos,
  sin,
  ease,
  mix,
  limit,
} = K;
const road = 0x1b3951,
  red = 0xd43630,
  milk = 0xffedc9,
  ink = 0x123645;
const woodenBay = mesh((b) => {
  b.slab(0, -0.18, 0, 1, 0.14, 1, wood(0x9d5427), 0.052, 0.023);
  b.slab(0, -0.055, 0, 0.992, 0.052, 0.977, metal(0xe79943), 0.043, 0.014);
  b.slab(0, -0.003, 0, 0.98, 0.03, 0.954, wood(0xdc9e57), 0.034, 0.013);
  b.slab(0, 0.027, 0, 0.956, 0.034, 0.882, stone(0x0c4146), 0.029, 0.013);
});
const lap = mesh((b) => {
  const count = 160;
  const ring = (r: number, y: number): K.V[] =>
    Array.from({ length: count }, (_, i): K.V => [
      r * cos((i / count) * 2 * PI),
      y,
      r * sin((i / count) * 2 * PI),
    ]);
  b.band(ring(1.233, 0), ring(1.233, 1), wood(0x914c23));
  b.band(ring(1.233, 1), ring(1.214, 1.45), metal(0xffc782));
  b.band(
    ring(1.214, 1.45),
    ring(1.161, 1.45),
    Array.from({ length: count }, (_, i) => (i % 4 < 2 ? red : milk)),
  );
  b.band(ring(1.162, 1.45), ring(0.84, 1.45), road);
  b.band(ring(0.839, 1.45), ring(0.846, 0), metal(0xd38731));
  b.band(ring(0.848, 1.46), ring(0.826, 1.46), milk);
  b.band(ring(1.16, 1.46), ring(1.145, 1.46), milk);
  b.band(
    ring(0.995, 1.465),
    ring(1.003, 1.465),
    Array.from({ length: count }, (_, i) => (i % 4 < 2 ? 0xe7d5b5 : road)),
  );
});
const foot = mesh((b) => b.drum(0, 0.5, 0.038, inlay(0xe5592e), 36));
const rail = mesh((b) =>
  b.slab(0, 0, 0, 1, 0.19, 0.08, metal(0xffcb7d), 0.018, 0.01),
);
const marker = K.cache((n: number) =>
  mesh((b) => {
    b.drum(0.008, 0.62, 0.052, 0x193543);
    b.ring(0.062, 0.568, 0.026, 0.018, metal(0xf3aa56));
    b.drum(0.069, 0.528, 0.015, seatColors[n % 6]!);
  }),
);
const faces = K.cache((color: number) =>
  mesh((b) => {
    b.drum(0.01, 0.484, 0.19, 0x132e39, 56);
    b.drum(0.2, 0.474, 0.028, metal(0xfbc173), 56);
    b.drum(0.227, 0.422, 0.028, color, 56);
    b.ring(0.26, 0.337, 0.016, 0.011, 0xffedad, 44);
  }),
);

function bed(scene: K.Diorama, f: Frame) {
  const { w, h, lens, bar } = f;
  scene.put(table, lens.seat(w * 0.5, h * 0.5, -19, Math.max(w, h)));
  for (const sign of [-1, 1]) {
    scene.put(
      rail,
      pose(lens.on(w / 2, sign === 1 ? h - 2 : bar, -3), [w * 1.9, 9, 95]),
    );
  }
}

const rx = 0.362,
  ry = 0.315;
function track(f: Frame, x: number, y: number, w: number, h: number) {
  const { lens } = f;
  // Markings and cars use the same world-space lap. The camera is fixed.
  const scale: K.V = [w, Math.max(3, h * 0.041), h / lens.s];
  const origin = lens.on(x, y, -10);
  const object = pose(origin, scale);
  const coord = (a: number, r = 1) =>
    K.at(object, [r * cos(a), 1.478, r * sin(a)]);
  return { object, coord };
}
function circuitTrack(f: Frame) {
  const p = f.publicTable;
  const radius = p ? f.inner * ry : Math.min(f.inner * 0.199, f.w * 0.144);
  const road = track(
    f,
    p ? f.desk.x : f.topCard.x,
    p ? f.desk.y : f.top,
    p ? f.w * rx : Math.min(f.w * 0.193, f.inner * 0.429),
    radius,
  );
  return { ...road, radius };
}
export function markerPositions(f: Frame) {
  const t = circuitTrack(f);
  return f.points.map((p) => {
    const [x, y] = f.lens.screen(t.coord(p.angle));
    return { ...p, x, y };
  });
}
export function carScale(f: Frame) {
  return f.publicTable
    ? f.across * 0.73
    : Math.min(f.w * 0.053, f.inner * 0.107);
}
// The lightweight cars and animated lights share the projected lap with the 3D models.
export function playerLap(f: Frame, direction: UnoView['direction']) {
  const road = circuitTrack(f);
  function at(theta: number, r = 1) {
    const [x, y] = f.lens.screen(road.coord(theta, r));
    const [nx, ny] = f.lens.screen(road.coord(theta + 0.001 * direction, r));
    return { x, y, angle: Math.atan2(ny - y, nx - x) };
  }
  const count = f.points.length;
  const spacing = K.tau / count;
  const steps = count >= 4 ? 1 : count === 3 ? 2 : 3;
  const cars = f.points.map((p) => at(p.angle));
  const lights = f.points.flatMap((p) =>
    Array.from({ length: steps }, (_, i) =>
      at(p.angle + (spacing * (i + 1)) / (steps + 1), 1.055),
    ),
  );
  return { cars, lights, radius: road.radius };
}
// Reuse the projection of the inside kerb for the passing highlight.
export function lapPath(f: Frame, g: UnoView, radius = 0.855) {
  const p = f.publicTable;
  const curve = circuitTrack(f);
  const start = p
    ? (f.points[g.seatOrder.indexOf(g.latest?.actor ?? '')]?.angle ?? 0)
    : PI / 2;
  return Array.from({ length: 81 }, (_, i) => {
    const [x, y] = f.lens.screen(
      curve.coord(start + (g.direction * i * K.tau) / 80, radius),
    );
    return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }).join(' ');
}

function park(scene: K.Diorama, driver: Driver, elapsed: number) {
  const { g, f } = driver,
    { lens, points, publicTable } = f;
  const sign = g.direction;
  // The stored direction is immediately authoritative. An accent travels
  // from the player who reversed the lap in that new direction.
  const reverse =
    driver.cue && driver.cue.previous.direction !== sign && elapsed < 620;
  const origin = publicTable
    ? (points[g.seatOrder.indexOf(g.latest?.actor ?? '')]?.angle ?? 0)
    : Math.PI / 2;
  function sweep(theta: number) {
    if (!reverse) return 0;
    const phase = (((theta - origin) * sign + K.tau * 2) % K.tau) / K.tau;
    return sin(PI * limit((elapsed - phase * 405) / 207));
  }
  const road = circuitTrack(f);
  const { radius } = road;
  scene.put(lap, road.object);
  const gap = (2 * PI) / points.length;
  // Idle player lights run in CSS so the rest of the scene can sleep.
  if (publicTable)
    for (let i = 0; i < points.length * 3; i++) {
      const theta =
        points[Math.floor(i / 3)]!.angle + (gap * ((i % 3) + 1)) / 4;
      const at = road.coord(theta, 1.061);
      const pulse = sweep(theta);
      at[1] += 1 + pulse * radius * 0.065;
      const tangent = Math.atan2(
        sin(theta),
        (cos(theta) * road.object.z[2]) / road.object.x[0],
      );
      scene.put(
        arrow,
        pose(
          at,
          radius * 0.155 * (1 + pulse * 0.56),
          0,
          -Math.PI / 2 - tangent + (sign < 0 ? PI : 0),
        ),
        pulse * 0.87,
      );
    }
  for (const [i, p] of points.entries()) {
    const seat = g.seatOrder[i]!,
      active = seat === g.turnSeat;
    const place = road.coord(p.angle);
    const [cx, cy] = lens.screen(place);
    const s = carScale(f);
    const handover =
      active && driver.cue && driver.cue.previous.turnSeat !== seat
        ? sin(PI * limit(elapsed / 500))
        : 0;
    const pulse = Math.max(handover, sweep(p.angle));
    const skip =
      g.latest?.verb === 'play' &&
      g.latest.card?.kind === 'skip' &&
      g.latest.targets[0] === seat
        ? sin(PI * limit(elapsed / 551))
        : 0;
    const yaw =
      -Math.atan2(
        cos(p.angle) * road.object.z[2],
        -sin(p.angle) * road.object.x[0],
      ) + (sign < 0 ? PI : 0);
    if (active)
      scene.put(
        marker(i),
        lens.seat(
          cx,
          cy,
          place[1] + 2,
          s * (publicTable ? 1.11 : 0.94),
          lens.front - 0.57,
        ),
      );
    scene.put(
      raceCar(i),
      lens.seat(
        cx,
        cy,
        place[1] + (active ? s * 0.105 : 3) + s * pulse * 0.15,
        s * (active ? 1.087 : 0.87),
        -0.08 + pulse * 0.19,
        yaw + sign * pulse * 0.13 - skip * 0.21,
      ),
      (active ? 0.32 : 0) + pulse * 0.42 - skip * 0.35,
    );
    if (!publicTable) continue;
    const amount = Math.min(6, g.players[seat]!.handCount);
    const sx = cx + (p.dx > 0.25 ? -1 : 1) * s * 0.73;
    for (let j = 0; j < amount; j++) {
      const pos = lens.seat(
        sx + (j - (amount - 1) * 0.5) * s * 0.089,
        cy + s * 0.051,
        place[1] + s * (0.067 + 0.017 * j),
        s * 0.242,
        lens.front - 0.172,
        0.048 * (j - amount * 0.5),
      );
      scene.put(face(null), pos);
    }
  }
}
function stackOn(
  scene: K.Diorama,
  f: Frame,
  box: Box,
  card: Card | null,
  tint: number,
  turned: number,
  count: number,
) {
  const { lens } = f;
  const plane = lens.seat(
    box.x,
    box.y,
    box.w * 0.76 + 14,
    box.w,
    lens.front - 0.174,
    turned,
  );
  const layers = Math.min(9, Math.max(0, count - 1));
  scene.put(
    colorBase(tint),
    K.mount(plane, pose([0, 0.02 - layers * 0.037, 0])),
  );
  if (layers) scene.put(stack(layers), plane);
  scene.put(face(card), K.mount(plane, pose([0, 0.021, 0])));
}
function stations(scene: K.Diorama, d: Driver, elapsed: number) {
  const { g, f, focused } = d;
  const { desk, lens, w, publicTable, inner, bar, pivot, dial } = f;
  const color = g.activeColor ? pigment(g.activeColor) : ink;
  if (f.panel === 'finish') {
    const cup = Math.min(inner * 0.446, w * 0.235);
    scene.put(
      tallChest,
      lens.seat(w * 0.223, bar + inner * 0.67, 4, cup, -0.22, -0.18),
    );
    scene.put(
      lamps,
      lens.seat(
        w * 0.219,
        bar + inner * 0.739,
        23,
        cup * 0.89,
        lens.front - 0.1,
      ),
    );
    for (let i = 0; i < 2; i++)
      scene.put(
        raceCar(i),
        lens.seat(
          (0.127 + i * 0.188) * w,
          bar + inner * 0.795,
          11,
          cup * 0.44,
          -0.12,
          i ? Math.PI + 0.38 : -0.38,
        ),
      );
    return;
  }
  if (f.panel === 'dial') {
    const lift = dial * 0.49;
    scene.put(
      axle,
      lens.seat(pivot.x, pivot.y, lift, dial, lens.front - 0.115),
    );
    scene.put(
      face(g.topCard),
      lens.seat(
        pivot.x,
        pivot.y,
        lift + dial * 0.303,
        dial * 0.48,
        lens.front - 0.05,
      ),
    );
    f.buttons.forEach((b, i) =>
      scene.put(
        knob(i),
        lens.seat(b.x, b.y + 3, lift + dial * 0.292, b.w, lens.front - 0.105),
        focused === COLORS[i] ? 0.31 : 0,
      ),
    );
    const special = g.self?.hand.find((c) => c.id === d.picked);
    if (special) {
      scene.put(
        face(special),
        lens.seat(
          w * 0.178,
          bar + inner * 0.413,
          inner * 0.36,
          Math.min(w * 0.134, inner * 0.49),
          lens.front - 0.1,
          -0.13,
        ),
      );
    }
    return;
  }
  park(scene, d, elapsed);
  stackOn(scene, f, f.draw, null, 0xf3b152, -0.093, g.drawCount);
  const under =
    d.cue && g.latest?.verb === 'play' && g.latest.card && elapsed < playTime
      ? d.cue.previous
      : g;
  stackOn(
    scene,
    f,
    f.topCard,
    under.topCard,
    color,
    0.056 * sin(under.discardCount * 1.67),
    under.discardCount,
  );
  if (publicTable) {
    scene.put(
      lamps,
      lens.seat(
        w * 0.5,
        desk.y - inner * 0.241,
        29,
        Math.min(w * 0.094, inner * 0.165),
        lens.front - 0.36,
      ),
    );
  } else {
    scene.put(
      woodenBay,
      pose(lens.on(w * 0.5, f.laneY, -2), [
        w * 1.52,
        66,
        (f.tray * 1.53) / lens.s,
      ]),
    );
    for (const sign of [-1, 1]) {
      scene.put(
        pins,
        lens.seat(w * 0.5 + sign * (w * 0.5 - 12), bar + inner * 0.092, 11, 15),
      );
    }
    const badge = Math.min(inner * 0.176, w * 0.099);
    scene.put(
      faces(color),
      lens.seat(w * 0.673, f.top, 19, badge, lens.front - 0.04),
    );
  }
}
export function draw(d: Driver, now: number) {
  const { g, f, cue, held, cards, legal, focused } = d,
    { w, h, lens } = f;
  const scene = new K.Diorama(lens, -21);
  bed(scene, f);
  const elapsed = cue ? Math.max(0, now - cue.at) : Infinity;
  stations(scene, d, elapsed);
  if (f.panel === 'pit') {
    for (const [i, card] of cards.entries()) {
      const pos = f.cardBox(i),
        live = legal.has(card.id),
        lift = focused === card.id || held?.id === card.id;
      if (held?.id === card.id) continue;
      const step = lift ? -0.142 : live ? -0.08 : 0.043;
      const rotation = (i - (cards.length - 1) / 2) * 0.014;
      const incoming = cue?.travel.received.indexOf(card.id) ?? -1;
      if (
        incoming >= 0 &&
        incoming < 6 &&
        elapsed < drawDelay(incoming) + drawTime
      )
        continue;
      const old =
        cue && elapsed < 255 ? fromHand(f, cue.travel, card.id) : null;
      const k = old ? ease(limit(elapsed / 255)) : 1;
      const seat = lens.seat(
        old ? mix(old.x, pos.x, k) : pos.x,
        (old ? mix(old.y, pos.y, k) : pos.y) +
          pos.h * step -
          sin(PI * k) * pos.h * 0.047,
        20 + pos.w * 0.48 + i * 0.75,
        pos.w,
        lens.front - 0.125,
        rotation,
      );
      if (live) scene.put(halo, seat);
      scene.put(face(card), seat, lift ? 0.32 : live ? 0.12 : -0.37);
    }
    if (held) {
      const card = g.self?.hand.find((x) => x.id === held.id);
      if (card)
        scene.put(
          face(card),
          lens.seat(held.x, held.y, 122, f.cw * 1.17, lens.front - 0.14, -0.12),
          0.23,
        );
    }
  }
  if (cue && elapsed >= 0 && elapsed < 620 && f.panel !== 'finish') {
    const latest = g.latest;
    const previous = g.seatOrder.indexOf(latest?.actor ?? '');
    const peer = f.publicTable ? markerPositions(f) : [];
    if (
      latest?.card &&
      latest.verb === 'play' &&
      previous >= 0 &&
      elapsed < playTime
    ) {
      const start = source(f, g, cue.travel, peer, latest.actor, latest.card);
      const k = ease(elapsed / playTime);
      const lift = sin(k * PI);
      const spot = lens.seat(
        mix(start.x, f.topCard.x, k),
        mix(start.y, f.topCard.y, k) - lift * f.inner * 0.102,
        155,
        mix(start.w, f.topCard.w, k),
        lens.front - 0.26 * lift,
        0.056 * sin(g.discardCount * 1.67) + lift * 0.43,
      );
      scene.put(face(latest.card), spot);
    }
    if (latest?.drawCount) {
      for (let i = 0; i < Math.min(6, latest.drawCount); i++) {
        const k = limit((elapsed - drawDelay(i)) / drawTime);
        if (!k || k === 1) continue;
        const { end, card } = recipient(f, g, cue.travel, cards, peer, i);
        const flight = ease(k),
          lift = sin(k * PI);
        const pos = lens.seat(
          mix(f.draw.x, end.x, flight),
          mix(f.draw.y, end.y, flight) - lift * 0.093 * h,
          135 + i,
          mix(f.draw.w * 0.83, end.w, flight),
          lens.front - 0.14,
          -0.093 - lift * 0.47,
        );
        const flip = card ? limit((k - 0.48) / 0.39) : 0;
        const angle = PI * (flip < 0.5 ? flip : flip - 1);
        scene.put(
          face(flip < 0.5 ? null : (card ?? null)),
          K.mount(pos, pose([0, 0, 0], 1, angle)),
        );
      }
    }
    if (
      f.publicTable &&
      cue.previous.turnSeat !== g.turnSeat &&
      g.turnSeat &&
      cue.previous.turnSeat
    ) {
      const i = g.seatOrder.indexOf(cue.previous.turnSeat),
        j = g.seatOrder.indexOf(g.turnSeat);
      if (i >= 0 && j >= 0) {
        const total = f.points.length;
        const delta = ((j - i) * g.direction + total) % total;
        const angle =
          f.points[i]!.angle +
          ((delta * g.direction * K.tau) / total) * ease(elapsed / 620);
        const place = track(f, f.desk.x, f.desk.y, w * rx, ry * f.inner).coord(
          angle,
          0.913,
        );
        scene.put(foot, pose(place, f.across * 0.217), 0.45);
      }
    }
  }
  return scene;
}
