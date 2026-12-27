import {
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type RefObject,
} from 'react';

export type Drop = { zone: string; target: string | null };
type Grip = {
  origin: HTMLButtonElement;
  id: number;
  startX: number;
  startY: number;
  ghost?: HTMLElement;
  marker?: HTMLElement;
  target?: HTMLElement | null;
};

function tileId(element: HTMLElement | null) {
  return element?.dataset.rmTile ?? element?.dataset.slot ?? null;
}

// The lifted tile stays above the pointer except near the top, where it
// moves to the side with enough room for the whole face.
function placeGhost(
  ghost: HTMLElement,
  stage: HTMLElement,
  x: number,
  y: number,
) {
  const width = ghost.offsetWidth,
    height = ghost.offsetHeight;
  const inset = Math.max(7, Math.ceil(width * 0.1));
  const gap = inset + 10;
  const clamp = (p: number, max: number) =>
    Math.max(inset, Math.min(p, max - inset));
  const above = y >= height + gap + inset;
  const side = x < stage.clientWidth / 2 ? x + gap : x - gap - width;
  const left = clamp(above ? x - width / 2 : side, stage.clientWidth - width);
  const top = clamp(
    above ? y - height - gap : y - height / 2,
    stage.clientHeight - height,
  );
  ghost.style.transform =
    'translate(' + left + 'px,' + top + 'px) rotateZ(-6deg)';
}

// Empty slots for tiles in the draft are real positions in the rack order.
// Use the very same edge for the visual cue and the eventual insertion.
function rackEdge(
  zone: HTMLElement,
  tile: HTMLElement | null,
  x: number,
  y: number,
) {
  let nearest = tile;
  if (!nearest) {
    let best = Infinity;
    for (const candidate of zone.querySelectorAll<HTMLElement>(
      '[data-rm-tile],[data-slot]',
    )) {
      const r = candidate.getBoundingClientRect();
      const distance = Math.hypot(
        x - r.left - r.width / 2,
        y - r.top - r.height / 2,
      );
      if (distance < best) {
        best = distance;
        nearest = candidate;
      }
    }
  }
  if (!nearest) return null;
  const r = nearest.getBoundingClientRect();
  const after = x >= r.left + r.width / 2;
  const clip = zone.getBoundingClientRect();
  return {
    target: tileId(
      after ? (nearest.nextElementSibling as HTMLElement | null) : nearest,
    ),
    x: after ? r.right : r.left,
    top: Math.max(r.top, clip.top),
    bottom: Math.min(r.bottom, clip.bottom),
  };
}

export function useGrip(
  root: RefObject<HTMLElement | null>,
  locked: boolean,
  drop: (tile: string, spot: Drop) => void,
) {
  const live = useRef<Grip | null>(null);
  const ignore = useRef(false);
  function cancel() {
    const grab = live.current;
    live.current = null;
    if (!grab) return;
    grab.ghost?.remove();
    grab.marker?.remove();
    grab.target?.removeAttribute('data-over');
    if (grab.origin.hasPointerCapture(grab.id))
      grab.origin.releasePointerCapture(grab.id);
  }
  useLayoutEffect(() => {
    if (locked) cancel();
    window.addEventListener('blur', cancel);
    window.addEventListener('resize', cancel);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      cancel();
      window.removeEventListener('blur', cancel);
      window.removeEventListener('resize', cancel);
      document.removeEventListener('visibilitychange', cancel);
    };
  }, [locked]);

  function where(x: number, y: number, origin: HTMLButtonElement) {
    const el = document.elementFromPoint(x, y);
    const zone = el?.closest<HTMLElement>('[data-drop]');
    if (!zone || !root.current?.contains(zone)) return null;
    const tile = el?.closest<HTMLElement>('[data-rm-tile],[data-slot]') ?? null;
    const edge =
      zone.dataset.drop === 'rack' && zone.contains(origin)
        ? rackEdge(zone, tile, x, y)
        : null;
    return { zone, target: edge ? edge.target : tileId(tile), edge };
  }
  return (
    tile: string,
    select: () => void,
  ): ButtonHTMLAttributes<HTMLButtonElement> => ({
    onClick(event) {
      if (locked || (event.detail > 0 && ignore.current)) return;
      select();
    },
    onPointerDown(event) {
      if (locked || !event.isPrimary || event.button !== 0) return;
      cancel();
      ignore.current = false;
      const origin = event.currentTarget;
      live.current = {
        origin,
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
      };
      origin.setPointerCapture(event.pointerId);
    },
    onPointerMove(event) {
      const grip = live.current;
      const stage = root.current;
      if (!grip || grip.id !== event.pointerId || !stage) return;
      const x = event.clientX,
        y = event.clientY;
      if (!grip.ghost) {
        if (Math.hypot(x - grip.startX, y - grip.startY) < 9) return;
        ignore.current = true;
        // No interactive duplicate is created. Only the ivory geometry travels.
        const ghost = document.createElement('span');
        ghost.className = 'rm-tile rm-carry';
        ghost.dataset.color = grip.origin.dataset.color!;
        ghost.dataset.joker = grip.origin.dataset.joker!;
        ghost.setAttribute('aria-hidden', 'true');
        ghost.appendChild(grip.origin.firstElementChild!.cloneNode(true));
        ghost.style.setProperty('--size', grip.origin.offsetWidth + 'px');
        stage.appendChild(ghost);
        grip.ghost = ghost;
      }
      const bounds = stage.getBoundingClientRect();
      const scale = bounds.width / stage.offsetWidth || 1;
      placeGhost(
        grip.ghost,
        stage,
        (x - bounds.left) / scale,
        (y - bounds.top) / scale,
      );
      const hit = where(x, y, grip.origin);
      const edge = hit?.edge;
      if (edge) {
        if (!grip.marker) {
          grip.marker = document.createElement('span');
          grip.marker.className = 'rm-insertion';
          grip.marker.setAttribute('aria-hidden', 'true');
        }
        const marker = grip.marker;
        if (!marker.isConnected) stage.appendChild(marker);
        marker.style.left = (edge.x - bounds.left) / scale + 'px';
        marker.style.top = (edge.top - bounds.top) / scale + 3 + 'px';
        marker.style.height =
          Math.max(0, (edge.bottom - edge.top) / scale - 6) + 'px';
      } else grip.marker?.remove();
      const next = edge ? null : hit?.zone;
      if (grip.target !== next) {
        grip.target?.removeAttribute('data-over');
        grip.target = next ?? null;
        next?.setAttribute('data-over', '');
      }
    },
    onPointerUp(event) {
      const grip = live.current;
      if (!grip || grip.id !== event.pointerId) return;
      const spot = grip.ghost
        ? where(event.clientX, event.clientY, grip.origin)
        : null;
      cancel();
      if (spot && !locked)
        drop(tile, { zone: spot.zone.dataset.drop!, target: spot.target });
    },
    onPointerCancel: cancel,
    onLostPointerCapture(event) {
      if (live.current?.id === event.pointerId) cancel();
    },
  });
}
