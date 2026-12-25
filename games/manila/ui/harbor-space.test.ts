import { describe, it, expect } from 'vitest';
import {
  sceneAxis as axis,
  sceneFrame as tableFrame,
} from '@tablemax/web-host';
import {
  railPercent,
  readRail,
  voyageAxis,
  voyageOffset,
} from './harbor-space';

describe('harbor coordinates', () => {
  it('expands in the limiting direction and leaves space at extreme aspect ratios', () => {
    expect(tableFrame(1280, 720, 1920, 1080, 1.8)).toEqual({
      width: 1920,
      height: 1080,
      scale: 1,
    });
    expect(tableFrame(3440, 1440, 1920, 1080, 1.8).width).toBe(2560);
    expect(tableFrame(3840, 2160, 1920, 1080, 1.8)).toEqual({
      width: 3456,
      height: 1944,
      scale: 1.8,
    });
  });
  it('uses the same position for pointers, labels and the first animation frame in both views', () => {
    for (const vertical of [true, false]) {
      for (const width of [72, 173.5, 620, 621, 1130, 1870.75]) {
        const rect = {
          left: 18.25,
          right: 18.25 + width,
          top: -12.5,
          bottom: width * 0.56 - 12.5,
        };
        const a = voyageAxis(rect, vertical)!;
        for (let i = 0; i <= 13; i++) {
          const pixel = a.project(i);
          expect(
            readRail(
              rect,
              vertical,
              vertical ? 28 : pixel,
              vertical ? pixel : 3,
            ),
          ).toBe(i);
          const target = Math.min(i + 3, 13);
          const inset = vertical ? 5 : -8;
          const start =
            a.project(target) +
            inset +
            voyageOffset(
              rect,
              vertical,
              i,
              target,
              a.project(target) + inset,
              a.project(target),
            )!;
          expect(start).toBeCloseTo(pixel, 6);
        }
      }
    }
  });
  it('declines invalid and out-of-frame input, clamps the drawing only', () => {
    expect(axis(1, 1, 13)).toBeUndefined();
    expect(axis(0, 100, 0)).toBeUndefined();
    expect(axis(0, NaN, 13)).toBeUndefined();
    expect(
      readRail({ top: 0, bottom: 100, left: 0, right: 130 }, false, 131, 30),
    ).toBeUndefined();
    expect(railPercent(-2)).toBe('0%');
    expect(railPercent(14)).toBe('100%');
  });
});
