import { describe, expect, it } from 'vitest';
import { rules } from '../rules';
import type { State } from '../rules/state';
import { omenFor } from './arrival';
import { recordChange, recordGap, type RecordLine } from './chronicle';

const before = {
  instanceId: 'table-one',
  branch: 1,
  revision: 6,
  self: { role: 'player', seatId: 'a' },
} as const;
describe('尼罗河纪事的可见范围', () => {
  it('同一版本不重复记录，只有相邻版本可以推断公开行动', () => {
    expect(recordChange(before, { ...before })).toBe('same');
    expect(recordChange(before, { ...before, revision: 7 })).toBe('next');
    expect(recordChange(before, { ...before, revision: 8 })).toBe('gap');
  });
  it('回退、分支、换局、换席和切换观察身份都会重置本地记录', () => {
    for (const changed of [
      { revision: 2 },
      { branch: 2 },
      { instanceId: 'table-two' },
      { self: { role: 'player', seatId: 'b' } },
      { self: { role: 'host', seatId: null } },
    ] as const)
      expect(recordChange(before, { ...before, ...changed })).toBe('replace');
  });
  it('跳过版本不编造历史动作，合并连续的缺口，并保持记录长度上限', () => {
    const rows: RecordLine[] = Array.from({ length: 120 }, () => ({
      label: '出价 5',
      seat: 'a',
      tiles: [],
    }));
    const after = recordGap(rows);
    expect(after).toHaveLength(120);
    expect(after[0]).toMatchObject({ gap: true, seat: null, tiles: [] });
    expect(after[1]).toBe(rows[0]);
    expect(recordGap(after)).toBe(after);
    expect(recordGap([])).toEqual([]);
  });
});

describe('从已确认的公开局面识别特殊石板', () => {
  const ctx = { seats: ['a', 'b'], random: { next: () => 0.5 } };
  const project = (state: State) => rules.project(state, { role: 'public' });
  it('区分拉轨开拍和直接结算', () => {
    const s = rules.initialize(ctx);
    s.bag = s.bag.filter((id) => id !== 'ra-1');
    s.bag.push('ra-1');
    for (const drawn of [2, 5]) {
      s.raDrawn = drawn;
      const next = rules.apply(s, { type: 'draw' }, s.actor!, ctx).state;
      const omen = omenFor(project(next), project(s));
      expect(omen?.kind).toBe('ra');
      expect(omen?.title).toBe('太阳神降临');
      expect(omen?.caption).toMatch(drawn === 2 ? /开始竞拍/ : /时代结算/);
    }
  });
  it('灾难上船不提前弃牌，神明换入时只描述被实际弃掉的数量', () => {
    const s = rules.initialize(ctx);
    const target = ctx.seats.find((id) => id !== s.actor)!;
    const held = ['god-1', 'nile-1'];
    s.players[target]!.held = held;
    s.bag = s.bag.filter((id) => ![...held, 'drought-1'].includes(id));
    s.bag.push('drought-1');
    const lot = rules.apply(s, { type: 'draw' }, s.actor!, ctx).state;
    expect(omenFor(project(lot), project(s))).toMatchObject({
      kind: 'disaster',
      caption: '进入拍卖行，得主处理',
    });
    expect(omenFor(project(lot), project(lot))).toBeUndefined();
    const swap = rules
      .legalActions(lot, target)
      .find((a) => a.type === 'spendGod')!;
    const exchanged = rules.apply(lot, swap, target, ctx).state;
    expect(omenFor(project(exchanged), project(lot))).toMatchObject({
      kind: 'god',
      face: 'drought',
      caption: '神明换得灾难（旱灾），弃置 1 枚',
    });
  });
});
