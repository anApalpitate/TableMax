import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// Only the current projection is sampled. Proxies have no tile id, input,
// focus, or text alternative. Buttons stay in their final hit boxes.
export function ivoryProxy(
  tile: HTMLElement,
  kind: 'rm-carry' | 'rm-transfer',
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
  proxy.style.setProperty('--size', tile.offsetWidth + 'px');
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
  saved = false,
  delay = 0,
) {
  const endX = (target.left - base.left) / scale,
    endY = (target.top - base.top) / scale;
  const x =
    (from.left + from.width / 2 - target.left - target.width / 2) / scale;
  const y =
    (from.top + from.height / 2 - target.top - target.height / 2) / scale;
  const d = Math.hypot(x, y);
  const lift = Math.min(54, d * 0.12, tile.offsetHeight * 0.68);
  const ratio = saved
    ? 0.62
    : Math.min(1.6, Math.max(0.54, from.width / target.width));
  const duration = saved ? 445 : Math.min(285, 136 + d * 0.29);
  const turn = x > 0 ? 1 : -1;
  const proxy = ivoryProxy(tile, 'rm-transfer');
  proxy.style.left = endX + 'px';
  proxy.style.top = endY + 'px';
  root.appendChild(proxy);
  const travel = proxy.animate(
    [
      {
        transform:
          'translate(' +
          x +
          'px,' +
          y +
          'px) scale(' +
          ratio +
          ') rotateZ(' +
          turn * 4 +
          'deg)',
        opacity: saved ? 0 : 1,
      },
      { offset: 0.18, opacity: 1 },
      {
        offset: 0.47,
        transform:
          'translate(' +
          x * 0.46 +
          'px,' +
          (y * 0.46 - lift) +
          'px) scale(1.05) rotateX(-10deg) rotateZ(' +
          turn * 6 +
          'deg)',
      },
      { offset: 0.89, transform: 'translate(0,2px) scale(.985, .96)' },
      { transform: 'none', opacity: 1 },
    ],
    {
      duration,
      delay,
      easing: 'cubic-bezier(.23,.56,.31,1)',
      fill: 'backwards',
    },
  );
  travel.id = saved ? 'rm-land' : 'rm-snap';
  const hide = tile.firstElementChild!.animate(
    [{ opacity: 0 }, { opacity: 0 }],
    { duration: duration + delay },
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
      changes.push({ tile, from, to });
    }
    for (const { tile, from, to } of changes.slice(0, 24))
      moving.current.push(transfer(board, tile, from, to, scale, base));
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
