import type { Entry, Face, Field } from './field';
import { type Layout, type Rect, mid } from './layout';
export type Flight = {
  from: Rect;
  to: Rect;
  face: Face | null;
  phase: 'deal' | 'turn' | 'move' | 'return' | 'refill' | 'draw';
  lane: number;
  delay: number;
  span: number;
  flip: boolean;
};

// Only the current authorized projection supplies a face. In particular, a
// private inspection, the previous hand and discarded history are not inputs.
export function pathsFor(
  t: Pick<Field, 'me' | 'order' | 'publicTable' | 'game'>,
  l: Layout,
  entry: Entry,
) {
  const a = entry.action;
  const routes: Flight[] = [];
  if (
    !a ||
    t.game.roundResult ||
    ['peek', 'close-peek', 'decline'].includes(a.verb)
  )
    return routes;
  const at = (seat: string, index: number) =>
    (t.publicTable
      ? l.boards[t.order.indexOf(seat)]
      : seat === t.me
        ? l.boards[0]
        : undefined
    )?.slots[index];
  const publicFace = (seat: string, index: number) => {
    const item = t.game.boards[seat]?.[index];
    return item?.faceUp ? item.card : null;
  };
  // Hold a card over the stand at the same size as the actual pile.
  const sw = Math.min(l.stage.h * 0.46, l.stage.w * 0.53);
  const hand = {
    x: mid(l.stage) - sw / 2,
    y: l.stage.y + l.stage.h * 0.42 - sw * 0.7,
    w: sw,
    h: sw * 1.4,
  };
  const [deck, discard] = l.sources as [Rect, Rect];
  const add = (
    from: Rect,
    to: Rect,
    face: Face | null,
    phase: Flight['phase'],
    lane = 1,
    delay = 0,
    span = 410,
    flip = false,
  ) => {
    routes.push({
      from,
      to,
      face,
      phase,
      lane,
      delay,
      span,
      flip: !!face && flip,
    });
  };
  if (a.verb === 'draw') {
    if (t.game.held)
      add(
        a.source === 'discard' ? discard : deck,
        hand,
        t.game.held,
        'draw',
        1,
        0,
        360,
        a.source === 'deck',
      );
    return routes;
  }
  if (a.verb === 'deal') {
    const n = t.publicTable ? t.order.length : 1;
    for (let i = 0; i < n; i++) {
      const board = l.boards[i];
      if (!board) continue;
      board.slots.forEach((slot, j) =>
        add(deck, slot, null, 'deal', 1, j * 58 + i * 24, 290),
      );
    }
    return routes;
  }
  if (a.verb === 'discard') {
    if (t.publicTable || a.actor === t.me)
      add(hand, discard, t.game.discardTop, 'return', -1);
    return routes;
  }
  const refill = a.verb === 'rocket-refill';
  if (refill && (t.publicTable || a.actor === t.me))
    add(hand, discard, null, 'return', -1, 0, 290);
  for (const { seat, slots } of a.targets) {
    const [first, second] = slots;
    if (first === undefined) continue;
    const target = at(seat, first);
    if (!target) continue;
    const face = publicFace(seat, first);
    if (a.verb === 'swap' && second !== undefined) {
      const other = at(seat, second);
      if (other) {
        add(other, target, face, 'move', 1, 0, 470);
        add(target, other, publicFace(seat, second), 'move', -1, 0, 470);
      }
    } else if (a.verb === 'initial-flip') {
      add(target, target, face, 'turn', 1, 0, 320, true);
    } else if (refill) {
      const order =
        entry.effect?.discardSources.findIndex(
          (s) => s !== '@held' && s.seat === seat,
        ) ?? 0;
      const stagger = t.publicTable ? Math.max(0, order - 1) * 45 : 0;
      add(target, discard, null, 'return', -1, stagger, 285);
      add(deck, target, face, 'refill', 1, 305 + stagger, 350, true);
    } else if (['replace', 'mew-target', 'zapdos-pass'].includes(a.verb)) {
      const removed = entry.effect?.discardSources.some(
        (s) => s !== '@held' && s.seat === seat && s.slot === first,
      );
      // The discard can be inserted at the bottom. Never infer a face from
      // discardTop for an outgoing slot. Relay cards turn only at the stand.
      add(target, removed ? discard : hand, null, 'return', -1, 0, 340);
      add(hand, target, face, 'move', 1, 60, 390);
    }
  }
  return routes;
}
