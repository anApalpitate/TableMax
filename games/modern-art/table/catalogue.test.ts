import { describe, expect, it } from 'vitest';
import { ARTISTS } from '../data/catalog';
import { isOwn, matchPrice, movePrice, preview, salePayee } from './catalogue';

describe('the gallery reads only the active projection', () => {
  it('requires a matching, occupied player seat for any private detail', () => {
    const game = {
      self: { seatId: 'alice', cash: 100, hand: [], sealedBid: 11 },
    };
    expect(isOwn({ self: { role: 'host', seatId: null } }, game)).toBe(false);
    expect(isOwn({ self: { role: 'player', seatId: 'bob' } }, game)).toBe(
      false,
    );
    expect(isOwn({ self: { role: 'player', seatId: 'alice' } }, game)).toBe(
      true,
    );
  });
  it('does not turn a stale, fractional or empty draft into an authorized bid', () => {
    const legal = [{ type: 'bid' as const, amount: 8 }];
    for (const draft of ['', '7', '8.5', '8e0', '9'])
      expect(matchPrice(legal, draft)).toBeUndefined();
    expect(matchPrice(legal, '8')).toBe(legal[0]);
    expect(matchPrice([{ type: 'sealed-bid', amount: 0 }], '0')).toEqual({
      type: 'sealed-bid',
      amount: 0,
    });
    expect(movePrice('3', 1, 8, 18)).toBe(8);
    expect(movePrice('12.4', 1, 8, 18)).toBe(13);
    expect(movePrice('12.4', -1, 8, 18)).toBe(12);
    expect(movePrice('999', -1, 8, 18)).toBe(18);
  });
  it('forecasts historic value only for the top three and leaves the live exhibition intact', () => {
    const artists = ARTISTS.map((artist, i) => ({
      ...artist,
      playedCount: [4, 3, 2, 1, 1][i]!,
      currentValue: 0,
      history: [20],
    }));
    const before = structuredClone(artists);
    expect(preview({ artists }, 'sigrid')).toBe(40);
    expect(preview({ artists }, 'ramon')).toBe(0);
    expect(preview({ artists }, 'manuel')).toBe(50);
    expect(artists).toEqual(before);
  });
  it('routes a self-purchase to the bank even when another seat started the pair', () => {
    expect(salePayee('bob', 'bob')).toBeNull();
    expect(salePayee('bob', 'alice')).toBe('bob');
  });
});
