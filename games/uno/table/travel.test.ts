import { expect, it } from 'vitest';
import { context, fixture } from '../rules/test-fixtures';
import { applyAction } from '../rules/engine';
import { project } from '../rules';
import { getCard } from '../data/catalog';
import { recipient, source, transfer, fromHand } from './travel';
import { fitted } from './layout';

const state = fixture({
  a: ['red-9-a', 'red-8-b', 'green-4-a'],
  b: ['red-1-a', 'blue-2-a'],
  c: ['red-3-a'],
});
const me = { role: 'player', seatId: 'a' } as const;
const my = project(state, me);
const frame = fitted(844, 390, false, 3, 2, 'pit');
it('uses the previous manual order for the departing card and the gap, including after resizing', () => {
  const g = project(
    applyAction(state, { type: 'play', cardId: 'red-8-b' }, 'a', context()),
    me,
  );
  const order = { slots: ['red-8-b', 'green-4-a', 'red-9-a'], dial: false };
  const plan = transfer(my, g, order, g.self!.hand);
  for (const f of [frame, fitted(568, 320, false, 3, 2, 'pit')]) {
    expect(source(f, g, plan, [], 'a', g.topCard)).toEqual(f.cardBox(0, 3));
    expect(fromHand(f, plan, 'red-9-a')).toEqual(f.cardBox(2, 3));
    expect(fromHand(f, plan, 'red-8-b')).toBeUndefined();
  }
});
it('only lands a new face in the receiving seat’s visible hand', () => {
  const next = applyAction(state, { type: 'draw' }, 'a', context());
  const hand = { slots: my.self!.hand.map((c) => c.id), dial: false };
  const g = project(next, me);
  const cards = g.self!.hand;
  const plan = transfer(my, g, hand, cards);
  const card = cards.find((c) => !hand.slots.includes(c.id))!;
  expect(plan.received).toEqual([card.id]);
  const screen = fitted(844, 390, false, 3, cards.length, 'pit');
  const trip = recipient(screen, g, plan, cards, [], 0);
  expect(trip.card).toEqual(card);
  expect(trip.end).toEqual(screen.cardBox(cards.indexOf(card)));
  expect(
    recipient(
      screen,
      g,
      plan,
      cards.filter((c) => c !== card),
      [],
      0,
    ).card,
  ).toBeNull();
  for (const role of [
    { role: 'public' } as const,
    { role: 'player', seatId: 'b' } as const,
  ]) {
    const previous = project(state, role),
      after = project(next, role);
    const visible = after.self?.hand ?? [];
    const other = transfer(
      previous,
      after,
      { slots: [], dial: false },
      visible,
    );
    expect(other.received).toEqual([]);
    expect(recipient(screen, after, other, visible, [], 0).card).toBeNull();
  }
  const extra = {
    ...g,
    self: { ...g.self!, hand: [...cards, getCard('yellow-3-b')] },
  };
  expect(transfer(my, extra, hand, extra.self.hand).received).toEqual([]);
});
