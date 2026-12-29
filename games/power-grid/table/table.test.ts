import { expect, it } from 'vitest';
import { RESOURCES } from '../data/catalog';
import { TOTAL_RESOURCES } from '../data/economy';
import { CITIES, EDGES, REGIONS } from '../data/germany';
import { resourcePurchaseCost } from '../rules/resource-purchase';
import type { PowerGridLog, PowerGridView } from '../types';
import { fit, position, regionPin, toScreen, toWorld, zoom } from './geography';
import {
  beforeCommit,
  delivery,
  ladder,
  newResult,
  quantityCost,
  routeLegs,
} from './model';

it('keeps all map picks on their cities and industrial cable prices in both directions', () => {
  for (const size of [
    { width: 844, height: 278 },
    { width: 1280, height: 720 },
  ]) {
    const camera = fit(CITIES.map(position), size, 16);
    for (const c of CITIES) {
      const site = position(c),
        point = toScreen(site, camera, size);
      const back = toWorld(point, camera, size);
      expect(back.x).toBeCloseTo(site.x);
      expect(back.y).toBeCloseTo(site.y);
      const next = zoom(camera, size, point, 1.6);
      const enlarged = toScreen(site, next, size);
      // The short viewport reaches the edges of the decorative terrain. Zoom
      // stays anchored until one of those physical margins stops the camera.
      const halfWidth = size.width / (2 * next.scale);
      const anchor = site.x - (point.x - size.width / 2) / next.scale;
      if (anchor < halfWidth - 300) expect(next.x).toBeCloseTo(halfWidth - 300);
      else if (anchor > 1500 - halfWidth)
        expect(next.x).toBeCloseTo(1500 - halfWidth);
      else expect(enlarged.x).toBeCloseTo(point.x);
      expect(enlarged.y).toBeCloseTo(point.y);
      expect(toWorld(enlarged, next, size).x).toBeCloseTo(site.x);
    }
  }
  for (const { from, to, cost } of EDGES) {
    expect(routeLegs([from, to, from]).map((e) => e.cost)).toEqual([
      cost,
      cost,
    ]);
  }
  expect(
    routeLegs(['lubeck', 'schwerin', 'berlin']).map((e) => e.cost),
  ).toEqual([6, 18]);
});
it('keeps the six region labels separately touchable on a short playing surface', () => {
  for (const size of [
    { width: 568, height: 209 },
    { width: 844, height: 273 },
  ]) {
    const camera = fit(CITIES.map(position), size, 15);
    const locations = REGIONS.map((r) => regionPin(r.id, camera, size));
    for (const [i, a] of locations.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(38);
      expect(a.y).toBeGreaterThanOrEqual(22);
      expect(a.x).toBeLessThanOrEqual(size.width - 38);
      expect(a.y).toBeLessThanOrEqual(size.height - 22);
      for (const b of locations.slice(i + 1))
        expect(Math.abs(a.x - b.x) >= 76 || Math.abs(a.y - b.y) >= 44).toBe(
          true,
        );
    }
  }
});
it('maps every stock count and multi-tier quote to the actual one-order price', () => {
  for (const r of RESOURCES)
    for (let count = 0; count <= TOTAL_RESOURCES[r]; count++) {
      const cells = ladder(r, count);
      expect(cells.reduce((n, b) => n + b.space, 0)).toBe(TOTAL_RESOURCES[r]);
      const values = cells.flatMap((c) =>
        Array.from({ length: c.filled }, () => c.cost),
      );
      expect(values).toHaveLength(count);
      for (let qty = 1; qty <= Math.min(6, count); qty++) {
        const prices = quantityCost(r, count, qty);
        expect(prices).toEqual(values.slice(0, qty));
        expect(prices.reduce((a, b) => a + b, 0)).toBe(
          resourcePurchaseCost(r, count, qty),
        );
      }
    }
});
it('signals only a newly saved public result and prefers the sale over its preceding pass', () => {
  const last = {
    revision: 10,
    branch: 3,
    resync: 2,
    instanceId: 'g',
    latest: 'pg-42',
  };
  const current = { ...last, revision: 11, latest: 'pg-44' };
  const journal: PowerGridLog[] = ['bid', 'pass', 'purchase-plant'].map(
    (verb, i) => ({
      verb,
      id: 'pg-' + (42 + i),
      actor: 'seat',
      plantId: 4,
      cityId: null,
      resource: null,
      amount: null,
      text: verb,
    }),
  );
  expect(newResult(last, current, journal)).toEqual(journal[2]);
  for (const reason of [
    { resync: 3 },
    { branch: 2 },
    { revision: 10 },
    { revision: 12 },
    { instanceId: 'h' },
  ])
    expect(newResult(last, { ...current, ...reason }, journal)).toBeNull();
  expect(newResult(last, current, journal.slice(1))).toBeNull();
});

it('binds a saved line to the correct prior quote and never borrows another company’s path', () => {
  const quote = { cityId: 'kiel', cost: 14, path: ['flensburg', 'kiel'] };
  const grid = {
    actor: 'a',
    phase: 'building',
    players: { a: { cities: ['flensburg'], powered: 0 } },
    buildOptions: [quote],
  } as unknown as PowerGridView;
  const next = {
    ...grid,
    players: { a: { ...grid.players.a!, cities: ['flensburg', 'kiel'] } },
  };
  const event = {
    id: 'pg-3',
    actor: 'a',
    verb: 'build',
    plantId: null,
    cityId: 'kiel',
    resource: null,
    amount: 14,
    text: '',
  };
  const saved = beforeCommit(grid);
  expect(delivery(event, saved, next, true).line).toEqual(quote.path);
  expect(delivery(event, saved, grid, true).line).toEqual([]);
  expect(delivery({ ...event, amount: 9 }, saved, next, true).line).toEqual([]);
  expect(
    delivery(
      event,
      beforeCommit({ ...grid, self: { seatId: 'b', cash: 45 } }),
      next,
      true,
    ).line,
  ).toEqual([]);
  expect(
    delivery(
      event,
      {
        ...saved,
        quotes: [
          {
            ...grid.buildOptions[0]!,
            path: ['flensburg', 'not-a-city', 'kiel'],
          },
        ],
      },
      next,
      true,
    ).line,
  ).toEqual([]);
});
