import { expect, it } from 'vitest';
import type { BotDifficulty, JsonValue } from '@tablemax/game-sdk';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { getTile, TILE_IDS } from '../data/catalog';
import { initialize, project, rules, validateState } from '../rules';
import type { Meld, Color, PlayAction } from '../types';
import { bot, decideRackAction } from './index';

const model = {
  schema: 1,
  encoder: 'rummikub-full-cover-priority-v1',
  precision: 'f16',
  action: 'H7xhvju+Wr5aPnqv97LcuMMthcBjq9O9',
};
const fixture: [Meld['kind'], string[]][] = [
  ['group', ['black-12-b', 'blue-12-b', 'orange-12-a', 'red-12-a']],
  ['group', ['black-13-b', 'blue-13-b', 'joker-a:orange:13']],
  ['run', ['red-04-b', 'red-05-b', 'red-06-b', 'red-07-a']],
  ['run', ['blue-01-b', 'blue-02-b', 'blue-03-b', 'blue-04-b']],
  ['group', ['black-08-b', 'orange-08-a', 'red-08-a']],
  [
    'run',
    ['orange-09-a', 'orange-10-b', 'orange-11-a', 'orange-12-b', 'orange-13-b'],
  ],
  ['run', ['black-09-b', 'black-10-b', 'black-11-b']],
  ['run', ['orange-07-b', 'orange-08-b', 'orange-09-b']],
  ['run', ['blue-06-a', 'joker-b:blue:7', 'blue-08-a', 'blue-09-a']],
  ['run', ['blue-08-b', 'blue-09-b', 'blue-10-a']],
  ['group', ['black-05-b', 'blue-05-b', 'orange-05-b', 'red-05-a']],
  ['group', ['black-04-a', 'blue-04-a', 'red-04-a']],
  ['run', ['orange-02-a', 'orange-03-b', 'orange-04-a']],
];

function endgame() {
  const seats = ['seat-1', 'seat-2', 'seat-3', 'seat-4'];
  const state = initialize({ seats, random: new RandomSource(25) });
  state.table = fixture.map(([kind, tiles]) => ({
    kind,
    tiles: tiles.map((raw) => {
      const [id, color, rank] = raw.split(':');
      const tile = getTile(id!);
      return {
        tileId: id!,
        color: (tile.color ?? color) as Color,
        value: tile.value ?? Number(rank),
      };
    }),
  })) as Meld[];
  const own = ['black-05-a', 'blue-03-a'],
    used = new Set([
      ...own,
      ...state.table.flatMap((m) => m.tiles.map((t) => t.tileId)),
    ]);
  const rest = TILE_IDS.filter((id) => !used.has(id));
  state.racks = { 'seat-1': own };
  const counts = [2, 7, 6, 1];
  for (let j = 1; j < 4; j++)
    state.racks[seats[j]!] = rest.splice(0, counts[j]!);
  state.pool = rest;
  state.opened = {
    'seat-1': true,
    'seat-2': true,
    'seat-3': true,
    'seat-4': true,
  };
  state.startSeat = seats[2]!;
  state.turnSeat = seats[0]!;
  state.turnNumber = 19;
  state.serial = 18;
  state.latest = {
    serial: 18,
    actor: 'seat-4',
    verb: 'submit-turn',
    text: '上一席完成重组。',
    placedTileIds: ['black-05-b'],
  };
  return validateState(state, seats);
}

it('limits the learned branch ranking to a four-seat single round and validates finite binary16 weights', () => {
  const m = bot.model!;
  expect(m.difficulties).toEqual(['juewu']);
  expect(m.supportsMatch!(4, undefined)).toBe(true);
  expect(m.supportsMatch!(4, { roundCount: 1 })).toBe(true);
  expect(m.supportsMatch!(3, { roundCount: 1 })).toBe(false);
  expect(m.supportsMatch!(4, { roundCount: 2 })).toBe(false);
  expect(m.validate(model)).toEqual(model);
  for (const wrong of [
    { ...model, action: 'AA==' },
    { ...model, encoder: 'other' },
    { ...model, extra: true },
    { ...model, action: Buffer.alloc(24, 255).toString('base64') },
  ])
    expect(() => m.validate(wrong)).toThrow();
});

it('keeps unbound play unchanged and uses learned ordering to clear a real two-tile rack', async () => {
  const state = endgame(),
    seat = 'seat-1',
    decision = rules.decisions(state)[0]!,
    view = project(state, { role: 'player', seatId: seat }),
    actions = rules.legalActions(state, seat);
  const task = (difficulty: BotDifficulty = 'juewu') => ({
    view,
    actions,
    decision,
    difficulty,
    random: new RandomSource(77),
    signal: new AbortController().signal,
    memory: null,
  });
  expect(await bot.decide(task())).toEqual(await decideRackAction(task()));
  const blank = { ...model, action: Buffer.alloc(24).toString('base64') };
  const play = async (data: JsonValue) => {
    const input = task(),
      before = input.random.state,
      result = await bot.decide({ ...input, model: bot.model!.validate(data) });
    expect(input.random.state).toBe(before);
    expect(result.memory).toBeNull();
    expect((result.action as PlayAction).type).toBe('submit-turn');
    expect(rules.isLegalAction!(state, result.action, seat)).toBe(true);
    const claimed = new Set(
      (result.action as PlayAction).table.flatMap((m) =>
        m.tiles.map((t) => t.tileId),
      ),
    );
    return state.racks[seat]!.filter((id) => !claimed.has(id));
  };
  expect(await play(blank)).toHaveLength(1);
  expect(await play(model)).toHaveLength(0);
  await expect(bot.decide({ ...task('default'), model })).rejects.toThrow();
});
