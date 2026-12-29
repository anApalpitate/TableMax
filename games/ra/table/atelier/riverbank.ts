import { type Table, face, paid } from '../domain';
import type { Draft, Layout, Spot } from '../design';
import type { passage } from '../arrival';
import type { Receipt } from '../feedback';
import { Diorama } from './kiln';
import { barque, quay, river, roundel, shrine } from './shipyard';
import {
  sun as sunDisc,
  lotus,
  papyrus,
  rushes,
  stoneFace,
  disk,
  choiceLight,
  socket,
  berth,
  wings,
  faceDown,
  rune,
} from './relics';
import { guardian, idol, satchel } from './keepers';
import { grounds } from './gardens';
import {
  ease,
  limit,
  mix,
  mount,
  PI,
  pose,
  sin,
  type Point,
  type Pose,
} from './space';

export type Grasp = { id: string; point: Point };
export type Stage = {
  table: Table;
  layout: Layout;
  plan: ReturnType<typeof passage>;
  draft: Draft;
  receipt?: Receipt | undefined;
  hold?: Grasp | undefined;
  hover?: string | undefined;
  selectedSeat?: string | undefined;
  nudge: boolean;
  still: boolean;
};

function placement(
  stage: Stage,
  spot: Spot,
  identity: string,
  selected: boolean,
  weight = 0.143,
) {
  const { hold, hover, layout: l } = stage;
  if (hold?.id === identity) {
    const [x, y] = hold.point;
    return l.lens.seat(
      x,
      y - spot.w * 0.27,
      l.scale * 1.74,
      spot.w * 1.13,
      l.lens.front - 0.063,
      0,
      -0.055,
    );
  }
  const lift = selected ? weight : hover === identity ? 0.076 : 0;
  return lift
    ? mount(
        spot.pose,
        pose([0, lift, -lift * 0.255], 1 + lift * 0.13, 0.35 * lift),
      )
    : spot.pose;
}

export function port(stage: Stage, now: number) {
  const { table: t, layout: l, draft, receipt } = stage;
  const { w, h, lens, scale: u, gallery, mode } = l;
  const scene = new Diorama(lens, -u * 0.92);
  const surface = scene.surface;
  const moving = receipt && now - receipt.at < 1160 ? receipt : undefined;
  const elapsed = moving ? now - moving.at : 1200;
  const progress = limit(elapsed / 760);
  const {
    won,
    swap,
    owner,
    own,
    oldDisk,
    epoch,
    sun,
    podium: arrival,
    start,
  } = stage.plan;
  const exchanging = !!moving && stage.plan.exchange;
  const receiving = exchanging && progress < 0.884;
  const salute =
    moving && owner && !stage.still
      ? sin(PI * limit((elapsed - 225) / 850))
      : 0;
  const sample = (key: string) => (stage.hover === key ? 0.34 : 0);
  scene.put(river, pose([0, surface, 0], w * 1.74), 0, false);
  grounds(scene, l);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < (gallery ? 6 : 4); i++) {
      const x = w * 0.5 + sign * (w * 0.506 - u * (0.18 + i * 0.43));
      const y = l.middle + u * (0.041 + sin(i * 2.1) * 0.245);
      scene.put(
        lotus(i % 2),
        lens.seat(x, y, surface, u * (0.705 - i * 0.068), 0.04, i * 43),
      );
    }
    scene.put(
      rushes,
      lens.seat(
        w * 0.5 + sign * w * 0.479,
        l.middle + 0.24 * u,
        surface,
        1.24 * u,
      ),
    );
  }
  if (!t.finished) scene.put(quay, l.quay);
  else
    scene.put(
      quay,
      lens.seat(
        w * 0.5,
        h * (l.gallery ? 0.928 : 0.897),
        -0.36 * u,
        Math.max(w * 0.111, h * 0.2),
      ),
    );
  for (const seat of l.seats) {
    const { owner: p, center: point } = seat;
    const c = t.tint(p.seat),
      i = t.order(p.seat),
      active = p.seat === t.game.actor;
    const bid = t.announced(p)?.disk;
    const podium = lens.seat(
      point.x,
      point.y + 0.07 * point.w,
      u * 0.26,
      point.w,
    );
    scene.put(shrine(c), podium, active ? 0.31 : 0);
    const saluteHere = owner === seat ? salute : 0;
    const lift = (active ? 0.068 : 0) + saluteHere * 0.056;
    const shape = lens.seat(
      point.x,
      point.y - point.w * (0.26 + lift * 0.45),
      u * 0.58,
      point.w * (0.456 + lift),
      -lens.angle * 0.54 + saluteHere * 0.18,
      -0.05 * i + 0.09,
    );
    scene.put(guardian((i << 24) | c), shape, active ? 0.225 : 0);
    for (const [k, spot] of seat.disks.entries()) {
      const d = t.disks(p)[k] ?? -1;
      if (receiving && oldDisk === spot) continue;
      const raised = bid === d;
      scene.put(
        disk(d),
        mount(spot.pose, pose([0, raised ? 0.278 : 0.012, 0])),
        raised ? 0.47 : d === -1 ? -0.3 : 0,
      );
    }
  }
  if (l.treasury) {
    for (const { spot, cards } of l.stores) {
      if (cards.length) {
        const card = cards[0]!;
        for (let j = Math.min(3, cards.length) - 1; j >= 0; j--)
          scene.piece(
            spot.pose,
            stoneFace(card.face),
            pose(
              [-0.079 - j * 0.033, -j * 0.048, j * 0.07],
              0.865,
              0.012,
              j * 0.06,
            ),
          );
      } else scene.put(berth, spot.pose);
    }
  }
  if (mode === 'sale' && t.last) {
    const winner = t.last.winner;
    const guard = guardian((t.order(winner) << 24) | t.tint(winner));
    const { x, y, w: d } = l.trophy;
    scene.put(
      shrine(t.tint(winner)),
      lens.seat(x, y + 0.291 * d, u * 0.093, d * 1.77),
    );
    scene.put(
      guard,
      lens.seat(
        x - 0.349 * d,
        y - 0.155 * d,
        u * 0.57,
        d * 1.163,
        -lens.angle * 0.59,
        0.19,
      ),
    );
    for (const [i, p] of l.tribute.entries()) {
      const value = i === 0 ? paid(t.last) : t.last.received;
      if (!value) continue;
      scene.put(i === 0 ? wings : roundel(t.tint(winner)), p.pose);
      scene.put(disk(value), p.pose);
    }
    t.last.tiles?.forEach((id, i) => {
      const size = d / (t.last!.tiles?.length ?? 1);
      const target = lens.seat(
        x + 0.375 * d + i * size,
        y + 0.051 * d,
        u * 0.83,
        size * 0.808,
        lens.front - 0.185,
        0,
        0.074,
      );
      scene.put(stoneFace(face(id).face), target);
    });
    return scene;
  }
  if (mode === 'handover') {
    const selected =
      t.get(stage.selectedSeat) ??
      t.me ??
      t.get(t.game.winner) ??
      t.actor ??
      t.game.players[0]!;
    const { x, y, w: d } = l.handover;
    scene.put(
      shrine(t.tint(selected.seat)),
      lens.seat(x, y + d * 0.262, u * 0.136, d * 1.824),
    );
    scene.put(
      guardian((t.order(selected.seat) << 24) | t.tint(selected.seat)),
      lens.seat(
        x,
        y - d * 0.088,
        u * 0.86,
        d * 1.193,
        -lens.angle * 0.64,
        0.18,
      ),
    );
    const size = Math.min(d * 0.583, (w * 0.321) / selected.disks.length);
    selected.disks.forEach((v, i) => {
      const dx = i + 0.5 - selected.disks.length * 0.5;
      const p = lens.seat(
        x + dx * size * 1.098,
        y + d * 0.535 + Math.abs(dx) * 0.039 * d,
        u * 0.77,
        size,
        lens.front - 0.155,
        dx * 0.093,
      );
      scene.put(disk(v), p);
    });
    return scene;
  }
  // The prow pitches gently while the deck's hit areas stay stationary.
  const pitch =
    stage.nudge && moving ? sin(PI * limit(elapsed / 450)) * 0.06 : 0;
  if (moving && sun && !epoch) {
    // A sun token climbs from the prow rather than replacing a lot tile.
    const k = limit(elapsed / 795);
    if (k < 1) {
      const point = lens.seat(
        mix(w * 0.907, w * 0.62, ease(k)),
        mix(l.vesselY, l.bar * 0.8, k) - sin(k * PI) * u * 0.57,
        u * 0.91,
        u * (0.81 - 0.35 * k),
        lens.front - 0.08,
        0,
        k * 1.1,
      );
      scene.put(sunDisc, point, 0.68);
    }
  }
  barque(scene, pitch ? mount(l.vessel, pose([0, 0, 0], 1, pitch)) : l.vessel);
  if (mode === 'loss') {
    for (const { item, spot } of l.losses) {
      const picked =
        draft?.kind === 'loss'
          ? draft.faces.filter((f) => f === item.face).length
          : 0;
      if (picked) scene.put(rune, mount(spot.pose, pose([0, -0.17, 0], 1.086)));
      scene.put(
        stoneFace(item.face),
        placement(stage, spot, 'loss-' + item.face, !!picked, 0.195),
        picked ? 0.345 : 0,
      );
    }
  } else {
    for (const { item, slot, socket: base, ...spot } of l.tiles) {
      if (!item) {
        scene.put(berth, base);
        continue;
      }
      const highlighted = draft?.kind === 'god' && draft.slot === slot;
      const possible = mode === 'gift' && t.swaps.some((a) => a.slot === slot);
      if (highlighted || possible) {
        scene.put(
          rune,
          mount(base, pose([0, -0.033, 0], 1.019)),
          highlighted ? 0.52 : -0.184,
        );
      }
      const drawing = moving?.tile?.id === item.id && progress < 0.64;
      let stone = placement(stage, spot, 'tile-' + slot, highlighted, 0.139);
      if (drawing) {
        const k = ease(progress / 0.64);
        const x = mix(l.bag.x, spot.x, k),
          y = mix(l.bag.y, spot.y, k) - u * 0.81 * sin(k * PI);
        stone = lens.seat(
          x,
          y,
          mix(1.32, 0.28, k) * u,
          spot.w * (1 + 0.28 * sin(k * PI)),
          lens.front - 0.23 + (1 - k) * PI * 0.65,
          0,
          (1 - k) * 0.19,
        );
      }
      scene.put(
        stoneFace(item.face),
        stone,
        highlighted
          ? 0.4
          : mode === 'gift' && !possible
            ? -0.66
            : sample('tile-' + slot),
      );
    }
  }
  if (mode !== 'loss') {
    scene.put(wings, l.center.pose);
    if (!exchanging || progress >= 0.703)
      scene.put(disk(t.game.center), l.center.pose, sample('center'));
  }
  if (mode === 'bid' || mode === 'turn' || mode === 'watch') {
    const values = t.me ? t.disks(t.me) : [];
    for (const [i, p] of l.coins.entries()) {
      const v = values[i] ?? -1;
      const spent = i >= (t.me?.disks.length ?? 0);
      const canBid = t.bids.some((b) => b.disk === v);
      const selected = draft?.kind === 'bid' && draft.value === v;
      const blocked = mode === 'bid' && !canBid;
      const k = 'disk-' + v;
      scene.put(socket, p.pose);
      if (receiving && p === oldDisk) continue;
      if (selected) scene.put(choiceLight, p.pose);
      const top = placement(stage, p, k, selected, 0.24);
      scene.put(
        disk(v),
        mount(top, pose([0, 0.041, 0])),
        spent ? -0.875 : blocked ? -0.64 : selected ? 0.54 : sample(k),
      );
    }
  }
  if (mode === 'turn') {
    if (t.simple('draw')) {
      const bag = l.bag.pose;
      const base = mount(
        bag,
        pose([0, -0.16, 0.126], 0.89, -lens.front - 0.37, -0.13),
      );
      scene.put(satchel, base, sample('draw'));
      if (stage.hold?.id === 'draw') {
        const [x, y] = stage.hold.point;
        const free = l.tiles.find((slot) => !slot.item);
        if (free)
          scene.put(rune, mount(free.socket, pose([0, -0.024, 0], 1.07)));
        scene.put(
          faceDown,
          lens.seat(
            x,
            y - u * 0.24,
            u * 1.34,
            u * 0.92,
            lens.front - 0.1,
            0,
            -0.107,
          ),
        );
      } else
        scene.piece(
          base,
          faceDown,
          pose([0, 0.59, 0.027], 0.496, 1.4, 0.17, -0.211),
        );
    }
    const statue = placement(stage, l.call, 'invoke', false);
    scene.put(
      idol,
      mount(statue, pose([0, -0.08, 0.15], 0.776, -lens.front - 0.274, 0.15)),
      sample('invoke'),
    );
    if (l.hasGod)
      scene.put(
        stoneFace('god'),
        placement(stage, l.god, 'god', false),
        sample('god'),
      );
  }
  if (mode === 'gift') {
    scene.put(
      stoneFace('god'),
      placement(stage, l.shrine, 'god', false),
      sample('god'),
    );
  }
  if (mode === 'loss' && t.game.pending) {
    scene.put(stoneFace(t.game.pending.tile.face), l.center.pose);
    if (draft?.kind === 'loss') {
      draft.faces.forEach((f, i) => {
        scene.put(
          stoneFace(f),
          lens.seat(
            l.taken.x + (i - 0.5) * u * 1.211,
            l.taken.y,
            u * 0.59,
            u * 0.938,
            lens.front - 0.14,
          ),
        );
      });
    }
  }
  if (mode === 'show') {
    // No guardian doubles as scenery. A lotus standard flanks the empty
    // sides of the barge until a real offer or a transfer occupies the slot.
    function standard(x: number, turn: number) {
      const stand = lens.seat(
        x,
        l.base + 0.056 * u,
        0.33 * u,
        u * 0.771,
        -lens.angle * 0.45,
        turn,
      );
      scene.put(papyrus, stand);
      scene.piece(stand, lotus(0), pose([0, 0.344, 0], 0.735, -0.04, turn));
    }
    const high = t.lead;
    const left = lens.seat(
      w * 0.099,
      l.base,
      0.35 * u,
      u * 1.08,
      lens.front - 0.19,
    );
    const right = lens.seat(
      w * 0.897,
      l.base,
      0.35 * u,
      u * 1.08,
      lens.front - 0.19,
    );
    if (high?.disk) {
      scene.put(roundel(t.tint(high.seat)), left);
      scene.put(disk(high.disk), left);
    } else if (
      t.last?.winner &&
      t.last.tiles?.length &&
      !t.auction &&
      !(moving && won && elapsed < 775)
    ) {
      const goods = t.last.tiles.slice(-3);
      goods.forEach((id, i) =>
        scene.piece(
          left,
          stoneFace(face(id).face),
          pose(
            [(i - goods.length * 0.5 + 0.5) * 0.28, 0.051 * i, 0],
            0.8,
            0,
            i * 0.105 - 0.14,
          ),
        ),
      );
    } else standard(w * 0.102, 0.26);
    if (t.game.pending) scene.put(stoneFace(t.game.pending.tile.face), right);
    else if (t.auction) standard(w * 0.9, -0.26);
    else
      scene.put(
        satchel,
        lens.seat(
          w * 0.897,
          l.base,
          0.31 * u,
          u * 1.24,
          -lens.angle * 0.31,
          -0.208,
        ),
      );
  }
  if (moving && won && exchanging) {
    if (progress < 0.703) {
      const k = ease(progress / 0.703);
      const target = flight(
        l,
        start ? [start.x, start.y] : arrival,
        [l.center.x, l.center.y],
        k,
        start?.w ?? u * 0.75,
        l.center.w,
        1,
      );
      scene.put(disk(t.game.center), target, 0.34);
    }
    if (receiving) {
      const k = ease(progress / 0.884);
      // Turn the old central disk face down before it joins another seat.
      const flip = own ? 0 : limit((k - 0.43) / 0.39);
      const target = flight(
        l,
        [l.center.x, l.center.y],
        oldDisk ? [oldDisk.x, oldDisk.y] : arrival,
        k,
        l.center.w,
        oldDisk?.w ?? u * 0.42,
        -1,
      );
      const angle = flip < 0.5 ? PI * flip : PI * (flip - 1);
      scene.put(
        disk(flip < 0.5 ? won.disk : -1),
        mount(target, pose([0, 0, 0], 1, angle)),
      );
    }
  }
  if (moving && (won || swap)) {
    const pieces = won?.tiles ?? (swap ? [swap] : []);
    pieces.forEach((piece, i) => {
      const p = l.tiles[piece.slot]!;
      const t0 = limit((elapsed - 126 - i * 48) / 626);
      if (t0 === 1) return;
      const actual = face(piece.id);
      const store =
        own && l.treasury
          ? l.stores.find((s) => s.kind === actual.kind)?.spot
          : undefined;
      const delivery: Point = store
        ? [store.x, store.y]
        : [arrival[0] + (i - (pieces.length - 1) / 2) * u * 0.12, arrival[1]];
      const trajectory = flight(
        l,
        [p.x, p.y],
        delivery,
        ease(t0),
        p.w,
        store?.w ?? u * 0.287,
        0,
      );
      scene.put(stoneFace(actual.face), trajectory, 0.16);
    });
  }
  return scene;
}

function flight(
  l: Layout,
  from: Point,
  to: Point,
  k: number,
  a: number,
  b: number,
  lane: number,
): Pose {
  const lift = sin(k * PI);
  return l.lens.seat(
    mix(from[0], to[0], k) + l.scale * 0.64 * lane * lift,
    mix(from[1], to[1], k) - l.scale * 0.69 * lift,
    l.scale * (0.78 + lift),
    mix(a, b, k),
    l.lens.front - 0.123 + 0.32 * lift,
    -0.29 * lift,
  );
}
