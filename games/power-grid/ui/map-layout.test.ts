import { describe, expect, it } from 'vitest';
import {
  GERMANY_CITIES,
  GERMANY_EDGES,
  GERMANY_REGIONS,
} from '../data/germany';
import {
  layoutHouses,
  mapLabels,
  quoteFrame,
  onPreview,
  POSITIONS,
  MAP_CITIES,
  visibleRect,
} from './map-layout';
import {
  cameraScale,
  constructionCamera,
  initialCamera,
  NO_INSETS,
  safeMapRect,
  zoomCamera,
} from './map-camera';

const regions = GERMANY_REGIONS.map((r) => r.id);
const targets = ['koln', 'frankfurt-main'];
const preview = ['dusseldorf', 'koln'];
describe('Classic Germany printed board', () => {
  it('keeps every receipt endpoint inside the chart and zooms short connections', () => {
    expect(quoteFrame([])).toEqual({ x: 0, y: 0, width: 1200, height: 900 });
    expect(quoteFrame(preview).width).toBeLessThan(480);
    for (const path of [
      ...GERMANY_EDGES.map((e) => [e.from, e.to]),
      GERMANY_CITIES.map((c) => c.id),
    ]) {
      const frame = quoteFrame(path);
      expect(frame.width / frame.height).toBeCloseTo(4 / 3);
      for (const id of path) {
        const p = POSITIONS[id]!;
        expect(
          Math.min(
            p.x - frame.x,
            frame.x + frame.width - p.x,
            p.y - frame.y,
            frame.y + frame.height - p.y,
          ),
        ).toBeGreaterThanOrEqual(40);
      }
    }
  });
  it('rotates every original center without changing paid or zero-cost links', () => {
    expect(MAP_CITIES).toHaveLength(42);
    for (const city of GERMANY_CITIES)
      expect(POSITIONS[city.id]).toMatchObject({ x: 1200 - city.y, y: city.x });
    const charged = (path: string[]) =>
      GERMANY_EDGES.filter((e) => onPreview(path, e.from, e.to)).map(
        (e) => e.cost,
      );
    expect(charged([])).toEqual([]);
    expect(charged(['koln'])).toEqual([]);
    expect(charged(preview)).toEqual([4]);
    expect(charged([...preview].reverse())).toEqual([4]);
    expect(charged(['essen', 'duisburg'])).toEqual([0]);
    expect(charged(['wiesbaden', 'frankfurt-main'])).toEqual([0]);
    expect(charged(['essen', 'dusseldorf', 'koln']).sort()).toEqual([2, 4]);
    expect(onPreview(['essen', 'dusseldorf', 'koln'], 'essen', 'koln')).toBe(
      false,
    );
  });
  it.each([
    [374, 368],
    [304, 184],
    [884, 404],
    [1164, 530],
  ])(
    'keeps both paid options in an impartial frame at %i × %i',
    (width, height) => {
      const surface = { width: width!, height: height!, insets: NO_INSETS };
      const fit = constructionCamera(
        initialCamera(),
        surface,
        targets.map((id) => POSITIONS[id]!),
        false,
      );
      const scale = cameraScale(surface, fit.zoom);
      const rect = visibleRect(
        surface,
        fit.center,
        scale,
        safeMapRect(surface),
      );
      for (const id of targets) {
        const p = POSITIONS[id]!;
        expect(p.x).toBeGreaterThan(rect.x);
        expect(p.x).toBeLessThan(rect.x + rect.width);
        expect(p.y).toBeGreaterThan(rect.y);
        expect(p.y).toBeLessThan(rect.y + rect.height);
      }
      const focus = constructionCamera(fit, surface, [POSITIONS.koln!], true);
      expect(focus.zoom).toBeLessThan(4);
      const manual = zoomCamera(focus, surface, 4);
      expect(
        constructionCamera(manual, surface, [POSITIONS.koln!], true).zoom,
      ).toBe(4);
    },
  );
  it.each([
    [374, 240],
    [304, 160],
    [884, 372],
    [1540, 740],
  ])(
    'never prints a price over another label or house at %i × %i',
    (width, height) => {
      const surface = { width: width!, height: height!, insets: NO_INSETS };
      const camera = constructionCamera(
        initialCamera(),
        surface,
        [POSITIONS.koln!],
        true,
      );
      const scale = cameraScale(surface, camera.zoom);
      const houses = layoutHouses(
        [
          { cities: preview },
          { cities: ['dusseldorf', 'essen'] },
          { cities: ['dusseldorf'] },
        ],
        regions,
        scale,
      );
      const visible = visibleRect(
        surface,
        camera.center,
        scale,
        safeMapRect(surface),
      );
      const labels = mapLabels({
        selected: 'koln',
        regions,
        available: targets,
        preview,
        displayScale: scale,
        clear: false,
        building: true,
        houseBounds: houses.bounds,
        visible,
        routeFontSize: (16 + 2.5 * Math.log2(camera.zoom)) / scale,
      });
      const price = GERMANY_EDGES.findIndex((e) =>
        onPreview(preview, e.from, e.to),
      );
      expect(labels.routes.has(price)).toBe(true);
      expect(labels.cities.has('koln')).toBe(true);
      expect(houses.layouts.get('dusseldorf')).toHaveLength(3);
      const ink = [...labels.cities.values(), ...labels.routes.values()];
      for (const [i, a] of ink.entries()) {
        for (const b of [...ink.slice(i + 1), ...houses.bounds])
          expect(
            a.x + a.width <= b.x ||
              b.x + b.width <= a.x ||
              a.y + a.height <= b.y ||
              b.y + b.height <= a.y,
          ).toBe(true);
      }
    },
  );
});
