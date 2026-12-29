import { describe, expect, it } from 'vitest';
import { getTile } from '../data/catalog';
import { parseMeld } from '../shared/melds';
import { inspectTurn } from '../shared/turn';
import type { RummikubView } from '../types';
import { contextFor, initialDraft, turnScope } from '../ui/draft';
import { resultCue } from './feedback';
import { balancedWidth, rackSize, tableSize } from './layout';
import {
  bind,
  editable,
  exchange,
  exchanges,
  move,
  restoreSketch,
  reviewTurn,
  split,
} from './studio';

const saved = ['red-08-a', 'joker-a', 'red-10-a'];
const hand = ['red-09-a', 'blue-11-a', 'blue-12-a', 'orange-02-b'];
function scene(rack = hand, sets = [saved], opened = true): RummikubView {
  return {
    gameId: 'rummikub',
    phase: 'playing',
    rulesVersion: 'test',
    seatOrder: ['a', 'b'],
    gameNumber: 1,
    gameCount: 2,
    roundCount: 1,
    turnNumber: 9,
    turnSeat: 'a',
    table: sets.map((ids) => parseMeld(ids)!),
    poolCount: 61,
    players: {
      a: { rackCount: rack.length, opened, score: 0, wins: 0 },
      b: { rackCount: 10, opened: true, score: 0, wins: 0 },
    },
    self: { seatId: 'a', rack: rack.map(getTile), opened },
    results: [],
    winners: [],
    latest: {
      serial: 8,
      verb: 'draw',
      text: '',
      actor: 'b',
      placedTileIds: [],
    },
  };
}

describe('拉密牌桌回合草稿', () => {
  it('换百搭时原牌守恒，释放后只有同回合合法重用才提交', () => {
    const game = scene(),
      context = contextFor(game),
      draft = initialDraft(game);
    const choices = exchanges(game, draft, context, ['red-09-a']);
    expect(choices).toHaveLength(1);
    const lifted = exchange(draft, choices[0]!, context);
    expect(lifted.picked).toEqual(['joker-a']);
    expect(lifted.draft.bindings['joker-a']).toBeUndefined();
    expect(reviewTurn(game, lifted.draft, context).action).toBeNull();
    expect(move(lifted.draft, lifted.picked, 'rack', context)).toBe(
      lifted.draft,
    );
    const finished = move(
      lifted.draft,
      [...lifted.picked, 'blue-11-a', 'blue-12-a'],
      'new',
      context,
    );
    const { action, count } = reviewTurn(game, finished, context);
    expect(finished.bindings['joker-a']).toEqual({ color: 'blue', value: 13 });
    expect(count).toBe(3);
    expect(action?.releases?.map((proof) => proof.jokerId)).toEqual([
      'joker-a',
    ]);
    expect(
      inspectTurn(
        { rack: hand, table: game.table, opened: true },
        action!,
      ).placedTileIds.sort(),
    ).toEqual(hand.slice(0, 3).sort());
    expect(draft).toEqual(initialDraft(game));
  });
  it('首出锁住原组，百搭可选两个方向，计点依绑定而变', () => {
    const rack = ['blue-09-a', 'blue-10-a', 'joker-b'];
    const game = scene(rack, [saved], false),
      context = contextFor(game),
      draft = initialDraft(game);
    expect(editable(draft.groups[0]!, game, context)).toBe(false);
    const formed = move(draft, rack, 'new', context);
    expect(editable(formed.groups[1]!, game, context)).toBe(true);
    expect(reviewTurn(game, formed, context)).toMatchObject({
      points: 30,
      action: { type: 'submit-turn' },
    });
    const low = bind(formed, 'joker-b', { color: 'blue', value: 8 });
    expect(reviewTurn(game, low, context)).toMatchObject({
      points: 27,
      action: null,
    });
    const wrong = bind(formed, 'joker-b', { color: 'orange', value: 8 });
    expect(
      reviewTurn(game, wrong, context).errors.get(formed.groups[1]!.id),
    ).toBeTruthy();
    const returned = move(formed, rack, 'rack', context);
    expect(returned.bindings['joker-b']).toBeUndefined();
    expect(returned.groups).toEqual(draft.groups);
  });
  it('拆开长顺子，取出中间一张加手牌组成同数组', () => {
    const run = Array.from({ length: 7 }, (_, i) => 'red-0' + (i + 1) + '-a');
    const rack = ['black-04-b', 'blue-04-a'];
    const game = scene(rack, [run]),
      context = contextFor(game);
    const fragments = split(initialDraft(game), 'red-04-a');
    expect(fragments.groups.map((g) => g.tiles.length)).toEqual([3, 4]);
    const after = move(fragments, ['red-04-a', ...rack], 'new', context);
    const action = reviewTurn(game, after, context).action!;
    expect(action.table.map((g) => g.kind)).toEqual(['run', 'run', 'group']);
    expect(
      new Set(action.table.flatMap((m) => m.tiles.map((p) => p.tileId))).size,
    ).toBe(9);
  });
  it('同一投影可恢复未完成的散组，分支、陌生牌和原组偷换均拒绝', () => {
    const game = scene(hand, [saved], false),
      context = contextFor(game);
    const draft = move(initialDraft(game), ['blue-11-a'], 'new', context);
    const scope = turnScope('match', 3, game);
    const cache = {
      scope,
      draft,
      picked: ['blue-11-a', 'blue-11-a', 'joker-a', 'alien'],
    };
    expect(restoreSketch(game, context, scope, cache)).toEqual({
      draft,
      picked: ['blue-11-a'],
    });
    const clean = { draft: initialDraft(game), picked: [] };
    expect(
      restoreSketch(game, context, turnScope('match', 4, game), cache),
    ).toEqual(clean);
    const forged = structuredClone(cache);
    forged.draft.rack[0] = 'alien';
    expect(restoreSketch(game, context, scope, forged)).toEqual(clean);
    const changed = bind(draft, 'joker-a', { color: 'blue', value: 7 });
    expect(
      restoreSketch(game, context, scope, { ...cache, draft: changed }),
    ).toEqual(clean);
    const collision = { ...draft, nextGroup: 1 };
    expect(
      restoreSketch(game, context, scope, { ...cache, draft: collision }),
    ).toEqual(clean);
  });
});

describe('拉密保存与视野', () => {
  it('初始、重连、换身份、旧分支、跳序及重复投影不触发演出', () => {
    const before = {
      instance: 'one',
      branch: 1,
      resync: 0,
      revision: 41,
      game: scene(),
    };
    const next = structuredClone(before);
    next.game.latest!.serial++;
    next.revision++;
    expect(resultCue(before, next)).toBe('draw');
    expect(resultCue(null, next)).toBeNull();
    expect(resultCue(before, { ...next, revision: 43 })).toBeNull();
    expect(resultCue(next, next)).toBeNull();
    expect(resultCue(before, { ...next, branch: 2 })).toBeNull();
    expect(resultCue(before, { ...next, resync: 1 })).toBeNull();
    expect(resultCue(before, { ...next, instance: 'two' })).toBeNull();
    expect(
      resultCue(before, { ...next, game: { ...next.game, self: null } }),
    ).toBeNull();
    next.game.latest!.serial++;
    expect(resultCue(before, next)).toBeNull();
  });
  it('短屏起手 14 张均可点，满桌按真实组长求行宽', () => {
    for (const [width, height] of [
      [568, 320],
      [844, 390],
      [1280, 720],
    ] as const) {
      const rack = rackSize(width, height, 14);
      expect(rack.scroll).toBe(false);
      expect(rack.size).toBeGreaterThanOrEqual(44);
      expect(rack.columns * rack.lines).toBeGreaterThanOrEqual(14);
    }
    const groups = Array.from({ length: 16 }, () => ({
      count: 3,
      enabled: false,
    }));
    const size = tableSize(1250, 445, groups, false);
    expect(size).toBeGreaterThanOrEqual(44);
    const width = balancedWidth(1250, groups, size);
    expect(width).toBeLessThanOrEqual(1250 - 14);
    expect(width).toBeGreaterThanOrEqual(4 * (3 * size + 12) + 3 * 14);
  });
});
