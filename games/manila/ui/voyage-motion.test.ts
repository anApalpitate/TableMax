import { expect, it } from 'vitest';
import type { BoatView } from '../rules/view';
import {
  passages,
  passageTiming,
  landingRate,
  VoyageMotion,
  type SailingBoard,
} from './voyage-motion';

const boat = (
  cargo: BoatView['cargo'],
  position: number,
  destination: BoatView['destination'] = 'sea',
): BoatView => ({
  cargo,
  position,
  destination,
  destinationIndex: destination === 'sea' ? null : 0,
  crew: [],
  plundered: false,
});
const first = { movement: 1, values: { silk: 4, jade: 5, ginseng: 2 } };
const before: SailingBoard = {
  voyage: 1,
  dice: [first],
  boats: [boat('silk', 9), boat('jade', 8), boat('ginseng', 3)],
};
const after: SailingBoard = {
  voyage: 1,
  dice: [first, { movement: 2, values: { silk: 6, jade: 5, ginseng: 4 } }],
  boats: [boat('silk', 14, 'port'), boat('jade', 13), boat('ginseng', 7)],
};
const start = { instanceId: 'harbor', branch: 2, revision: 8, game: before };
const saved = { ...start, revision: 9, game: after };

it('places a single hull contact at the matching lane and travel time', () => {
  const roll = passages(before, after);
  const dock = ['manila:sail', 'manila:arrive:silk'];
  const yard = ['manila:result', 'manila:repair:ginseng'];
  expect(landingRate([], dock, 'dock')).toBe(1);
  expect(landingRate(roll, ['manila:arrive:other'], 'dock')).toBe(1);
  expect(landingRate(roll, yard, 'yard-result')).toBeCloseTo(
    916 / (90 + 2 * 52 + 610 + 4 * 54),
  );
  for (const from of [7, 9, 10, 12, 13]) {
    const first = { ...roll[0]!, from };
    const legs = [roll[1]!, first];
    const timing = passageTiming(first, 1);
    expect(timing.delay).toBe(142);
    expect(timing.duration).toBe(610 + (13 - from) * 54);
    expect(862 / landingRate(legs, dock, 'dock')).toBeCloseTo(
      timing.delay + timing.duration,
    );
  }
});

it('distinguishes docking from remaining at sea at 13, even after lane reordering', () => {
  expect(
    passages(before, { ...after, boats: [...after.boats].reverse() }),
  ).toEqual([
    { cargo: 'ginseng', from: 3, to: 7, port: false },
    { cargo: 'jade', from: 8, to: 13, port: false },
    { cargo: 'silk', from: 9, to: 13, port: true },
  ]);
  expect(passages(before, { ...after, dice: before.dice })).toEqual([]);
  expect(passages(before, { ...after, voyage: 2 })).toEqual([]);
  expect(
    passages(after, {
      ...after,
      dice: [...after.dice, { movement: 3, values: { jade: 2 } }],
      boats: [boat('silk', 14, 'port'), boat('jade', 14, 'port')],
    }),
  ).toEqual([{ cargo: 'jade', from: 13, to: 13, port: true }]);
});

it('pairs view and saved feedback across renders exactly once', () => {
  const motion = new VoyageMotion();
  expect(motion.update(start, null, false)).toEqual([]);
  expect(motion.update(saved, start, true)).toEqual([]);
  expect(motion.update(saved, saved, false)).toEqual([]);
  expect(motion.update(saved, saved, true)).toEqual(passages(before, after));
  expect(motion.update(saved, saved, true)).toEqual([]);
});

it('does not animate a snapshot, interrupted session, branch switch, replay or revision gap', () => {
  for (const prior of [
    null,
    { ...start, instanceId: 'previous' },
    { ...start, branch: 1 },
    { ...start, revision: 7 },
    { ...start, revision: 10 },
  ]) {
    const motion = new VoyageMotion();
    motion.update(prior, null, false);
    expect(motion.update(saved, saved, true)).toEqual([]);
  }
  const motion = new VoyageMotion();
  motion.update(start, null, false);
  motion.update(saved, null, false);
  motion.update(null, null, false);
  expect(motion.update(saved, saved, true)).toEqual([]);
});
