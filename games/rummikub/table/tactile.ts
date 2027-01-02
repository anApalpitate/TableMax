import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// Only the current projection is sampled. Proxies have no tile id, input,
// focus, or text alternative. Buttons stay in their final hit boxes.
export function ivoryProxy(
  tile: HTMLElement,
  kind: 'rm-carry' | 'rm-transfer',
  width = tile.offsetWidth,
) {
  const proxy = document.createElement('span');
  proxy.className = 'rm-tile ' + kind;
  proxy.dataset.color = tile.dataset.color!;
  proxy.dataset.joker = tile.dataset.joker!;
  proxy.setAttribute('aria-hidden', 'true');
  const block = tile.firstElementChild!.cloneNode(true) as Element;
  // Reuse the original jester gradients instead of duplicating their ids.
  block.querySelector('defs')?.remove();
  proxy.appendChild(block);
  proxy.style.setProperty('--size', width + 'px');
  return proxy;
}

function positions(root: HTMLElement) {
  const map = new Map<string, DOMRect>();
  for (const node of root.querySelectorAll<HTMLElement>('[data-rm-tile]')) {
    const r = node.getBoundingClientRect();
    if (r.width) map.set(node.dataset.rmTile!, r);
  }
  return map;
}

export function transfer(
  root: HTMLElement,
  tile: HTMLElement,
  from: DOMRect,
  target: DOMRect,
  scale: number,
  base: DOMRect,
  { saved = false, delay = 0, released = false } = {},
) {
  const endX = (target.left - base.left) / scale,
    endY = (target.top - base.top) / scale;
  const x =
    (from.left + from.width / 2 - target.left - target.width / 2) / scale;
  const y =
    (from.top + from.height / 2 - target.top - target.height / 2) / scale;
  const d = Math.hypot(x, y);
  const width = target.width / scale;
  const lift = Math.min(44, d * (released ? 0.055 : 0.105), width * 0.68);
  const ratio = saved ? 0.62 : from.width / target.width;
  const duration = saved
    ? Math.min(320, 220 + d * 0.15)
    : Math.min(225, 115 + d * 0.34);
  const turn = released ? -6 : saved ? Math.sign(x) * 5 : 0;
  // A single time curve drives the entire arc through the last frame.
  const proxy = ivoryProxy(tile, 'rm-transfer', width);
  proxy.style.left = endX + 'px';
  proxy.style.top = endY + 'px';
  if (tile.closest('.rm-rack')) proxy.dataset.rack = 'true';
  if (released) proxy.dataset.released = 'true';
  root.appendChild(proxy);
  const travel = proxy.animate(
    Array.from({ length: 9 }, (_, i) => {
      const progress = i / 8;
      const left = 1 - progress;
      const arc = 4 * progress * left;
      const size = 1 + (ratio - 1) * left + arc * (released ? 0 : 0.045);
      return {
        transform: `translate3d(${x * left}px, ${y * left - lift * arc}px, 0) scale(${size}) rotateZ(${turn * left}deg)`,
        opacity: saved && !i ? 0 : 1,
      };
    }),
    {
      duration,
      delay,
      easing: 'cubic-bezier(.25,.48,.42,1)',
      fill: 'backwards',
    },
  );
  travel.id = saved ? 'rm-land' : 'rm-snap';
  const hide = tile.firstElementChild!.animate(
    [{ opacity: 0 }, { opacity: 0 }],
    { duration: duration + delay, fill: 'backwards' },
  );
  hide.id = 'rm-wait';
  const clear = () => {
    proxy.remove();
    hide.cancel();
  };
  travel.onfinish = travel.oncancel = clear;
  return { travel, hide, clear };
}

export function useTileMotion(
  root: RefObject<HTMLElement | null>,
  quiet: boolean,
) {
  const pending = useRef<{
    before: Map<string, DOMRect>;
    drop?: DOMRect | undefined;
  } | null>(null);
  const released = useRef<{ id: string; box: DOMRect } | null>(null);
  const moving = useRef<ReturnType<typeof transfer>[]>([]);
  function cancel() {
    pending.current = null;
    for (const { travel, clear } of moving.current) {
      travel.cancel();
      clear();
    }
    moving.current = [];
  }
  // This component lives inside the board. Its parent's ref is attached
  // after child layout effects on first mount.
  useEffect(() => {
    const board = root.current;
    if (!board) return;
    board.addEventListener('pointerdown', cancel, true);
    board.addEventListener('keydown', cancel, true);
    board.addEventListener('scroll', cancel, true);
    window.addEventListener('resize', cancel);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      cancel();
      board.removeEventListener('pointerdown', cancel, true);
      board.removeEventListener('keydown', cancel, true);
      board.removeEventListener('scroll', cancel, true);
      window.removeEventListener('resize', cancel);
      document.removeEventListener('visibilitychange', cancel);
    };
  }, [root]);
  useLayoutEffect(() => {
    if (quiet) {
      cancel();
      return;
    }
    const { before, drop } = pending.current ?? {},
      board = root.current;
    pending.current = null;
    if (!before || !board || document.hidden) return;
    const base = board.getBoundingClientRect();
    const scale = base.width / board.offsetWidth;
    if (!scale) return;
    const felt = board.querySelector('.rm-felt')?.getBoundingClientRect();
    const rack = board.querySelector('.rm-slots')?.getBoundingClientRect();
    const visible = (pos: DOMRect, view: DOMRect | undefined) =>
      !!view &&
      pos.top >= view.top - 3 &&
      pos.bottom <= view.bottom + 3 &&
      pos.left >= view.left - 3 &&
      pos.right <= view.right + 3;
    const changes = [];
    for (const tile of board.querySelectorAll<HTMLElement>('[data-rm-tile]')) {
      const from = before.get(tile.dataset.rmTile!);
      if (!from) continue;
      const to = tile.getBoundingClientRect();
      if (!to.width || Math.hypot(from.x - to.x, from.y - to.y) < 4) continue;
      if (
        !visible(to, tile.closest('.rm-felt') ? felt : rack) ||
        !(visible(from, felt) || visible(from, rack) || from === drop)
      )
        continue;
      if (from === drop) changes.unshift({ tile, from, to });
      else changes.push({ tile, from, to });
    }
    // Always include the released tile, even if a large meld reshuffled.
    for (const { tile, from, to } of changes.slice(0, 24))
      moving.current.push(
        transfer(board, tile, from, to, scale, base, {
          released: from === drop,
        }),
      );
  });
  return {
    release(id: string, box: DOMRect) {
      released.current = { id, box };
    },
    prepare() {
      cancel();
      if (!quiet && root.current && !document.hidden) {
        const before = positions(root.current);
        if (released.current)
          before.set(released.current.id, released.current.box);
        pending.current = { before, drop: released.current?.box };
      }
    },
    clear() {
      released.current = null;
    },
  };
}
