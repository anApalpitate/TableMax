import { sceneCamera } from '@tablemax/web-host';
// Decorative extensions never move the classic board's world coordinates.
export const MIN_MAP_ZOOM = 0.64;
export const CLASSIC_MAP_FRAME = { x: 0, y: 0, width: 1200, height: 900 };
export const MAP_FRAME = { x: -300, y: -225, width: 1800, height: 1350 };
export type MapPoint = { x: number; y: number };
export type MapCamera = { center: MapPoint; zoom: number; follow: boolean };
export type MapInsets = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};
export type MapSurface = { width: number; height: number; insets: MapInsets };
export const NO_INSETS: MapInsets = { left: 0, right: 0, top: 0, bottom: 0 };
export function initialCamera(): MapCamera {
  return {
    center: {
      x: MAP_FRAME.x + MAP_FRAME.width / 2,
      y: MAP_FRAME.y + MAP_FRAME.height / 2,
    },
    zoom: 1,
    follow: true,
  };
}
export function cameraScale(surface: MapSurface, zoom: number) {
  return (
    Math.max(
      surface.width / CLASSIC_MAP_FRAME.width,
      surface.height / CLASSIC_MAP_FRAME.height,
    ) *
    1.06 *
    zoom
  );
}
export function safeMapRect(surface: MapSurface) {
  const { width, height, insets } = surface;
  const left = Math.min(insets.left, Math.max(0, width - 96));
  const right = Math.max(left + 96, width - insets.right);
  const top = Math.min(insets.top, Math.max(0, height - 80));
  const bottom = Math.max(top + 80, height - insets.bottom);
  return {
    left,
    right: Math.min(width, right),
    top,
    bottom: Math.min(height, bottom),
  };
}
export function mapProjection(
  surface: Pick<MapSurface, 'width' | 'height'>,
  center: MapPoint,
  scale: number,
) {
  return sceneCamera(
    MAP_FRAME,
    { x: 0, y: 0, width: surface.width, height: surface.height },
    { center, scale },
  );
}
export function clampCamera(camera: MapCamera, surface: MapSurface): MapCamera {
  const zoom = Math.max(MIN_MAP_ZOOM, Math.min(4, camera.zoom));
  const scale = cameraScale(surface, zoom);
  const safe = {
    left: 0,
    top: 0,
    right: surface.width,
    bottom: surface.height,
  };
  const minX = MAP_FRAME.x + (surface.width / 2 - safe.left) / scale;
  const maxX =
    MAP_FRAME.x + MAP_FRAME.width - (safe.right - surface.width / 2) / scale;
  const minY = MAP_FRAME.y + (surface.height / 2 - safe.top) / scale;
  const maxY =
    MAP_FRAME.y + MAP_FRAME.height - (safe.bottom - surface.height / 2) / scale;
  return {
    ...camera,
    zoom,
    center: {
      x: Math.max(minX, Math.min(maxX, camera.center.x)),
      y: Math.max(minY, Math.min(maxY, camera.center.y)),
    },
  };
}
export function focusCamera(
  camera: MapCamera,
  surface: MapSurface,
  points: readonly MapPoint[],
): MapCamera {
  if (!points.length) return clampCamera(camera, surface);
  const safe = safeMapRect(surface);
  const x =
    (Math.min(...points.map((p) => p.x)) +
      Math.max(...points.map((p) => p.x))) /
    2;
  const y =
    (Math.min(...points.map((p) => p.y)) +
      Math.max(...points.map((p) => p.y))) /
    2;
  for (let zoom = camera.zoom; ; zoom = Math.min(4, zoom * 1.15)) {
    const scale = cameraScale(surface, zoom);
    const next = clampCamera(
      {
        ...camera,
        zoom,
        center: {
          x: x - (safe.left + safe.right - surface.width) / 2 / scale,
          y: y - (safe.top + safe.bottom - surface.height) / 2 / scale,
        },
      },
      surface,
    );
    if (
      points.length !== 1 ||
      focusVisible(next, surface, points[0]!) ||
      zoom >= 4
    )
      return next;
  }
}
/** Fit the complete set, never one cheapest or otherwise preferred target. */
export function constructionCamera(
  camera: MapCamera,
  surface: MapSurface,
  points: readonly MapPoint[],
  draft: boolean,
  origin?: MapPoint,
) {
  if (!points.length) return clampCamera(camera, surface);
  const rect = safeMapRect(surface);
  const span = (values: number[]) => Math.max(...values) - Math.min(...values);
  const fit = Math.min(
    (rect.right - rect.left - 110) / Math.max(1, span(points.map((p) => p.x))),
    (rect.bottom - rect.top - 106) / Math.max(1, span(points.map((p) => p.y))),
  );
  // Leave room for explicit zoom increments on compact screens, but never
  // shrink an existing close inspection just because a city was tapped.
  const target = (draft ? 1.42 : Math.min(1.23, fit)) / cameraScale(surface, 1);
  const zoom = Math.max(draft ? camera.zoom : 1, Math.min(3.4, target));
  if (draft && origin) {
    const destination = points[0]!;
    const scale = cameraScale(surface, zoom);
    // Keep both ends of a short connection visible without pulling
    // the destination off screen for long paths.
    const close =
      Math.abs(origin.x - destination.x) * scale <
        rect.right - rect.left - 112 &&
      Math.abs(origin.y - destination.y) * scale < rect.bottom - rect.top - 84;
    if (close) {
      const frame = focusCamera({ ...camera, zoom }, surface, [
        origin,
        destination,
      ]);
      const originY = surface.height / 2 + (origin.y - frame.center.y) * scale;
      // Reserve a nameplate above the northern end even between adjacent
      // Ruhr cities. Preserve the selected foundation at the other end.
      const clearance = Math.min(
        66,
        rect.bottom -
          rect.top -
          Math.abs(origin.y - destination.y) * scale -
          22,
      );
      const shift =
        Math.max(0, rect.top + clearance - originY) -
        Math.max(0, originY - rect.bottom + clearance);
      return clampCamera(
        {
          ...frame,
          center: { x: frame.center.x, y: frame.center.y - shift / scale },
        },
        surface,
      );
    }
  }
  return focusCamera({ ...camera, zoom }, surface, points);
}

export function panCamera(
  camera: MapCamera,
  surface: MapSurface,
  dx: number,
  dy: number,
): MapCamera {
  const scale = cameraScale(surface, camera.zoom);
  return clampCamera(
    {
      ...camera,
      follow: false,
      center: {
        x: camera.center.x - dx / scale,
        y: camera.center.y - dy / scale,
      },
    },
    surface,
  );
}
export function zoomCamera(
  camera: MapCamera,
  surface: MapSurface,
  zoom: number,
  anchor?: MapPoint,
): MapCamera {
  const next = Math.max(MIN_MAP_ZOOM, Math.min(4, zoom));
  const previousScale = cameraScale(surface, camera.zoom);
  const nextScale = cameraScale(surface, next);
  const point = anchor ?? { x: surface.width / 2, y: surface.height / 2 };
  const previous = mapProjection(surface, camera.center, previousScale)?.read(
    point,
  );
  const projected = mapProjection(surface, camera.center, nextScale)?.read(
    point,
  );
  if (!previous || !projected) return camera;
  return clampCamera(
    {
      center: {
        x: camera.center.x + (previous.x - projected.x),
        y: camera.center.y + (previous.y - projected.y),
      },
      zoom: next,
      follow: false,
    },
    surface,
  );
}

export function focusVisible(
  camera: MapCamera,
  surface: MapSurface,
  point: MapPoint,
) {
  const rect = safeMapRect(surface),
    scale = cameraScale(surface, camera.zoom);
  const position = mapProjection(surface, camera.center, scale)?.project(point);
  if (!position) return false;
  const { x, y } = position;
  return (
    x >= rect.left + 22 &&
    x <= rect.right - 22 &&
    y >= rect.top + 22 &&
    y <= rect.bottom - 22
  );
}
// DOM observations (including display zoom) are in viewport pixels.
// The map, camera, house layout and obstruction insets use local CSS units.
export function surfacePoint(
  surface: Pick<MapSurface, 'width' | 'height'>,
  rect: { left: number; top: number; width: number; height: number },
  point: MapPoint,
) {
  const x = ((point.x - rect.left) * surface.width) / rect.width;
  const y = ((point.y - rect.top) * surface.height) / rect.height;
  if (
    !Number.isFinite(x + y) ||
    Math.min(surface.width, surface.height, rect.width, rect.height) <= 0
  )
    return;
  return { x, y };
}

export function pinchCamera(
  camera: MapCamera,
  surface: MapSurface,
  anchor: MapPoint,
  midpoint: MapPoint,
  ratio: number,
) {
  if (!Number.isFinite(ratio) || ratio <= 0) return camera;
  return panCamera(
    zoomCamera(camera, surface, camera.zoom * ratio, anchor),
    surface,
    midpoint.x - anchor.x,
    midpoint.y - anchor.y,
  );
}

export function wheelZoomTarget(
  zoom: number,
  delta: number,
  mode: number,
  height: number,
) {
  const pixels = delta * (mode === 1 ? 16 : mode === 2 ? height : 1);
  return Math.max(
    MIN_MAP_ZOOM,
    Math.min(
      4,
      zoom * Math.exp(-Math.max(-240, Math.min(240, pixels)) * 0.0015),
    ),
  );
}
