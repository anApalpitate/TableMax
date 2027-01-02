import { Miniature as M } from '@tablemax/web-host';
import type { AvalonView } from '../types';
import {
  gilt,
  light,
  bronze,
  mahogany,
  knight,
  crown,
  party,
  raised,
  scroll,
} from './knights';
import { crossing, island, relic } from './relics';
const { mesh, pose, wood, glow, metal, inlay, cos, sin, tau, limit } = M;
export function geometry(w: number, h: number, host: boolean, count: number) {
  const panel = host
    ? 0
    : Math.round(limit(w * 0.271, 174, Math.max(242, h * 0.67)));
  const width = w - panel;
  const tight = h < 438 || w < 810;
  const rows = count > 6 || width / count < 95 ? 2 : 1;
  const bar = Math.round(limit(h * 0.086, width < 614 ? 54 : 44, 84));
  const spare =
    h - bar - rows * (47 + (width / Math.ceil(count / rows)) * 0.91);
  const route = host
    ? Math.round(h * (tight ? 0.285 : 0.341))
    : spare > 80
      ? Math.round(Math.min(h * 0.366, spare))
      : 0;
  const foot = host ? Math.round(limit(h * 0.091, 46, 94)) : 0;
  const top = route + bar;
  const height = (h - foot - top) / rows;
  const column = (width * 0.962) / Math.ceil(count / rows);
  const plate = Math.max(
    column >= 145 && column < 227 && height >= 159 ? 60 : 0,
    Math.round(
      limit(height * 0.246, limit(h * 0.077, 43, 101), Math.max(53, h * 0.099)),
    ),
  );
  const slots = Array.from({ length: count }, (_, i) => {
    const first = Math.ceil(count / rows),
      row = i < first ? 0 : 1,
      n = row ? count - first : first;
    const gutter = width * 0.019;
    const col = (width - 2 * gutter) / n;
    const x = gutter + col * (i - first * row + 0.5);
    const y = top + row * height;
    const base = y + height - plate;
    const size = Math.max(1, Math.min((height - plate) * 0.533, col * 0.599));
    return { x, y, w: col, h: height, base, size };
  });
  // Allow room for the flags above the islands and the badges below them.
  const routeHeight = Math.max(
    0,
    route - (tight ? 25 : Math.max(32, h * 0.056)),
  );
  const stationSize = Math.min(routeHeight * 0.303, width * 0.068);
  const stations = Array.from({ length: 5 }, (_, i) => ({
    x: (width * (i + 0.5)) / 5,
    y: routeHeight - stationSize * 0.19,
    size: stationSize,
  }));
  const control = Math.round(limit(h * 0.188, 72, 137));
  const rail = Math.round(limit(h * 0.242, 70, 182));
  const center = rail + (h - control - rail) * 0.477;
  const scale = Math.max(
    1,
    Math.min((h - control - rail) * 0.399, panel * 0.408),
  );
  return {
    w,
    h,
    tight,
    host,
    panel,
    width,
    bar,
    foot,
    route,
    plate,
    slots,
    stations,
    top,
    control,
    rail,
    scale,
    center,
  };
}
export type Frame = ReturnType<typeof geometry>;

const water = mesh((b) =>
  b.quad([-2, 0, -2], [2, 0, -2], [2, 0, 2], [-2, 0, 2], M.water),
);
const table = mesh((b) => {
  b.spin(
    [
      [-0.14, 0.92],
      [-0.11, 0.983],
      [-0.088, 1],
      [-0.04, 0.998],
      [-0.027, 1],
      [0, 0.982],
      [0.013, 0.96],
      [0.013, 0],
    ],
    [mahogany, bronze, gilt, mahogany, wood(0xc46229), gilt, wood(0x563820)],
    96,
  );
  for (const r of [0.961, 0.935, 0.902, 0.562, 0.537, 0.45, 0.262, 0.227])
    b.ring(0.013, r, 0.005, 0.005, gilt, 96);
  b.array(80, (i, a) => {
    const point = (r: number, x: number): M.V => [
      r * cos(x),
      0.015,
      r * sin(x),
    ];
    b.quad(
      point(0.912, a),
      point(0.919, a + 0.034),
      point(0.933, a),
      point(0.919, a - 0.034),
      i % 4 ? gilt : metal(0xf17c49),
    );
    if (i % 2 === 0) {
      b.tri(
        point(0.268, a - 0.064),
        point(0.268, a + 0.064),
        point(i % 4 ? 0.44 : 0.807, a),
        wood(0x644126),
      );
      b.tri(
        point(0.57, a - 0.032),
        point(0.57, a + 0.032),
        point(0.733, a),
        wood(0x452c1b),
      );
      b.rod(point(0.94, a), point(0.958, a), 0.004, light);
    }
    if (i % 5 === 0)
      b.egg(point(0.983, a), [0.021, 0.017, 0.021], inlay(0xe8562d), 5);
  });
  b.array(12, (_, a) => {
    b.tri(
      [0, 0.018, 0],
      [0.202 * cos(a), 0.018, 0.202 * sin(a)],
      [0.12 * cos(a + 0.346), 0.018, 0.12 * sin(a + 0.346)],
      gilt,
    );
  });
});
const timber = mesh((b) => b.slab(0, -0.16, 0, 3, 0.05, 4, wood(0xb66c37), 0));
const tapestry = mesh((b) => {
  b.slab(0, -0.079, 0, 1, 0.085, 1.032, 0x451a18, 0, 0.012, 0x842e26);
  b.array(22, (_, a) => {
    b.tri(
      [0, 0.008, 0],
      [0.435 * cos(a), 0.008, 0.435 * sin(a)],
      [0.435 * cos(a + 0.088), 0.008, 0.435 * sin(a + 0.088)],
      0x66212a,
    );
  });
  for (const s of [-1, 1]) {
    b.slab(s * 0.487, 0.013, 0, 0.026, 0.027, 1.04, gilt, 0);
    b.slab(s * 0.457, 0.013, 0, 0.009, 0.012, 1.04, light, 0);
  }
  for (let i = 0; i < 17; i++)
    for (const s of [-1, 1]) {
      const z = (i - 8) * 0.061,
        x = 0.422 * s;
      b.quad(
        [x - 0.023, 0.013, z],
        [x, 0.013, z + 0.026],
        [x + 0.023, 0.013, z],
        [x, 0.013, z - 0.026],
        0x99603d,
      );
    }
});
const halo = mesh((b) => {
  for (const r of [1.06, 0.996, 0.864])
    b.ring(0.015, r, 0.021, 0.038, gilt, 56);
  b.array(28, (i, a) => {
    b.local(pose([cos(a) * 0.93, 0.031, sin(a) * 0.93], 1, 0, -a), () => {
      b.tri([0.032, 0, 0], [-0.032, 0, 0], [0, 0, 0.103], i % 2 ? light : gilt);
    });
  });
});
const lightstand = mesh((b) => {
  b.spin(
    [
      [0, 0.345],
      [0.084, 0.35],
      [0.219, 0.168],
      [0.485, 0.092],
      [0.878, 0.14],
      [1, 0.323],
      [1.1, 0.315],
      [1.144, 0],
    ],
    gilt,
    12,
  );
  b.drum(1.109, 0.218, 0.542, 0xffdc85, 14);
  b.rod([0, 1.62, 0], [0, 1.739, 0], 0.033, mahogany);
  b.egg([0, 1.839, 0], [0.108, 0.219, 0.108], glow(0xff9621), 5);
  b.egg([0, 1.775, 0.059], [0.083, 0.137, 0.079], glow(0xfff286), 5);
});
const foil = mesh((b) => b.drum(0, 0.04, 0.029, light, 4));
export type Cue = {
  at: number;
  actor: string | null;
  previous: string;
  kind: string;
  mission?:
    | { count: number; failures: number; succeeded: boolean; number: number }
    | undefined;
};
export type Scene = {
  f: Frame;
  g: Pick<
    AvalonView,
    | 'seatOrder'
    | 'leader'
    | 'team'
    | 'phase'
    | 'winners'
    | 'submittedSeats'
    | 'quests'
    | 'questNumber'
    | 'assassinationTarget'
  >;
  picked: string[];
  actor: string | null | undefined;
  hover: string;
  cue: Cue | null;
};
export function draw(m: Scene, now: number) {
  const { f, g, actor, hover, picked, cue } = m;
  const { w, h, host, route, width, slots, foot } = f;
  const lens = new M.Lens(w, h, 0.615),
    d = new M.Diorama(lens, -h * 0.075, !!route);
  const elapsed = cue ? limit((now - cue.at) / 710) : 1;
  const bounce = sin(elapsed * Math.PI);
  if (route) {
    d.put(water, pose([0, d.surface, 0], Math.max(w, h) * 1.55), 0, false);
    f.stations.forEach(({ x, y, size }, i) => {
      const active =
        g.questNumber === i + 1 && !g.quests[i] && !g.winners.length;
      d.put(
        island(i),
        lens.seat(x, y, d.surface, size, 0, -0.093),
        active ? 0.31 : 0,
      );
      const next = f.stations[i + 1];
      if (next) {
        const center = lens.on((x + next.x) / 2, y, d.surface);
        const scale = lens.ratio(center);
        d.put(
          crossing,
          pose(center, [
            (next.x - x - size * 1.6) * scale,
            size * scale,
            size * scale,
          ]),
        );
      }
    });
  } else {
    d.put(timber, pose([0, 0, 0], Math.max(w, h)));
  }
  const back = lens.on(width / 2, route - 2, 0),
    front = lens.on(width / 2, h - foot + h * 0.061, 0);
  const r = width * 0.652;
  d.put(
    table,
    pose(
      [(back[0] + front[0]) / 2, -0.016 * h, (back[2] + front[2]) / 2],
      [r, h, (front[2] - back[2]) * 0.627],
    ),
  );
  if (!host) {
    const x = width + f.panel / 2;
    const backplane = lens.seat(x, h / 2, h * 0.433, 1, lens.front);
    d.piece(backplane, tapestry, pose([0, 0, 0], [f.panel, h * 0.241, h]));
    const medallion = lens.seat(x, f.center, h * 0.486, f.scale, lens.front);
    d.put(halo, medallion);
    d.piece(
      medallion,
      relic(g.phase),
      pose([0, 0.316, 0], 0.96, -1.541, 0.103, bounce * 0.28),
    );
  }
  const cols = slots.filter((s) => s.y === f.top).length;
  if (width / cols > 120 && h > 375) {
    for (const x of [width * 0.027, width * 0.973]) {
      d.put(
        lightstand,
        lens.seat(x, h - foot - 28, 0, Math.min(width * 0.045, h * 0.113)),
      );
    }
  }
  g.seatOrder.forEach((id, i) => {
    const { x, base, size } = slots[i]!;
    const chosen = picked.includes(id);
    const leader =
      id === g.leader && g.phase !== 'assassinate' && g.phase !== 'ended';
    const active = id === actor;
    const winner = g.winners.includes(id);
    const sent = g.submittedSeats.includes(id);
    const inParty =
      g.team.includes(id) && ['discussion', 'vote', 'quest'].includes(g.phase);
    const rise = chosen ? 0.143 : hover === id ? 0.085 : 0;
    const member =
      inParty && (cue?.kind === 'team' || cue?.kind === 'approved');
    const nod = member
      ? sin(Math.PI * limit((elapsed - 0.11) / 0.79))
      : cue?.actor === id
        ? bounce
        : 0;
    const parade =
      member && cue?.kind === 'approved'
        ? sin(Math.PI * limit((elapsed - 0.24) / 0.76))
        : 0;
    // All public pieces react together to an anonymous result.
    const mood = cue?.mission
      ? (cue.mission.succeeded ? 1 : -1) *
        sin(Math.PI * limit((now - cue.at - 708) / 676))
      : 0;
    const place = lens.seat(x, base - size * 0.134, 0, size);
    const stand = M.mount(
      place,
      pose(
        [
          ((width * 0.5 - x) / width) * 0.39 * parade,
          rise + 0.092 * nod + 0.12 * parade + 0.055 * mood,
          -0.17 * parade,
        ],
        1,
        0.136 * nod - 0.145 * mood,
        (0.5 - x / width) * (0.43 + parade * 0.36),
        nod * 0.092,
      ),
    );
    const lit = chosen
      ? 0.38
      : active || winner
        ? 0.119
        : hover === id
          ? 0.17
          : 0;
    d.put(knight(i), stand, lit);
    if (chosen || (active && g.phase === 'discussion') || winner)
      d.put(raised, place);
    if (leader) {
      const previous =
        cue?.previous && cue.previous !== id
          ? slots[g.seatOrder.indexOf(cue.previous)]
          : null;
      if (previous && elapsed < 1) {
        const k = M.ease(elapsed);
        d.put(
          crown,
          lens.seat(
            M.mix(previous.x, x, k),
            M.mix(previous.base, base, k) - size * (0.134 + 0.42 * bounce),
            size * 0.36 * bounce,
            size * (1 + 0.1 * bounce),
            -0.11 * bounce,
            (0.5 - x / width) * 0.43 + 0.34 * bounce,
          ),
        );
      } else d.put(crown, stand);
    }
    if (inParty)
      d.piece(stand, party, pose([0, 0, 0], 1 + (member ? 0.138 * bounce : 0)));
    if (sent) d.put(scroll, stand);
    if ((winner || active) && !cue?.mission && bounce > 0.001) {
      for (let j = 0; j < 14; j++) {
        const a = (tau * j) / 14;
        d.piece(
          place,
          foil,
          pose(
            [
              cos(a) * elapsed * 1.34,
              0.376 + sin(a) * elapsed * 0.735 + bounce,
              0.477 + sin(a) * 0.41,
            ],
            bounce * 1.7,
            a,
            a + elapsed * 8,
          ),
        );
      }
    }
  });
  return d;
}
