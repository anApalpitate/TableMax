import { sceneCamera } from '@tablemax/web-host';
import type { BoatView } from '../rules/view';
import { voyageAxis } from './harbor-space';

type Point = { x: number; y: number };
export type Camera = { zoom: number; center: Point };
export type Surface = { width: number; height: number };
export function harborWorld(vertical: boolean) {
  return {
    x: 0,
    y: 0,
    width: vertical ? 640 : 1280,
    height: vertical ? 1000 : 800,
  };
}
export function overlook(vertical: boolean): Camera {
  const { width, height } = harborWorld(vertical);
  return { zoom: 1, center: { x: width / 2, y: height / 2 } };
}
export function railPoint(vertical: boolean, lane: number, cell: number) {
  const axis = voyageAxis(
    { left: 188, right: 931, top: 294, bottom: 848 },
    vertical,
  )!;
  const p = axis.project(Math.max(0, Math.min(cell, 13)));
  return vertical
    ? { x: 132 + lane * 188, y: p }
    : { x: p, y: 272 + lane * 190 };
}
export function harborPoint(
  vertical: boolean,
  lane: number,
  boat: Pick<BoatView, 'destination' | 'position' | 'destinationIndex'>,
) {
  const point = railPoint(vertical, lane, boat.position);
  // The roll that reaches 13 may still require a decision. Only a berth in
  // the saved projection moves a hull beyond the last buoy.
  if (boat.destination === 'sea' || boat.destinationIndex === null)
    return point;
  return vertical ? { ...point, y: 174 } : { ...point, x: 1084 };
}
export function harborCamera(vertical: boolean, size: Surface, camera: Camera) {
  const world = harborWorld(vertical);
  const stage = { ...size, x: 0, y: 0 };
  const fit = sceneCamera(world, stage);
  if (!fit || !Number.isFinite(camera.zoom + camera.center.x + camera.center.y))
    return;
  const zoom = Math.max(1, Math.min(3.5, camera.zoom)),
    scale = fit.scale * zoom;
  const bound = (value: number, span: number, extent: number) => {
    const half = Math.min(extent / 2, span / (2 * scale));
    return Math.max(half, Math.min(extent - half, value));
  };
  const center = {
    x: bound(camera.center.x, size.width, world.width),
    y: bound(camera.center.y, size.height, world.height),
  };
  const transform = sceneCamera(world, stage, { center, scale })!;
  function move(from: Point, to: Point, nextZoom = zoom): Camera {
    const anchor = transform.read(from);
    const amount = Math.max(1, Math.min(3.5, nextZoom));
    return {
      zoom: amount,
      center: {
        x: anchor.x - (to.x - size.width / 2) / (amount * fit!.scale),
        y: anchor.y - (to.y - size.height / 2) / (amount * fit!.scale),
      },
    };
  }
  return { ...transform, move, center, zoom };
}
