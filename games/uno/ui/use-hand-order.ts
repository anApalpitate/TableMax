import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Card } from '../types';
import { readOrder, reconcileOrder, sortedHand } from './hand-order';

export function useHandOrder(
  cards: Card[],
  legal: Set<string>,
  scope: string,
  boundary: string,
  locked: boolean,
) {
  const key = `uno-hand:${scope}`;
  const [order, setOrder] = useState(() => readOrder(key));
  const current = reconcileOrder(order, cards, legal);
  const serialized = JSON.stringify(current);
  if (JSON.stringify(order) !== serialized) setOrder(current);
  const scroll = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{
    id: string;
    before: string | null;
  } | null>(null);
  const gesture = useRef<{
    id: string;
    pointer: number;
    x: number;
    y: number;
    lastX: number;
    owner: HTMLButtonElement;
    before: string | null;
    held: boolean;
    moved: boolean;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const suppress = useRef(0);
  const frame = useRef(0);
  const edge = useRef(0);
  const cancel = () => {
    if (gesture.current) {
      clearTimeout(gesture.current.timer);
      if (gesture.current.held || gesture.current.moved)
        suppress.current = Date.now() + 500;
    }
    const old = gesture.current;
    gesture.current = null;
    if (old?.owner.hasPointerCapture(old.pointer))
      old.owner.releasePointerCapture(old.pointer);
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    edge.current = 0;
    setDrag(null);
  };
  useEffect(() => {
    try {
      sessionStorage.setItem(key, serialized);
    } catch {
      /* Optional local cache. */
    }
  }, [key, serialized]); // Only this player's IDs and presentation preferences.
  useEffect(() => {
    queueMicrotask(cancel);
    return () => {
      if (gesture.current) {
        clearTimeout(gesture.current.timer);
        if (gesture.current.held || gesture.current.moved)
          suppress.current = Date.now() + 500;
      }
      gesture.current = null;
      cancelAnimationFrame(frame.current);
    };
    // Server decisions cancel gestures, but never reset committed manual order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundary, locked, cards.map((card) => card.id).join('|')]);
  useEffect(() => {
    // The pointer and the insertion preview belong to one layout. Keep the
    // manual order but discard an unfinished gesture if that layout vanishes.
    const stop = () => {
      if (gesture.current) cancel();
    };
    const background = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', background);
    window.addEventListener('resize', stop);
    window.addEventListener('blur', stop);
    return () => {
      document.removeEventListener('visibilitychange', background);
      window.removeEventListener('resize', stop);
      window.removeEventListener('blur', stop);
    };
  }, []);
  const insertion = (x: number, id: string) => {
    const buttons = [
      ...(scroll.current?.querySelectorAll<HTMLButtonElement>(
        '[data-card-id]',
      ) ?? []),
    ];
    // Split the exposed part of each card in two. Hidden overlap is not a
    // usable drop target, and the last card exposes its full face.
    const faces = buttons.map((button) => button.getBoundingClientRect());
    for (const [i, button] of buttons.entries()) {
      if (button.dataset.cardId === id) continue;
      const face = faces[i]!;
      const right = Math.min(face.right, faces[i + 1]?.left ?? face.right);
      if (x < (face.left + right) / 2) return button.dataset.cardId ?? null;
    }
    return null;
  };
  const tick = () => {
    frame.current = 0;
    const pending = gesture.current,
      list = scroll.current;
    if (!pending?.held || !list) return;
    const original = list.scrollLeft;
    if (edge.current) list.scrollLeft += edge.current;
    const before = insertion(pending.lastX, pending.id);
    if (before !== pending.before) {
      pending.before = before;
      setDrag({ id: pending.id, before });
    }
    if (edge.current && list.scrollLeft !== original)
      frame.current = requestAnimationFrame(tick);
  };
  const down = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    if (locked || event.button !== 0 || !event.isPrimary) return;
    cancel();
    const target = event.currentTarget;
    // End even a quick swipe over another card on the original control.
    target.setPointerCapture(event.pointerId);
    const pending = {
      id,
      pointer: event.pointerId,
      owner: target,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      before: id as string | null,
      held: false,
      moved: false,
      timer: setTimeout(() => {
        if (gesture.current !== pending || pending.moved) return;
        pending.held = true;
        setDrag({ id, before: id });
      }, 320),
    };
    gesture.current = pending;
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const pending = gesture.current;
    if (!pending || pending.pointer !== event.pointerId || !scroll.current)
      return;
    if (
      !pending.held &&
      Math.hypot(event.clientX - pending.x, event.clientY - pending.y) > 8
    ) {
      pending.moved = true;
      clearTimeout(pending.timer);
    }
    if (!pending.held) {
      if (pending.moved)
        scroll.current.scrollLeft -= event.clientX - pending.lastX;
      pending.lastX = event.clientX;
      return;
    }
    event.preventDefault();
    pending.lastX = event.clientX;
    if (Math.abs(event.clientX - pending.x) > 4) pending.moved = true;
    if (!frame.current && pending.moved)
      frame.current = requestAnimationFrame(tick);
    const bounds = scroll.current.getBoundingClientRect();
    edge.current =
      event.clientX < bounds.left + 32
        ? -7
        : event.clientX > bounds.right - 32
          ? 7
          : 0;
  };
  const up = (event: PointerEvent<HTMLButtonElement>) => {
    const pending = gesture.current;
    if (!pending || pending.pointer !== event.pointerId) return;
    if (pending.held && pending.moved && scroll.current) {
      const box = scroll.current.getBoundingClientRect();
      if (
        event.clientX < box.left - 8 ||
        event.clientX > box.right + 8 ||
        event.clientY < box.top - 8 ||
        event.clientY > box.bottom + 8
      ) {
        cancel();
        return;
      }
      pending.before = insertion(event.clientX, pending.id);
      const ids = current.ids.filter((id) => id !== pending.id);
      ids.splice(
        pending.before ? Math.max(0, ids.indexOf(pending.before)) : ids.length,
        0,
        pending.id,
      );
      setOrder({ ...current, ids, manual: true });
    }
    cancel();
  };
  return {
    ids: current.ids,
    mode: current.mode,
    scroll,
    drag,
    down,
    move,
    up,
    cancel: (event: PointerEvent<HTMLButtonElement>) => {
      if (gesture.current?.pointer === event.pointerId) cancel();
    },
    canClick: () => Date.now() > suppress.current,
    sort: () => {
      cancel();
      const mode = current.mode === 'color' ? 'number' : 'color';
      setOrder({ mode, manual: false, ids: sortedHand(cards, legal, mode) });
    },
    shift: (id: string, delta: number) => {
      if (locked) return;
      cancel();
      const ids = [...current.ids];
      const index = ids.indexOf(id);
      if (index < 0) return;
      const target = Math.max(0, Math.min(ids.length - 1, index + delta));
      ids.splice(index, 1);
      ids.splice(target, 0, id);
      setOrder({ ...current, ids, manual: true });
    },
  };
}
