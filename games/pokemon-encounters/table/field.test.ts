import { describe, expect, it } from 'vitest';
import type { TableProps } from '@tablemax/web-host';
import { rules, type Action } from '../rules';
import { actor, type State } from '../rules/state';
import { pathsFor } from './routes';
import { field } from './field';
import { landscape, rocketPose } from './layout';

const seats = ['a', 'b', 'c', 'd', 'e', 'f'];
const context = { seats, random: { next: () => 0.1 } };
function apply(s: State, a: Action, id = actor(s)) {
  const after = rules.apply(s, a, id, context).state as State;
  return rules.validateState(after, seats) as State;
}
function startWith(id: string, drawRandom = 0.1) {
  let state = rules.initialize(context) as State;
  const index = state.deck.findIndex((card) => card.startsWith(id + '#'));
  if (index === -1) {
    const sl = Object.values(state.boards)
      .flat()
      .find((p) => p.instanceId.startsWith(id + '#'));
    const holder = sl ?? { instanceId: state.discard[0]! };
    const top = state.deck.pop()!;
    state.deck.push(holder.instanceId);
    holder.instanceId = top;
    if (!sl) state.discard[0] = top;
  } else state.deck.push(...state.deck.splice(index, 1));
  for (const seat of seats)
    state = apply(state, { type: 'initial-flip', slot: 0 }, seat);
  const drawn = rules.apply(
    state,
    { type: 'draw', source: 'deck' },
    actor(state),
    { seats, random: { next: () => drawRandom } },
  ).state;
  return rules.validateState(drawn, seats) as State;
}
function table(s: State, id?: string) {
  const actions = id ? rules.legalActions(s, id) : [];
  return field({
    status: 'playing',
    instanceId: 'table',
    branch: 1,
    self: id ? { role: 'player', seatId: id } : { role: 'host', seatId: null },
    gameView: rules.project(
      s,
      id ? { role: 'player', seatId: id } : { role: 'public' },
    ),
    actions,
    lifecycleActions: [],
    capabilities: { control: !id },
    seats: seats.map((id) => ({ id, name: id })),
  } as unknown as TableProps['view']);
}
const flights = (state: State, seat?: string) => {
  const t = table(state, seat);
  return pathsFor(
    t,
    landscape(1280, 720, 6, !seat, false),
    t.game.events.at(-1)!,
  );
};
describe('Meadow table', () => {
  it('projects only the public face after a physical exchange, even on the acting board', () => {
    const start = apply(startWith('special-snorlax'), {
      type: 'replace',
      slot: 1,
    });
    const id = actor(start),
      other = seats.find((i) => i !== id)!;
    const state = apply(start, { type: 'swap', a: 1, b: 3 });
    for (const viewer of [id, undefined]) {
      const [a, b] = flights(state, viewer);
      expect(a!.from).toBe(b!.to);
      expect(b!.from).toBe(a!.to);
      expect(a!.face).toBeNull();
      expect(b!.face?.categoryId).toBe('special-snorlax');
      expect(a!.lane).toBe(-b!.lane);
    }
    expect(flights(state, other)).toEqual([]);
  });
  it('orders clockwise covered returns before six independent face-up replacements', () => {
    const first = startWith('special-team-rocket', 0.73);
    expect(first.phase).toBe('rocket-pikachu');
    const state = apply(first, { type: 'replace', slot: 3 });
    const paths = flights(state);
    const incoming = paths.filter((p) => p.phase === 'refill'),
      outgoing = paths.filter((p) => p.phase === 'return');
    expect(outgoing).toHaveLength(7);
    expect(outgoing.every((p) => p.face === null)).toBe(true);
    expect(incoming).toHaveLength(6);
    expect(new Set(incoming.map((p) => p.delay)).size).toBe(6);
    expect(incoming.every((p) => p.flip)).toBe(true);
    for (const id of seats) {
      const own = flights(state, id).filter((p) => p.phase === 'refill');
      expect(own).toHaveLength(1);
      expect(own[0]!.face).toEqual(table(state, id).game.boards[id]![3]!.card);
    }
  });
  it('aligns the group and the coin as one pair above either footer', () => {
    for (const [w, h] of [
      [568, 320],
      [740, 360],
      [844, 390],
      [1280, 720],
      [3840, 2160],
    ] as const) {
      for (const host of [false, true]) {
        for (const preview of [false, true]) {
          const l = landscape(w, h, 6, host, false);
          const { group, coin } = rocketPose(l, preview);
          expect(group.x).toBeCloseTo(l.stage.w - coin.x - coin.w);
          expect(group.x + group.w).toBeLessThan(coin.x);
          expect(group.w / group.h).toBeCloseTo(20 / 29);
          expect(group.y + group.h / 2).toBeCloseTo(coin.y + coin.h / 2);
          expect(group.y).toBeGreaterThanOrEqual(0);
          expect(group.y + group.h).toBeLessThanOrEqual(
            l.stage.h - (preview ? 78 : 39),
          );
        }
      }
    }
  });
  it('shows the correct public relay recipient until the last pass', () => {
    let s = startWith('special-zapdos');
    for (let i = 0; i < seats.length; i++) {
      const active = actor(s);
      const t = table(s, active);
      const recipient =
        i === seats.length - 1
          ? undefined
          : seats[(seats.indexOf(active) + 1) % seats.length];
      expect(t.recipient).toBe(recipient);
      expect(table(s).recipient).toBe(recipient);
      expect(t.outcome({ first: 1 })).toBe(
        recipient ? '暗牌 → ' : '暗牌 → 弃牌堆底',
      );
      s = apply(s, { type: 'replace', slot: 1 });
    }
  });
  it('uses the specific authorized Mew target and completes the second replacement', () => {
    let state = startWith('special-mew');
    const seat = actor(state),
      t = table(state, seat);
    expect(t.targets).toHaveLength(5);
    const target = t.targets.at(-1)!;
    const choice = t.picked({ target }, 4);
    expect(t.action(choice)).toEqual({
      type: 'mew-target',
      seat: target,
      slot: 4,
    });
    expect(table(state).action(choice)).toBeUndefined();
    expect(table(state, target).action(choice)).toBeUndefined();
    state = apply(state, t.action(choice)!);
    const next = table(state, seat);
    expect(next.phase).toBe('mew-self');
    expect(next.action({ first: 1 })).toEqual({ type: 'replace', slot: 1 });
    expect(next.find('discard-held')).toBeUndefined();
  });
  it('accepts either pick order for every distinct Snorlax pair and supports cancellation', () => {
    const s = apply(startWith('special-snorlax'), { type: 'replace', slot: 1 });
    const t = table(s, actor(s));
    for (let a = 0; a < 6; a++)
      for (let b = 0; b < 6; b++) {
        const both = t.picked(t.picked({}, a), b);
        expect(t.action(both)).toEqual(
          a === b
            ? undefined
            : { type: 'swap', a: Math.min(a, b), b: Math.max(a, b) },
        );
      }
    expect(t.find('decline-ability')).toBeTruthy();
  });
  it('exposes a peek only on the acting seat during that decision', () => {
    let state = apply(startWith('special-charizard'), {
      type: 'replace',
      slot: 1,
    });
    const me = actor(state),
      other = seats.find((id) => id !== me)!;
    expect(table(state, me).legal(me, 1)).toBe(false);
    state = apply(state, { type: 'peek', slot: 5 });
    expect(table(state, me).peek?.slot).toBe(5);
    for (const id of [me, other, undefined])
      expect(flights(state, id)).toEqual([]);
    expect(table(state).peek).toBeNull();
    expect(table(state, other).peek).toBeNull();
    expect(table(apply(state, { type: 'close-peek' }), me).peek).toBeNull();
  });
  it('preserves two rows of three reachable positions including the small landscape phone', () => {
    for (const [w, h] of [
      [568, 320],
      [844, 390],
      [1280, 720],
      [3840, 2160],
    ] as const) {
      const l = landscape(w, h, 6, false, false);
      const slots = l.boards[0]!.slots;
      expect(slots).toHaveLength(6);
      expect(slots[0]!.w / slots[0]!.h).toBeCloseTo(5 / 7);
      expect(slots[1]!.x - slots[0]!.x).toBeLessThan(slots[0]!.w * 1.15);
      slots.forEach(({ x, y, w: width, h: height }, i) => {
        expect(width).toBeGreaterThanOrEqual(44);
        expect(height).toBeGreaterThanOrEqual(44);
        expect(y).toBeGreaterThanOrEqual(l.top);
        expect(y + height).toBeLessThanOrEqual(h - l.foot);
        expect(x).toEqual(slots[i % 3]!.x);
        if (i > 2) expect(y).toBeGreaterThan(slots[i - 3]!.y + height);
      });
    }
  });
});

it('reads public seats down each column, then across, for every table size and scoring layout', () => {
  for (const [w, h] of [
    [844, 390],
    [1280, 720],
    [1024, 768],
    [3840, 2160],
  ] as const) {
    for (const score of [false, true])
      for (let count = 2; count <= 6; count++) {
        const { boards } = landscape(w, h, count, true, score);
        const order = boards.map(({ frame }, i) => ({
          i,
          cx: Math.round(frame.x + frame.w / 2),
          y: frame.y,
        }));
        expect(
          [...order].sort((a, b) => a.cx - b.cx || a.y - b.y).map(({ i }) => i),
        ).toEqual(boards.map((_, i) => i));
        for (let i = 1; i < order.length; i++)
          if (order[i]!.cx === order[i - 1]!.cx) {
            const label = boards[i - 1]!.caption;
            expect(label.y + label.h).toBeLessThan(order[i]!.y);
          }
      }
  }
});
