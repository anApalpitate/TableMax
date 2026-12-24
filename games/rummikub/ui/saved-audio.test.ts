import { expect, it } from 'vitest';
import type { RummikubView } from '../types';
import { savedTileSound } from './saved-audio';

const table = (sets: string[]) =>
  sets.map((set) => ({
    kind: 'run' as const,
    tiles: [...set].map((tileId) => ({
      tileId,
      value: 1,
      color: 'red' as const,
    })),
  }));
const before = {
  results: [],
  latest: { serial: 1 },
  players: { a: { opened: true } },
  table: table(['abc', 'def']),
  gameNumber: 1,
} as unknown as RummikubView;
const after = {
  ...before,
  phase: 'playing',
  latest: {
    serial: 2,
    actor: 'a',
    verb: 'submit-turn',
    text: '',
    placedTileIds: ['g'],
  },
} as const;
it('classifies committed table changes independently of ordering', () => {
  const view: RummikubView = {
    ...after,
    latest: { ...after.latest, placedTileIds: ['g'] },
  };
  expect(
    savedTileSound({ ...view, table: table(['fed', 'cbag']) }, before),
  ).toBe('place');
  expect(
    savedTileSound({ ...view, table: table(['abg', 'cdef']) }, before),
  ).toBe('regroup');
  expect(
    savedTileSound(view, {
      ...before,
      players: { a: { ...before.players.a!, opened: false } },
    }),
  ).toBe('opening');
  expect(savedTileSound(view, null)).toBe('place');
  const pass = { ...view, latest: { ...view.latest!, verb: 'pass' as const } };
  expect(savedTileSound(pass, before)).toBe('pass');
  expect(
    savedTileSound(
      {
        ...pass,
        phase: 'ended',
        results: [
          {
            reason: 'blocked',
            gameNumber: 1,
            scores: {},
            winners: [],
            rackValues: {},
          },
        ],
      },
      before,
    ),
  ).toBe('blocked');
  expect(savedTileSound({ ...view, phase: 'game-result' }, before)).toBe('win');
  expect(
    savedTileSound(
      { ...view, latest: { ...view.latest!, verb: 'next-game' } },
      before,
    ),
  ).toBe('place');
});
