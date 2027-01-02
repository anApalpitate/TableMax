import { describe, it, expect } from 'vitest';
import {
  apply,
  approve,
  discuss,
  fixture,
  quest,
  reveal,
} from '../rules/test-fixtures';
import { decisions, legalActions, project, type State } from '../rules';
import { draw, geometry } from './stage';
import { crossing, island } from './relics';
import {
  council,
  eventSounds,
  missionResult,
  savedCue,
  type Room,
} from './council';

function room(s: State, id?: string): Room {
  const decision = id ? decisions(s).find((d) => d.seatId === id) : undefined;
  return {
    instanceId: 'demo',
    branch: 3,
    status: s.phase === 'ended' ? 'ended' : 'playing',
    self: id ? { role: 'player', seatId: id } : { role: 'host', seatId: null },
    decisionId: decision?.id ?? null,
    selectionToken: decision?.id ?? null,
    actions: id ? legalActions(s, id) : [],
    lifecycleActions: [],
    gameView: project(
      s,
      id ? { role: 'player', seatId: id } : { role: 'public' },
    ),
    seats: s.seats.map((seat) => ({
      id: seat,
      name: seat,
      avatarId: 'avatar-1',
      controller: 'human',
      ready: true,
      online: true,
      botDifficulty: null,
    })),
  };
}
describe('圆桌授权与确认', () => {
  it('九人桌的五座任务岛和四段桥随任务区绘制，紧凑布局不挤占席位', () => {
    const g = project(reveal(fixture('configured', 9)), { role: 'public' });
    for (const f of [
      geometry(2048, 1069, true, 9),
      geometry(1440, 820, false, 9),
      geometry(568, 270, false, 9),
    ]) {
      const scene = draw(
        { f, g, picked: [], actor: null, hover: '', cue: null },
        0,
      );
      for (const i of [0, 1, 2, 3, 4])
        expect(scene.groups.has(island(i))).toBe(!!f.route);
      expect(scene.groups.get(crossing)?.items.length ?? 0).toBe(
        f.route ? 4 * scene.groups.get(island(0))!.items.length : 0,
      );
    }
  });
  it('草稿仅在同一席位、分支和决定中有效。点选顺序不改变规则动作', () => {
    const s = reveal(fixture('configured', 10));
    const p = room(s, s.leader);
    const t = council(p);
    const picks = ['e', 'a', 'd'].reduce(
      (seats, id) => t.pick(id, seats),
      [] as string[],
    );
    expect(t.confirm(picks)).toEqual({
      type: 'propose-team',
      team: ['a', 'd', 'e'],
    });
    expect(t.canPick('b', picks)).toBe(false);
    const shorter = t.pick('a', picks);
    expect(t.confirm(shorter)).toBeUndefined();
    expect(t.pick('b', shorter)).toEqual(['b', 'd', 'e']);
    expect(council({ ...p, branch: 4 }).scope).not.toBe(t.scope);
    expect(council({ ...p, selectionToken: 'next' }).scope).not.toBe(t.scope);
    expect(council(room(s)).selecting).toBe(false);
    const other = council({
      ...p,
      self: { role: 'player', seatId: 'unknown' },
    });
    expect(other.self).toBeNull();
    expect(other.g.self).toBeNull();
    expect(other.selecting).toBe(false);
  });
  it('管理跳过只使用当前人已授权的生命周期动作', () => {
    const s = reveal(fixture());
    const speaking = apply(
      s,
      { type: 'propose-team', team: ['a', 'b'] },
      s.leader,
    );
    const actor = speaking.discussion!.order[0]!;
    const skip = { type: 'skip-discussion', target: actor };
    const list = [{ type: 'skip-discussion', target: s.leader }, skip];
    expect(council({ ...room(speaking), lifecycleActions: list }).skip).toBe(
      skip,
    );
    expect(
      council({ ...room(speaking, actor), lifecycleActions: list }).skip,
    ).toBeUndefined();
    expect(council(room(speaking)).skip).toBeUndefined();
  });
  it('未齐的两种表决和两种任务牌各有相同的公共呈现与封印音，重同步不补播', () => {
    const s = reveal(fixture());
    const bad = s.seats.find((id) => s.roles[id] === 'morgana')!;
    const other = s.seats.find((id) => id !== bad)!;
    const team = s.seats.filter((id) => id === bad || id === other);
    const voting = discuss(apply(s, { type: 'propose-team', team }, s.leader));
    const task = approve(s, team);
    for (const [before, x, y] of [
      [
        voting,
        apply(voting, { type: 'vote-team', vote: 'approve' }, bad),
        apply(voting, { type: 'vote-team', vote: 'reject' }, bad),
      ],
      [
        task,
        apply(task, { type: 'quest-card', card: 'success' }, bad),
        apply(task, { type: 'quest-card', card: 'fail' }, bad),
      ],
    ]) {
      const mark = {
        instance: 'visible',
        resync: 0,
        serial: before!.actionSerial,
      };
      const saved = { ...mark, serial: mark.serial + 1 };
      const first = council(room(x!)),
        second = council(room(y!));
      expect(first.g).toEqual(second.g);
      expect(council(room(x!, other)).g).toEqual(council(room(y!, other)).g);
      expect(council(room(x!, bad)).self).not.toEqual(
        council(room(y!, bad)).self,
      );
      expect(savedCue(mark, saved, first.g)).toBe('ballot');
      expect(savedCue(mark, saved, second.g)).toBe('ballot');
      expect(missionResult(first.g)).toBeUndefined();
      expect(missionResult(second.g)).toBeUndefined();
      expect(savedCue(mark, { ...saved, resync: 1 }, first.g)).toBeUndefined();
      expect(savedCue(saved, mark, first.g)).toBeUndefined();
      expect(
        savedCue(mark, { ...saved, instance: 'rewind' }, second.g),
      ).toBeUndefined();
    }
  });
  it('三次成功后只开放刺客的合法目标，包括不互认的奥伯伦', () => {
    let s = reveal(fixture('configured', 7));
    for (const n of [2, 3, 3]) s = quest(approve(s, s.seats.slice(0, n)));
    const who = (role: string) => s.seats.find((id) => s.roles[id] === role)!;
    const t = council(room(s, who('assassin')));
    expect(eventSounds('finale', t.g)).toEqual(['quest-success', 'finale']);
    const before = {
      instance: t.instance,
      resync: 0,
      serial: t.g.latest!.serial - 1,
    };
    expect(
      savedCue(before, { ...before, serial: before.serial + 1 }, t.g),
    ).toBe('finale');
    expect(
      savedCue(
        before,
        { ...before, resync: 1, serial: before.serial + 1 },
        t.g,
      ),
    ).toBeUndefined();
    const unknown = who('oberon');
    expect(t.pick(unknown, [])).toEqual([unknown]);
    expect(t.pick(who('morgana'), [])).toEqual([]);
    expect(t.confirm([unknown])).toEqual({
      type: 'assassinate',
      target: unknown,
    });
    expect(t.pick(unknown, [unknown])).toEqual([]);
    expect(t.pick(who('merlin'), [unknown])).toEqual([who('merlin')]);
    expect(council(room(s)).targets).toEqual([]);
    expect(council(room(s, unknown)).targets).toEqual([]);
  });
});

it('任务演出只保留公开总数，双败任务一张失败牌仍成功', () => {
  const summary = {
    latest: {
      verb: 'quest-success',
      serial: 12,
      actor: 'd',
      targets: ['a', 'd'],
      text: '',
    },
    quests: [
      {
        questNumber: 4,
        proposalNumber: 1,
        leader: 'a',
        team: ['a', 'b', 'c', 'd'],
        succeeded: true,
        failCount: 1,
      },
    ],
    questSizes: [2, 3, 3, 4, 4],
  };
  const row = missionResult(summary);
  expect(row).toEqual({ number: 4, count: 4, failures: 1, succeeded: true });
  expect(
    missionResult({
      ...summary,
      latest: { ...summary.latest, actor: 'a', targets: [] },
    }),
  ).toEqual(row);
  expect(missionResult({ ...summary, latest: null })).toBeUndefined();
  expect(
    missionResult({
      ...summary,
      latest: { ...summary.latest, verb: 'quest-submitted' },
    }),
  ).toBeUndefined();
});
