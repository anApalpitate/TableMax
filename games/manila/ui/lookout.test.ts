import { it, expect } from 'vitest';
import { harborCamera, harborPoint, overlook, railPoint } from './lookout';

it('treats the last sea space and a confirmed berth as distinct on either rail', () => {
  for (const vertical of [true, false]) {
    const stop = {
      position: 13,
      destination: 'sea' as const,
      destinationIndex: null,
    };
    for (let lane = 0; lane < 3; lane++) {
      const buoy = railPoint(vertical, lane, 13);
      expect(harborPoint(vertical, lane, stop)).toEqual(buoy);
      expect(
        harborPoint(vertical, lane, { ...stop, destination: 'port' }),
      ).toEqual(buoy);
      for (const destination of ['shipyard', 'port'] as const)
        expect(
          harborPoint(vertical, lane, {
            ...stop,
            destination,
            destinationIndex: 1,
          }),
        ).not.toEqual(buoy);
    }
  }
});
it('holds a world point under the pointer, clamps panning, returns to the identical overview', () => {
  for (const [width, height] of [
    [960, 600],
    [320, 500],
    [1520, 950],
    [390, 620],
  ] as const) {
    const vertical = width < height,
      size = { width, height };
    const start = harborCamera(vertical, size, overlook(vertical))!;
    const from = { x: width * 0.43, y: height * 0.48 },
      to = { x: width * 0.53, y: height * 0.52 };
    const next = harborCamera(vertical, size, start.move(from, to, 2.5))!;
    const actual = next.project(start.read(from));
    expect(actual.x).toBeCloseTo(to.x);
    expect(actual.y).toBeCloseTo(to.y);
    const edge = harborCamera(
      vertical,
      size,
      next.move(from, { x: 90000, y: 90000 }, 12),
    )!;
    expect(edge.zoom).toBe(3.5);
    expect(edge.bounds.x).toBeCloseTo(0);
    expect(edge.bounds.y).toBeCloseTo(0);
    expect(
      harborCamera(vertical, size, edge.move(to, from, 0.2))!.bounds,
    ).toEqual(start.bounds);
  }
  expect(
    harborCamera(false, { width: 0, height: 600 }, overlook(false)),
  ).toBeUndefined();
});
