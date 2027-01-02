import { expect, it } from 'vitest';
import { scoreBoard } from '../rules/scoring';
import { scoringExample } from './rule-examples';

it('reproduces the photographed Ditto field and the 17 point saving', () => {
  const score = scoreBoard([
    'ordinary-3#01',
    'ordinary-9#01',
    'ordinary-7#01',
    'ordinary-8#01',
    'special-ditto#01',
    'ordinary-9#02',
  ]);
  expect(score.values).toEqual([3, 9, 7, 8, 9, 9]);
  expect(score.columns).toEqual([11, 0, 16]);
  expect(score.total).toBe(27);
  expect(11 + 9 + 8 + 16 - score.total).toBe(17);
});
it('pairs the middle column even though the right neighbour is negative', () => {
  const result = scoreBoard([
    'ordinary-4#01',
    'special-ditto#01',
    'ordinary--2#01',
    'ordinary-4#02',
    'ordinary-4#03',
    'special-snorlax#01',
  ]);
  expect(result.copies[0]).toMatchObject({
    slot: 1,
    direction: 'left',
    value: 4,
  });
  expect(result.columns).toEqual([0, 0, 8]);
  expect(result.total).toBe(8);
});

it('the rulebook Ditto example uses the full-board optimum rather than the smallest neighbour', () => {
  const score = scoreBoard(scoringExample.instances);
  expect(score.values).toEqual(scoringExample.values);
  expect(score.columns).toEqual(scoringExample.columns);
  expect(score.total).toBe(scoringExample.total);
  expect(score.copies[0]).toMatchObject({
    slot: 4,
    direction: 'right',
    value: 9,
  });
});
