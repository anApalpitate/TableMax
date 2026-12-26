// A position belongs to an oriented world interval. Its CSS projection can
// grow or reverse direction without changing the ordered game objects.
export function sceneAxis(start: number, end: number, units: number) {
  const span = end - start;
  if (
    !Number.isFinite(span) ||
    !Number.isFinite(units) ||
    span === 0 ||
    units <= 0
  )
    return;
  const project = (value: number) =>
    value === units ? end : start + (value / units) * span;
  const read = (pixel: number) =>
    pixel === start ? 0 : ((pixel - start) / span) * units;
  return { project, read };
}

// Larger tables get a bounded amount of extra room. This is measured once in
// usable CSS pixels, never by device pixel ratio or a second display zoom.
export function sceneFrame(
  width: number,
  height: number,
  baseWidth: number,
  baseHeight: number,
  max: number,
) {
  if (
    ![width, height, baseWidth, baseHeight, max].every(Number.isFinite) ||
    width < 0 ||
    height < 0 ||
    baseWidth <= 0 ||
    baseHeight <= 0 ||
    max < 1
  ) {
    throw new RangeError('Invalid scene bounds');
  }
  const scale = Math.max(
    1,
    Math.min(max, width / baseWidth, height / baseHeight),
  );
  return {
    width: Math.round(baseWidth * scale),
    height: Math.round(baseHeight * scale),
    scale,
  };
}

// Reference art dimensions constrain growth only. Local controls still reflow
// against the actual surface, including at sizes below the reference artwork.
export function tableWorkspace(
  available: { width: number; height: number },
  player: boolean,
  { width = player ? 1440 : 1920, height = player ? 900 : 1080, max = 2 } = {},
) {
  return sceneFrame(available.width, available.height, width, height, max);
}

type Point = { x: number; y: number };
type Bounds = Point & { width: number; height: number };

// All boxes are expressed in one space, which can be the map's units or
// local CSS pixels. The owner supplies ordered alternatives, including any
// callout or outside position. Never silently overlap a mandatory object.
export function chooseSceneBox(
  stage: Bounds,
  candidates: readonly Bounds[],
  occupied: readonly Bounds[],
  gap = 0,
  inset = gap,
) {
  if (!Number.isFinite(gap + inset) || gap < 0 || inset < 0) return;
  return candidates.find(
    (b) =>
      b.width > 0 &&
      b.height > 0 &&
      b.x >= stage.x + inset &&
      b.y >= stage.y + inset &&
      b.x + b.width <= stage.x + stage.width - inset &&
      b.y + b.height <= stage.y + stage.height - inset &&
      occupied.every(
        (other) =>
          b.x + b.width + gap <= other.x ||
          other.x + other.width + gap <= b.x ||
          b.y + b.height + gap <= other.y ||
          other.y + other.height + gap <= b.y,
      ),
  );
}

/** An orthographic transform in CSS pixels. The caller owns the safe rectangle,
 * camera policy and clamping. Inverse coordinates deliberately remain unbounded
 * so a caller can reject a pointer in a letterbox rather than snapping it. */
export function sceneCamera(
  world: Bounds,
  stage: Bounds,
  options: { center?: Point; scale?: number } = {},
) {
  const center = options.center ?? {
    x: world.x + world.width / 2,
    y: world.y + world.height / 2,
  };
  const scale =
    options.scale ??
    Math.min(stage.width / world.width, stage.height / world.height);
  if (
    ![
      world.x,
      world.y,
      stage.x,
      stage.y,
      center.x,
      center.y,
      scale,
      world.width,
      world.height,
      stage.width,
      stage.height,
    ].every(Number.isFinite) ||
    Math.min(scale, world.width, world.height, stage.width, stage.height) <= 0
  )
    return;
  const x = stage.x + stage.width / 2 - center.x * scale;
  const y = stage.y + stage.height / 2 - center.y * scale;
  const project = (p: Point) => ({ x: x + p.x * scale, y: y + p.y * scale });
  const read = (p: Point) => ({ x: (p.x - x) / scale, y: (p.y - y) / scale });
  const bounds = {
    ...project(world),
    width: world.width * scale,
    height: world.height * scale,
  };
  // Keep the same world point beneath a cursor or pinch midpoint. Each game
  // still owns zoom limits, clamping, insets and the decision to follow.
  function moveCenter(from: Point, to: Point, nextScale: number) {
    if (
      !(nextScale > 0) ||
      ![nextScale, from.x, from.y, to.x, to.y].every(Number.isFinite)
    )
      return;
    const anchor = read(from);
    return {
      x: anchor.x - (to.x - stage.x - stage.width / 2) / nextScale,
      y: anchor.y - (to.y - stage.y - stage.height / 2) / nextScale,
    };
  }
  return { x, y, scale, project, read, bounds, moveCenter };
}

/** Convert the center of a measured object into the local CSS space of an
 * overlay. Off-screen, empty and stale measurements cannot start a flight. */
export function sceneAnchor(stage: Bounds, object: Bounds) {
  const x = object.x - stage.x + object.width / 2;
  const y = object.y - stage.y + object.height / 2;
  if (
    ![x, y, stage.width, stage.height, object.width, object.height].every(
      Number.isFinite,
    ) ||
    Math.min(stage.width, stage.height, object.width, object.height) <= 0 ||
    x < 0 ||
    y < 0 ||
    x > stage.width ||
    y > stage.height
  )
    return null;
  return { x, y };
}

// The endpoints and deflection are in the same local CSS space. The caller
// sets the maximum rise relative to travel, even for a very short move.
export function sceneArc(
  from: Point,
  to: Point,
  { rise, bend, limit }: { rise: number; bend: number; limit: number },
) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  if (
    ![distance, rise, bend, limit].every(Number.isFinite) ||
    distance === 0 ||
    limit < 0 ||
    rise < 0
  )
    return [];
  const lift = Math.min(rise, distance * limit);
  return Array.from({ length: 17 }, (_, i) => {
    const t = i / 16;
    if (i === 16) return { x: to.x, y: to.y, t };
    const offset = Math.sin(Math.PI * t);
    return {
      x: from.x + dx * t + offset * bend,
      y: from.y + dy * t - offset * lift,
      t,
    };
  });
}
