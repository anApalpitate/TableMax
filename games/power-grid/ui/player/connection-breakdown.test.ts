import { expect, it } from 'vitest';
import {
  CITIES,
  GERMANY_EDGES,
  GERMANY_REGIONS,
  shortestConnection,
} from '../../data/germany';
import { connectionBreakdown } from './connection-breakdown';

it('accounts for the exact public route in both directions, including zero-price connections', () => {
  expect(GERMANY_EDGES.some((e) => e.cost === 0)).toBe(true);
  for (const { from, to, cost } of GERMANY_EDGES) {
    for (const [start, end] of [
      [from, to],
      [to, from],
    ] as const) {
      expect(
        connectionBreakdown({
          cityId: end,
          buildingCost: 15,
          connectionCost: cost,
          cost: cost + 15,
          path: [start, end],
        }),
      ).toEqual([{ from: start, to: end, cost }]);
    }
  }
});
it('matches every Germany pair without changing the quoted path', () => {
  const regions = GERMANY_REGIONS.map((region) => region.id);
  for (const city of CITIES)
    for (const next of CITIES) {
      if (city.id === next.id) continue;
      const result = shortestConnection([city.id], next.id, regions)!;
      const quote = {
        cityId: next.id,
        buildingCost: 10,
        connectionCost: result.cost,
        cost: 10 + result.cost,
        path: result.path,
      };
      const original = [...result.path];
      const segments = connectionBreakdown(quote);
      expect(segments?.map((leg) => leg.to)).toEqual(original.slice(1));
      expect(result.path).toEqual(original);
    }
});
it('refuses to guess if the route, target, or subtotal disagrees', () => {
  const quote = {
    cityId: 'koln',
    connectionCost: 4,
    cost: 19,
    buildingCost: 15,
    path: ['dusseldorf', 'koln'],
  };
  expect(connectionBreakdown({ ...quote, connectionCost: 3 })).toBeNull();
  expect(connectionBreakdown({ ...quote, cityId: 'essen' })).toBeNull();
  expect(
    connectionBreakdown({ ...quote, path: ['not-on-board', 'koln'] }),
  ).toBeNull();
  expect(
    connectionBreakdown({ ...quote, connectionCost: 0, path: ['koln'] }),
  ).toEqual([]);
});
