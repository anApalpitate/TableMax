import { describe, it, expect } from 'vitest';
import {
  chooseSceneBox,
  sceneAnchor,
  sceneArc,
  sceneAxis,
  sceneFrame,
  tableWorkspace,
  sceneCamera,
} from './scene';
describe('world and screen coordinates', () => {
  it('keeps pointer anchors stable with a nonzero viewport origin and local zoom', () => {
    const world = { x: 0, y: 0, width: 200, height: 100 },
      stage = { x: 30, y: 50, width: 400, height: 200 };
    const camera = sceneCamera(world, stage)!;
    const from = { x: 130, y: 100 },
      to = { x: 190, y: 150 };
    const center = camera.moveCenter(from, to, 4);
    expect(center).toEqual({ x: 60, y: 25 });
    if (!center) throw new Error('Missing center');
    expect(
      sceneCamera(world, stage, { center, scale: 4 })!.project({
        x: 50,
        y: 25,
      }),
    ).toEqual(to);
    expect(camera.moveCenter(from, to, 0)).toBeUndefined();
    expect(camera.moveCenter(from, { x: NaN, y: 0 }, 4)).toBeUndefined();
    expect(tableWorkspace(stage, true).width).toBe(1440);
    expect(
      tableWorkspace({ width: 3840, height: 2160 }, false, { max: 1.8 }).width,
    ).toBe(3456);
  });
  it('preserves exact public endpoints and applies the owner’s deflection limit in local coordinates', () => {
    const a = { x: 180.25, y: -16 },
      b = { x: 120.25, y: 64 };
    const deflection = { rise: 60, bend: -10, limit: 0.14 };
    const path = sceneArc(a, b, deflection);
    expect(path[0]).toEqual({ ...a, t: 0 });
    expect(path.at(-1)).toEqual({ ...b, t: 1 });
    expect(path[8]).toMatchObject({ x: 140.25, t: 0.5 });
    expect(path[8]?.y).toBeCloseTo(10, 7);
    expect(sceneArc(b, a, { ...deflection, rise: 5, bend: 7 })[8]).toEqual({
      x: 157.25,
      y: 19,
      t: 0.5,
    });
    expect(sceneArc(b, b, deflection)).toEqual([]);
    expect(sceneArc(a, b, { ...deflection, limit: -0.3 })).toEqual([]);
    expect(sceneArc(a, b, { ...deflection, bend: NaN })).toEqual([]);
    expect(sceneArc(a, { x: Infinity, y: 0 }, deflection)).toEqual([]);
  });
  it('tries placements in order with independent edge and neighbour clearance', () => {
    const board = { x: -20, y: 50, width: 300, height: 240 };
    const price = { x: 0, y: 90, width: 60, height: 24 };
    const near = { ...price, x: 63.5 };
    const clear = { ...price, x: 64 };
    expect(chooseSceneBox(board, [price, near, clear], [price], 4)).toBe(clear);
    expect(chooseSceneBox(board, [{ ...price, y: 53 }], [], 4)).toBeUndefined();
    expect(chooseSceneBox(board, [{ ...price, y: 53 }], [], 4, 3)?.y).toBe(53);
    expect(chooseSceneBox(board, [price], [price])).toBeUndefined();
    for (const width of [0, -1, Infinity, NaN])
      expect(chooseSceneBox(board, [{ ...price, width }], [])).toBeUndefined();
  });
  it('fits the reference table inside a displaced CSS rectangle, without scaling by DPR', () => {
    const camera = sceneCamera(
      { x: -600, y: -400, width: 1200, height: 800 },
      { x: 10, y: 40, width: 960, height: 600 },
    )!;
    expect(camera.scale).toBe(0.75);
    expect(camera.bounds).toEqual({ x: 40, y: 40, width: 900, height: 600 });
    expect(camera.project({ x: 200, y: 80 })).toEqual({ x: 640, y: 400 });
    expect(camera.read({ x: 10, y: 40 }).x).toBeLessThan(-600);
  });
  it('honours a custom zoom and focal point, inverts fractional and reversed coordinates', () => {
    for (const width of [320, 390.5, 620, 621, 1280, 1920, 2560, 3440, 3840]) {
      for (const scale of [0.65, 1, 1.25, 1.5, 2, 4]) {
        const center = { x: 12.345, y: 78 };
        const camera = sceneCamera(
          { x: -300, y: -225, width: 1800, height: 1350 },
          { x: 12.5, y: 33, width, height: 740 },
          { scale, center },
        )!;
        expect(camera.project(center)).toEqual({ x: 12.5 + width / 2, y: 403 });
        for (const p of [
          center,
          { x: -7, y: 54 },
          { x: 0, y: 0 },
          { x: 1279, y: 114.25 },
        ]) {
          expect(camera.read(camera.project(p)).x).toBeCloseTo(p.x, 8);
          expect(camera.read(camera.project(p)).y).toBeCloseTo(p.y, 8);
        }
        const axis = sceneAxis(width, 5, 13)!;
        expect(axis.read(axis.project(0))).toBe(0);
        expect(axis.read(axis.project(13))).toBe(13);
      }
    }
  });
  it('anchors to the visible center after a fractional scroll or resize, never to a stale edge', () => {
    const stage = { x: 50.25, y: -20, width: 300, height: 144 };
    const card = { x: 98.75, y: 16, width: 44, height: 62 };
    expect(sceneAnchor(stage, card)).toEqual({ x: 70.5, y: 67 });
    expect(sceneAnchor({ ...stage, x: 100.25 }, card)).toEqual({
      x: 20.5,
      y: 67,
    });
    expect(sceneAnchor({ ...stage, width: 70 }, card)).toBeNull();
    expect(sceneAnchor(stage, { ...card, height: 0 })).toBeNull();
    expect(sceneAnchor(stage, { ...card, y: Infinity })).toBeNull();
    expect(sceneAnchor({ ...stage, width: NaN }, card)).toBeNull();
  });
  it('refuses zero or invalid transforms and never shrinks a workspace ceiling', () => {
    const area = { x: 0, y: 0, width: 40, height: 50 };
    expect(sceneCamera(area, { ...area, width: 0 })).toBeUndefined();
    expect(sceneCamera(area, area, { scale: -1 })).toBeUndefined();
    expect(
      sceneCamera(area, area, { center: { x: NaN, y: 0 } }),
    ).toBeUndefined();
    expect(() => sceneFrame(10, 20, 0, 10, 1)).toThrow(RangeError);
    expect(sceneFrame(0, 0, 100, 90, 2).scale).toBe(1);
  });
});
