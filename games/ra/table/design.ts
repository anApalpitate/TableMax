import {
  type Table,
  type Tile,
  type Seat,
  type Action,
  stacks,
  eligibleLoss,
  kindOrder,
  face,
} from './domain';
import { Lens, mount, pose, type Pose, type Point } from './atelier/space';

export type Draft =
  | { kind: 'bid'; value: number }
  | { kind: 'god'; slot?: number }
  | { kind: 'loss'; faces: string[] }
  | null;

export type Mode =
  'show' | 'turn' | 'watch' | 'gift' | 'bid' | 'loss' | 'handover' | 'sale';
export type Spot = { x: number; y: number; w: number; h: number; pose: Pose };
export type Layout = ReturnType<typeof arrange>;
export type Patron = { owner: Seat; center: Spot; disks: Spot[] };

export function panel(l: Layout, side: number) {
  const w = l.gallery ? l.w * 0.222 : l.w * (l.compact ? 0.329 : 0.276);
  const h = Math.max(54, Math.min(l.h * 0.147, l.w * 0.063));
  const x = l.w * (0.5 + side * (l.gallery ? 0.229 : 0.288));
  return { x, y: l.gallery ? l.base : l.middle, w, h };
}
export function inscription(l: Layout) {
  const cargo = l.tiles.filter((s) => s.item !== null);
  const only = cargo.length === 1 ? cargo[0] : undefined;
  if (!only?.item) return;
  const adjacent = l.tiles[only.slot <= 3 ? only.slot + 2 : only.slot - 2]!;
  const w = l.scale * 2.88,
    h = Math.min(l.scale * 0.942, Math.max(49, l.w * 0.056));
  return {
    x: adjacent.x + (only.slot <= 3 ? 1 : -1) * l.scale * 0.188,
    y: adjacent.y + l.scale * 0.07,
    w,
    h,
    item: only.item,
  };
}

export function offer(t: Table, draft: Draft): Action | undefined {
  if (draft?.kind === 'bid') return t.bids.find((b) => b.disk === draft.value);
  if (draft?.kind === 'god') return t.swaps.find((a) => a.slot === draft.slot);
  if (draft?.kind === 'loss' && draft.faces.length === 2)
    return eligibleLoss(t.losses, draft.faces);
}

function chooseMode(t: Table, draft: Draft): Mode {
  if (t.game.phase === 'settlement') return 'handover';
  if (t.finished) return t.game.epoch === 1 && t.last ? 'sale' : 'handover';
  if (t.host) return 'show';
  if (!t.turn) return 'watch';
  if (t.auction) return 'bid';
  if (t.game.phase === 'disaster') return 'loss';
  if (draft?.kind === 'god' || t.game.phase === 'godChain') return 'gift';
  return 'turn';
}

export function arrange(t: Table, w: number, h: number, draft: Draft) {
  const mode = chooseMode(t, draft);
  const wide = w >= 930 && h >= 490;
  const gallery = t.host && w >= 760 && h >= 428;
  const treasury = wide && !t.host && mode !== 'sale' && mode !== 'handover';
  const host = t.host;
  const compact = h < 354 || w < 690;
  const bar = Math.max(46, Math.min(h * 0.105, Math.round(h * 0.083)));
  const lens = new Lens(w, h, gallery ? 0.725 : treasury ? 0.792 : 0.86);
  const scale = Math.min(
    w / 11.4,
    h * (gallery ? 0.149 : treasury ? 0.169 : 0.212),
  );
  const top = bar + Math.max(0, h - bar - 4.4 * scale) * 0.093;
  const vesselY = gallery
    ? h * 0.514
    : treasury
      ? h * 0.39
      : top + scale * 0.91;
  const vessel = lens.seat(w * 0.5, vesselY, 0, scale);
  const place = (object: Pose, height = 1): Spot => {
    const [x, y] = lens.screen(object.o);
    const diameter = Math.hypot(...object.x) / lens.ratio(object.o);
    return { x, y, w: diameter, h: diameter * height, pose: object };
  };
  const point = (x: number, y: number, d: number, level = 0, tilt = 0.18) =>
    place(lens.seat(x, y, level, d, lens.front - tilt));
  const deck = (i: number, x = i - 3.5) => {
    const socket = mount(
      vessel,
      pose(
        [x, 0.178, 0.018 * x * x - 0.164],
        0.967,
        lens.front - 0.365,
        -x * 0.014,
      ),
    );
    const face = mount(socket, pose([0, 0.096, -0.007], 0.966));
    return { ...place(face, 1.105), socket };
  };
  const tiles = t.game.lot.map((item, i) => ({ ...deck(i), item, slot: i }));
  const losses: { item: Tile; pieces: Tile[]; spot: Spot }[] = [];
  if (mode === 'loss') {
    const choices = new Set(
      t.losses.flatMap((a) => a.tileIds).map((id) => face(id).face),
    );
    const groups = stacks(t.me!.held.filter((a) => choices.has(a.face)));
    const step = Math.min(scale * 1.15, (w - 26) / groups.length);
    for (const [i, stack] of groups.entries()) {
      const x = w * 0.5 + step * (i + 0.5 - groups.length * 0.5);
      const spot = point(x, vesselY, step * 0.89, scale * 0.52);
      losses.push({ ...stack, spot: { ...spot, h: spot.h * 1.13 } });
    }
  }
  const base = h * (gallery ? 0.839 : treasury ? 0.846 : 0.808);
  const faceSize = Math.min(scale * 1.18, h * (treasury ? 0.176 : 0.199));
  const middle = gallery
    ? h * 0.793
    : treasury
      ? h * 0.6
      : Math.max(h * 0.539, vesselY + scale * 1.19);
  const center = point(
    w * 0.5,
    middle,
    Math.min(scale * (gallery ? 1.22 : 1.08), h * (treasury ? 0.158 : 0.183)),
    scale * 0.45,
    0.26,
  );
  const quay = lens.seat(
    w * 0.5,
    base + scale * (gallery ? 0.13 : 0.499),
    -0.39 * scale,
    Math.max(w * 0.105, h * 0.202),
    0.047,
  );
  const coins: Spot[] = [];
  const seats: Patron[] = [];
  if (gallery) {
    const n = t.game.players.length;
    const step = Math.min(w * 0.259, (w * 0.808) / n);
    const r = Math.min(step * 0.928, h * 0.251);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) * step;
      const y = h * 0.252 + h * 0.02 * (x / (step * n * 0.5)) ** 2;
      const owner = t.game.players[i]!;
      const disks = t.disks(owner);
      const q = Math.min(
        r * (disks.length === 4 ? 0.233 : 0.288),
        (step * 0.86) / disks.length,
      );
      seats.push({
        owner,
        center: point(w * 0.5 + x, y, r, scale * 0.318, 0.1),
        disks: disks.map((_, j) =>
          point(
            w * 0.5 + x + (j + 0.5 - disks.length / 2) * q * 1.012,
            y + r * 0.125,
            q * 0.93,
            scale * 0.48,
            0.06,
          ),
        ),
      });
    }
  }
  if (t.me) {
    const count = t.disks(t.me).length;
    const auction = mode === 'bid';
    const free = mode === 'watch';
    const centerX = w * (auction ? 0.5 : free ? 0.265 : 0.193);
    const area = auction ? w * 0.558 : free ? w * 0.413 : w * 0.328;
    const diameter = Math.min(
      area / (count + 0.5),
      faceSize * (auction ? 1.145 : free ? 0.95 : 0.88),
    );
    const step = Math.min(
      diameter * (auction ? 1.39 : 1.19),
      (area - diameter) / Math.max(1, count - 1),
    );
    for (let i = 0; i < count; i++) {
      const dx = i + 0.5 - count * 0.5;
      const y = base + (auction ? 0.068 * dx ** 2 : -0.1) * diameter;
      const p = lens.seat(
        centerX + dx * step,
        y,
        0.18 * scale,
        diameter,
        lens.front - 0.286,
        dx * 0.068,
      );
      coins.push(place(p));
    }
  }
  const hasGod = t.swaps.length > 0;
  const bag = point(
    w * 0.821,
    base - h * 0.005,
    faceSize * 1.242,
    scale * 0.36,
    0.14,
  );
  const call = point(
    w * (hasGod ? 0.592 : 0.55),
    base - h * 0.013,
    faceSize * 1.157,
    scale * 0.321,
    0.19,
  );
  const god = point(
    w * 0.414,
    base - h * 0.016,
    faceSize * 0.79,
    scale * 0.335,
    0.18,
  );
  const shrine = point(w * 0.267, base, faceSize, scale * 0.35, 0.09);
  const taken = point(w * 0.51, base, faceSize, scale * 0.35, 0.09);
  const hands: [Point, Point] = [
    [w * 0.109, base],
    [w * 0.891, base],
  ];
  const stores = kindOrder.slice(0, 7).map((kind, i) => {
    const cards = t.me?.held.filter((card) => card.kind === kind) ?? [];
    const size = Math.min(h * 0.09, w * 0.066);
    const step = Math.min(w * 0.122, h * 0.24);
    return {
      kind,
      cards,
      spot: point(
        w * 0.5 + (i - 3) * step,
        h * 0.157,
        size,
        scale * 0.47,
        0.105,
      ),
    };
  });
  const trophy = point(
    w * 0.5,
    h * (gallery ? 0.586 : 0.405),
    Math.min(w * 0.178, h * (gallery ? 0.178 : 0.252)),
    scale * 0.63,
    0.061,
  );
  const tribute = [-1, 1].map((sign) =>
    point(
      w * (0.5 + sign * 0.275),
      h * (gallery ? 0.545 : 0.356),
      Math.min(w * 0.156, h * (gallery ? 0.232 : 0.284)),
      scale * 0.52,
      0.18,
    ),
  );
  const receiptY = h * (gallery ? 0.739 : 0.62);
  const handover = point(
    w * (gallery ? 0.204 : 0.201),
    h * (gallery ? 0.63 : 0.47),
    Math.min(w * 0.17, h * (gallery ? 0.202 : 0.236)),
    scale * 0.52,
    0.15,
  );
  return {
    mode,
    lens,
    w,
    h,
    host,
    gallery,
    treasury,
    wide,
    compact,
    bar,
    scale,
    vesselY,
    vessel,
    tiles,
    losses,
    coins,
    seats,
    quay,
    center,
    base,
    middle,
    bag,
    call,
    god,
    shrine,
    taken,
    hasGod,
    hands,
    stores,
    trophy,
    tribute,
    receiptY,
    handover,
  };
}
