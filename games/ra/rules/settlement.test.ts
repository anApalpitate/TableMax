import { describe, expect, it } from 'vitest';
import { rules, type Action } from './index';
import type { State } from './state';
import { holdingsBreakdown } from './scoring';
import { tile, tileLabel } from './data';

const seats = ['a', 'b'];
const context = { seats, random: { next: () => 0.5 } };
const next = { type: 'nextEpoch' } as const;

function apply(state: State, action: Action) {
  return rules.apply(state, action, state.actor!, context).state;
}

function lastDraw() {
  const s = rules.initialize(context);
  s.raDrawn = 5;
  const held = ['gold-1', 'pharaoh-1', 'flood-1', 'nile-1', 'art-1', 'god-1'];
  s.players.a!.held = held;
  s.lot[0] = 'gold-2';
  s.bag = s.bag.filter((id) => ![...held, 'gold-2', 'ra-1'].includes(id));
  s.bag.push('ra-1');
  return apply(s, { type: 'draw' });
}

describe('时代计分与手动交接', () => {
  it('石板详解中的种类、同种加分与河流算例', () => {
    const score = (ids: string[], epoch = 3) =>
      holdingsBreakdown(ids, [ids, []], epoch);
    const group = ['pyramid-1', 'pyramid-2', 'pyramid-3', 'temple-1'];
    expect(score(group, 2).monument).toBe(0);
    expect(score(group).monument).toBe(7);
    const seven = [
      ...group,
      'statue-1',
      'sphinx-1',
      'shrine-1',
      'obelisk-1',
      'mortuary-1',
    ];
    expect(score(seven).monument).toBe(10 + 5);
    expect(
      score([...seven, 'step-pyramid-1', 'pyramid-4', 'temple-2', 'temple-3'])
        .monument,
    ).toBe(15 + 10 + 5);
    expect(
      score(['art-1', 'art-2', 'writing-1', 'astronomy-1']).civilization,
    ).toBe(5);
    const river = ['nile-1', 'nile-2', 'nile-3'];
    expect(score(river).river).toBe(0);
    expect(score([...river, 'flood-1']).river).toBe(4);
    expect(score([...river, 'flood-1', 'flood-2']).river).toBe(5);
  });
  it('同类图案保留类别和名称，太阳神与神明分开', () => {
    expect(
      [
        'ra-1',
        'god-1',
        'pyramid-1',
        'astronomy-1',
        'earthquake-1',
        'nile-1',
      ].map((id) => tileLabel(tile(id))),
    ).toEqual([
      '太阳神',
      '神明',
      '纪念品（金字塔）',
      '文明（天文）',
      '灾难（地震）',
      '河流（尼罗河）',
    ]);
  });
  it('最后一块太阳神只计分一次，等待期间无座位动作，只能由管理命令推进', () => {
    const s = lastDraw();
    expect(s).toMatchObject({
      phase: 'settlement',
      actor: null,
      epoch: 1,
      raDrawn: 6,
    });
    expect(rules.decisions(s)).toEqual([]);
    expect(rules.ended(s)).toBe(false);
    for (const seat of seats) {
      expect(rules.legalActions(s, seat)).toEqual([]);
      expect(() => rules.apply(s, next, seat, context)).toThrow();
    }
    expect(rules.lifecycleActions(s)).toEqual([next]);
    expect(rules.lifecyclePermission?.(s, next)).toBe('control');
    expect(() => rules.validateAction({ ...next, seat: 'a' })).toThrow();
    expect(() => rules.applyLifecycle(s, { type: 'draw' }, context)).toThrow();
    const restored = rules.validateState(JSON.parse(JSON.stringify(s)), seats);
    const { state, decision } = rules.applyLifecycle(restored, next, context);
    expect(restored).toEqual(s);
    expect(decision.roundNumber).toBe(1);
    expect(state).toMatchObject({
      phase: 'turn',
      epoch: 2,
      raDrawn: 0,
      scenes: [],
    });
    expect(state.lot.every((id) => id === null)).toBe(true);
    expect(state.players.a!.held).toEqual(['pharaoh-1', 'nile-1']);
    expect(state.removed).toEqual(
      expect.arrayContaining([
        'gold-1',
        'gold-2',
        'god-1',
        'art-1',
        'flood-1',
        'ra-1',
      ]),
    );
    expect(state.players.a!.scores).toEqual(s.players.a!.scores);
    expect(state.players.a!.scores[0]).toMatchObject({ delta: 12, total: 22 });
    expect(state.serial).toBe(s.serial + 1);
    expect(state.players[state.actor!]!.up).toContain(9);
    expect(rules.lifecycleActions(state)).toEqual([]);
    expect(() => rules.applyLifecycle(state, next, context)).toThrow();
  });
  it('最后一枚盘成交并处理完灾难后才等待，交接时翻回所有玩家盘', () => {
    const s = rules.initialize(context);
    const caller = s.actor!;
    const opponent = seats.find((seat) => seat !== caller)!;
    s.players[opponent]!.down = s.players[opponent]!.up.splice(0);
    s.players[caller]!.down = s.players[caller]!.up.splice(0, 3);
    const [bid] = s.players[caller]!.up;
    const held = ['art-1', 'writing-1', 'religion-1'];
    s.players[caller]!.held = held;
    s.lot[0] = 'war-1';
    s.bag = s.bag.filter((id) => ![...held, 'war-1'].includes(id));
    const pending = apply(s, { type: 'invokeRa' });
    expect(pending.phase).toBe('disaster');
    expect(rules.lifecycleActions(pending)).toEqual([]);
    expect(pending.players[caller]!.scores).toEqual([]);
    const settled = apply(pending, rules.legalActions(pending, caller)[0]!);
    expect(settled.phase).toBe('settlement');
    expect(settled.raDrawn).toBe(0);
    expect(settled.players[caller]!.held).toHaveLength(1);
    const open = rules.applyLifecycle(settled, next, context).state;
    expect(open.center).toBe(bid);
    expect(open.players[caller]!.up).toContain(1);
    expect(open.players[caller]!.held).toEqual([]);
    for (const seat of seats) {
      expect(open.players[seat]!.up).toHaveLength(4);
      expect(open.players[seat]!.down).toEqual([]);
    }
  });
  it('只有本人或公开计分可见分数，公共席位仍可复查石板', () => {
    const s = lastDraw();
    const publicView = rules.project(s, { role: 'public' });
    expect(publicView.publicScores).toBeUndefined();
    expect(publicView.players.every((p) => !p.private)).toBe(true);
    expect(publicView.scenes.at(-1)).toMatchObject({
      kind: 'settlement',
      epoch: 1,
      holdings: [
        { seat: 'a', ids: s.players.a!.held },
        { seat: 'b', ids: [] },
      ],
    });
    const own = rules.project(s, { role: 'player', seatId: 'a' });
    expect(own.players[0]?.private?.score).toBe(22);
    expect(own.players[1]?.private).toBeNull();
    const open = rules.project(
      { ...s, publicScoring: true },
      { role: 'public' },
    );
    expect(open.publicScores?.map((p) => p.total)).toEqual([22, 3]);
    expect(open.players.every((p) => !p.private)).toBe(true);
  });
  it('拒绝伪造的结算条件、计分依据及分项', () => {
    const s = lastDraw();
    for (const patch of [
      { raDrawn: 4 },
      { epoch: 3 },
      { actor: 'b' },
      { scenes: [] },
    ])
      expect(() => rules.validateState({ ...s, ...patch }, seats)).toThrow();
    const score = s.players.a!.scores[0]!;
    score.parts.gold += 1;
    score.total += 1;
    score.delta += 1;
    expect(() => rules.validateState(s, seats)).toThrow();
  });
});
