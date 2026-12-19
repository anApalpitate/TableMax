import { describe, expect, it } from 'vitest';
import type { Scene, State } from '../rules/state';
import { exchangeFor } from './exchange';

const record: NonNullable<State['lastAuction']> = {
  cause: 'invokeOpen',
  caller: 'a',
  winner: 'b',
  bids: [
    { seat: 'b', disk: 12 },
    { seat: 'c', disk: null },
    { seat: 'a', disk: null },
  ],
  received: 1,
};
const won: Scene = {
  kind: 'won',
  seat: 'b',
  tiles: [{ id: 'nile-3', slot: 0 }],
  disk: 1,
};

describe('public disk exchange', () => {
  it('uses the winning face even if the final actor passed', () => {
    expect(exchangeFor(won, record)).toEqual({ paid: 12, received: 1 });
  });
  it('never borrows faces from an old auction or a different scene', () => {
    expect(exchangeFor(won, null)).toBeUndefined();
    expect(exchangeFor(won, { ...record, winner: 'c' })).toBeUndefined();
    expect(exchangeFor(won, { ...record, received: 8 })).toBeUndefined();
    expect(exchangeFor(won, { ...record, bids: [] })).toBeUndefined();
    expect(exchangeFor({ kind: 'auction', seat: 'b' }, record)).toBeUndefined();
  });
});
