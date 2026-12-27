import { describe, expect, it } from 'vitest';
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
