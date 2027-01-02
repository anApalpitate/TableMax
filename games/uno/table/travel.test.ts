import { expect, it } from 'vitest';
import { context, fixture } from '../rules/test-fixtures';
import { applyAction } from '../rules/engine';
import { legalActions, project } from '../rules';
import type { TableProps } from '@tablemax/web-host';
import { draw, raceLap } from './circuit';
import { raceCar } from './toys';
import { decisions } from './decisions';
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

it('guides the acting player to draw only when no card is playable', () => {
  const mustDraw = fixture({ a: ['blue-9-a'], b: ['red-9-a'] });
  const guide = (s: typeof state, id: string) => {
    const g = project(s, { role: 'player', seatId: id });
    return decisions({
      view: {
        gameView: g,
        seats: [],
        actions: legalActions(s, id),
        lifecycleActions: [],
      },
    } as unknown as TableProps).drawOnly;
  };
  expect(guide(mustDraw, 'a')).toBe(true);
  expect(guide(mustDraw, 'b')).toBe(false);
  expect(guide(state, 'a')).toBe(false);
});

it('guides a forced penalty only when the turn has no stacking or challenge option', () => {
  const penalty = (reply: string, card = 'red-draw-two-a') => {
    const start = fixture({
      a: [card, 'yellow-3-a', 'red-9-b'],
      b: [reply, 'green-1-a'],
      c: ['blue-9-a'],
    });
    start.setup = { drawPenaltyStacking: true, catchUnoDelayMs: 0 };
    const s = applyAction(
      start,
      {
        type: 'play',
        cardId: card,
        ...(card.startsWith('wild') ? { color: 'green' as const } : {}),
      },
      'a',
      context(),
    );
    return (id: string) =>
      decisions({
        view: {
          gameView: project(s, { role: 'player', seatId: id }),
          seats: [],
          actions: legalActions(s, id),
          lifecycleActions: [],
        },
      } as unknown as TableProps);
  };
  const forced = penalty('green-8-a');
  expect(forced('b')).toMatchObject({
    penaltyOnly: true,
    drawOnly: false,
    cost: 2,
  });
  expect(forced('a').penaltyOnly).toBe(false);
  expect(penalty('blue-draw-two-a')('b').penaltyOnly).toBe(false);
  expect(penalty('green-8-a', 'wild-draw-four-1')('b').penaltyOnly).toBe(false);
});

it.each([false, true])(
  'draws one car per player and reverses the lights without moving the seats (public=%s)',
  (publicTable) => {
    for (const [w, h] of [
      [568, 320],
      [844, 390],
      [1280, 720],
    ] as const)
      for (let n = 2; n <= 6; n++) {
        const hands = Object.fromEntries(
          Array.from({ length: n }, (_, i) => [
            'seat' + i,
            ['red-' + (i + 1) + '-b'],
          ]),
        );
        const g = project(
          fixture(hands),
          publicTable
            ? { role: 'public' }
            : { role: 'player', seatId: 'seat0' },
        );
        const f = fitted(
          w,
          h,
          publicTable,
          n,
          publicTable ? 0 : 1,
          publicTable ? 'track' : 'pit',
        );
        const turn = raceLap(f, 1);
        const back = raceLap(f, -1);
        expect(turn.cars).toHaveLength(n);
        expect(turn.lights.length).toBeGreaterThanOrEqual(n);
        const bottom = publicTable ? f.h : f.h - f.tray - 46;
        expect(back.cars.map((p) => [p.x, p.y])).toEqual(
          turn.cars.map((p) => [p.x, p.y]),
        );
        for (const [i, light] of turn.lights.entries()) {
          expect(Math.cos(light.angle - back.lights[i]!.angle)).toBeLessThan(
            -0.99,
          );
          expect(light.y).toBeGreaterThan(f.bar);
          expect(light.y).toBeLessThan(bottom);
          expect(light.x).toBeGreaterThan(0);
          expect(light.x).toBeLessThan(f.w);
        }
        const scene = draw(
          {
            g,
            f,
            cards: g.self?.hand ?? [],
            total: publicTable ? 0 : 1,
            legal: new Set(),
            focused: '',
            picked: '',
            held: null,
            cue: null,
          },
          0,
        );
        for (const [i, p] of turn.cars.entries()) {
          const instance = scene.groups.get(raceCar(i))!.items;
          expect(instance).toHaveLength(13);
          const [x, y] = f.lens.screen([
            instance[9]!,
            instance[10]!,
            instance[11]!,
          ]);
          expect(x).toBeCloseTo(p.x);
          expect(y).toBeCloseTo(p.y);
          expect(instance[12]).toBe(i === 0 ? 0.32 : 0);
          expect(p.y).toBeGreaterThan(f.bar);
          expect(p.y).toBeLessThan(bottom);
        }
      }
  },
);
