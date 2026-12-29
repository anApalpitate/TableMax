import type { Card, UnoView } from '../types';
import type { Box, Frame } from './layout';

export interface HandSnapshot {
  slots: string[];
  dial: boolean;
}
export type Anchor = { x: number; y: number };
export type Transfer = {
  from: HandSnapshot;
  to: string[];
  received: string[];
  rivals: Map<string, Anchor>;
};

// A draw can expose a new face only at the recipient's own, visible slot.
// Challenge evidence never contributes to either the hand or a flight.
export function transfer(
  previous: UnoView,
  game: UnoView,
  from: HandSnapshot,
  cards: Card[],
): Transfer {
  const rivals = new Map<string, Anchor>();
  const event = game.latest;
  const empty = {
    from: { slots: [], dial: false },
    to: [],
    received: [],
    rivals,
  };
  if (
    !game.self ||
    !previous.self ||
    game.self.seatId !== previous.self.seatId ||
    previous.roundNumber !== game.roundNumber ||
    game.phase !== 'playing'
  )
    return empty;
  const old = new Set(previous.self.hand.map((c) => c.id));
  const to = cards.map((c) => c.id);
  const received =
    event &&
    event.drawCount > 0 &&
    (event.targets[0] ?? event.actor) === game.self.seatId
      ? game.self.hand.filter((c) => !old.has(c.id)).map((c) => c.id)
      : [];
  return {
    from,
    to,
    received: received.length === event?.drawCount ? received : [],
    rivals,
  };
}

export function anchorRivals(
  motion: Transfer,
  root: HTMLElement,
  game: UnoView,
) {
  if (!game.self || !game.latest) return;
  const bounds = root.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  for (const id of [game.latest.actor, game.latest.targets[0]]) {
    if (!id || id === game.self.seatId) continue;
    const no = game.seatOrder.indexOf(id) + 1;
    const rival = root.querySelector(
      '.u8-rival[data-seat="' + no + '"] .u8-driver',
    );
    if (!rival) continue;
    const b = rival.getBoundingClientRect();
    const x = (b.x + b.width / 2 - bounds.x) / bounds.width;
    if (b.width > 0 && x > 0 && x < 1)
      motion.rivals.set(id, {
        x,
        y: (b.y + b.height / 2 - bounds.y) / bounds.height,
      });
  }
}

export function fromHand(f: Frame, motion: Transfer, id: string) {
  const i = motion.from.slots.indexOf(id);
  if (i < 0 || !motion.to.includes(id) || motion.received.includes(id)) return;
  return f.cardBox(i, motion.from.slots.length);
}
export function source(
  f: Frame,
  g: UnoView,
  motion: Transfer,
  peer: Anchor[],
  id?: string | null,
  card?: Card,
): Box {
  const actor = id ?? '';
  const publicPos = peer[g.seatOrder.indexOf(actor)];
  const mine = g.self?.seatId === actor;
  if (mine && card) {
    if (motion.from.dial) {
      const w = Math.min(f.w * 0.134, f.inner * 0.49);
      return { x: f.w * 0.178, y: f.bar + f.inner * 0.413, w, h: w * 1.375 };
    }
    const i = motion.from.slots.indexOf(card.id);
    if (i >= 0) return f.cardBox(i, motion.from.slots.length);
  }
  const rival = motion.rivals.get(actor);
  const center =
    f.publicTable && publicPos
      ? publicPos
      : mine
        ? { x: f.w * 0.5, y: f.laneY }
        : rival
          ? { x: rival.x * f.w, y: rival.y * f.h }
          : { x: f.w * 0.5, y: f.bar * 0.5 };
  return {
    x: center.x,
    y: center.y,
    w: f.topCard.w * 0.55,
    h: f.topCard.h * 0.55,
  };
}

export const drawDelay = (i: number) => 40 * i;
export const drawTime = 358;
export const playTime = 402;
export function recipient(
  f: Frame,
  g: UnoView,
  motion: Transfer,
  cards: Card[],
  peer: Anchor[],
  i: number,
) {
  const next = motion.received[i];
  const index = next ? cards.findIndex((card) => card.id === next) : -1;
  const landed = index >= 0 && motion.to[index] === next;
  const owner = g.latest?.targets[0] ?? g.latest?.actor;
  const seat = source(f, g, motion, peer, owner);
  return {
    end: landed
      ? f.cardBox(index)
      : { ...seat, x: seat.x + i * 4, w: f.draw.w * 0.32, h: f.draw.h * 0.32 },
    card: landed ? cards[index] : null,
  };
}
