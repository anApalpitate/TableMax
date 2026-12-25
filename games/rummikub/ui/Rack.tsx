import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Tile } from '../types';
import type { Binding } from './draft';
import { ControlIcon } from './ControlIcon';
import { NumberTile } from './NumberTile';
import { createPortal } from 'react-dom';
import {
  moveRackTile,
  reconcileRackOrder,
  restoreRackOrder,
  restoreRackCache,
  sortRack,
  type RackSort,
} from './rack-order';

const storageKey = 'tablemax:rummikub:rack-order';
function readOrder(scope: string, tiles: Tile[]) {
  try {
    const cached: unknown = JSON.parse(
      sessionStorage.getItem(storageKey) ?? 'null',
    );
    return restoreRackCache(cached, scope, tiles);
  } catch {
    return restoreRackOrder(null, tiles);
  }
}

export function Rack({
  scope,
  authorized,
  visible = authorized.map((tile) => tile.id),
  bindings = {},
  selected = [],
  disabled = false,
  choose,
  headingId,
}: {
  scope: string;
  authorized: Tile[];
  visible?: string[];
  bindings?: Record<string, Binding>;
  selected?: string[];
  disabled?: boolean;
  choose?(id: string): void;
  headingId?: string;
}) {
  const [order, setOrder] = useState(() => readOrder(scope, authorized));
  const current = reconcileRackOrder(order, authorized);
  const serialized = JSON.stringify(current);
  const cache = JSON.stringify({ scope, order: current });
  if (JSON.stringify(order) !== serialized) setOrder(current);
  const [arranging, setArranging] = useState(false);
  const [drag, setDrag] = useState<{
    id: string;
    before: string | null;
  } | null>(null);
  const rack = useRef<HTMLDivElement>(null);
  const floating = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    pointer: number;
    owner: HTMLButtonElement;
    startX: number;
    startY: number;
    moved: boolean;
    id: string;
    before: string | null;
    x: number;
    y: number;
    viewport: HTMLElement | null;
  } | null>(null);
  const frame = useRef(0);
  const visibleSet = new Set(visible);
  const ids = current.ids.filter((id) => visibleSet.has(id));
  const byId = new Map(authorized.map((tile) => [tile.id, tile]));
  const cancel = () => {
    const active = gesture.current;
    gesture.current = null;
    if (active?.owner.hasPointerCapture(active.pointer))
      active.owner.releasePointerCapture(active.pointer);
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    setDrag(null);
  };
  const moveGhost = (x: number, y: number) => {
    if (!floating.current) return;
    const width = floating.current.ownerDocument.documentElement.clientWidth;
    floating.current.style.transform = `translate3d(${Math.max(0, Math.min(x - 28, width - 56))}px,${Math.max(0, y - 91)}px,0) rotate(-5deg)`;
  };
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, cache);
    } catch {
      /* Optional cache of this seat's authorized IDs and presentation mode. */
    }
  }, [cache]);
  useEffect(() => {
    const stop = () => {
      if (gesture.current) cancel();
    };
    const node = rack.current;
    let width = node?.clientWidth,
      height = node?.clientHeight;
    const observer = new ResizeObserver(() => {
      if (node?.clientWidth !== width || node?.clientHeight !== height) stop();
      width = node?.clientWidth;
      height = node?.clientHeight;
    });
    if (node) observer.observe(node);
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('resize', stop);
    window.addEventListener('blur', stop);
    return () => {
      cancelAnimationFrame(frame.current);
      observer.disconnect();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('resize', stop);
      window.removeEventListener('blur', stop);
    };
  }, []);
  const insertion = (x: number, y: number, id: string) => {
    const buttons = [
      ...(rack.current?.querySelectorAll<HTMLButtonElement>(
        'button[data-tile-id]',
      ) ?? []),
    ].filter((button) => button.dataset.tileId !== id);
    // Read each tile once per preview, after any auto-scroll. Keep the
    // physical tile ID separate from this frame's row and column.
    let distance = Infinity;
    let before: string | null = id;
    for (const [index, button] of buttons.entries()) {
      const rect = button.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const dx = x - rect.left - rect.width / 2;
      const dy = y - rect.top - rect.height / 2;
      const d = dx * dx + dy * dy;
      if (d >= distance) continue;
      distance = d;
      before =
        dx < 0 || y < rect.top
          ? button.dataset.tileId!
          : (buttons[index + 1]?.dataset.tileId ?? null);
    }
    return before;
  };
  const tick = () => {
    frame.current = 0;
    const pending = gesture.current;
    if (!pending || !pending.moved) return;
    const viewport = pending.viewport;
    if (viewport) {
      const bounds = viewport.getBoundingClientRect();
      const step =
        pending.y < bounds.top + 32
          ? -6
          : pending.y > bounds.bottom - 32
            ? 6
            : 0;
      if (step) {
        const previous = viewport.scrollTop;
        viewport.scrollTop += step;
        if (previous !== viewport.scrollTop)
          frame.current = requestAnimationFrame(tick);
      }
    }
    const before = insertion(pending.x, pending.y, pending.id);
    if (before !== pending.before) {
      pending.before = before;
      setDrag({ id: pending.id, before });
    }
    moveGhost(pending.x, pending.y);
  };
  const down = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    if (!arranging || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    cancel();
    event.currentTarget.setPointerCapture(event.pointerId);
    let viewport = rack.current?.parentElement ?? null;
    while (
      viewport &&
      !/(auto|scroll)/.test(getComputedStyle(viewport).overflowY)
    )
      viewport = viewport.parentElement;
    gesture.current = {
      pointer: event.pointerId,
      owner: event.currentTarget,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      id,
      before: id,
      x: event.clientX,
      y: event.clientY,
      viewport,
    };
    setDrag({ id, before: id });
    moveGhost(event.clientX, event.clientY);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const pending = gesture.current;
    if (!pending || pending.pointer !== event.pointerId) return;
    event.preventDefault();
    pending.x = event.clientX;
    pending.y = event.clientY;
    if (Math.hypot(pending.x - pending.startX, pending.y - pending.startY) >= 4)
      pending.moved = true;
    if (!frame.current) frame.current = requestAnimationFrame(tick);
  };
  const up = (event: PointerEvent<HTMLButtonElement>) => {
    const pending = gesture.current;
    if (!pending || pending.pointer !== event.pointerId) return;
    const bounds = rack.current?.getBoundingClientRect();
    if (
      bounds &&
      (pending.moved ||
        Math.hypot(
          event.clientX - pending.startX,
          event.clientY - pending.startY,
        ) >= 4) &&
      rack.current?.contains(event.currentTarget) &&
      event.clientX >= bounds.left - 12 &&
      event.clientX <= bounds.right + 12 &&
      event.clientY >= bounds.top - 12 &&
      event.clientY <= bounds.bottom + 12
    ) {
      // The last move can still be queued, or a row may have scrolled.
      const before = insertion(event.clientX, event.clientY, pending.id);
      setOrder(moveRackTile(current, pending.id, before));
    }
    cancel();
  };
  return (
    <>
      {drag &&
        byId.has(drag.id) &&
        createPortal(
          <div
            ref={(node) => {
              floating.current = node;
              const active = gesture.current;
              if (active) moveGhost(active.x, active.y);
            }}
            aria-hidden="true"
            className="rk-screen rk-floating-tile"
          >
            <NumberTile
              tile={byId.get(drag.id)!}
              {...(bindings[drag.id] ? { binding: bindings[drag.id] } : {})}
            />
          </div>,
          document.body,
        )}
      <div className="rk-section-heading rk-rack-heading">
        <h2 id={headingId}>我的牌架</h2>
        <div className="rk-rack-controls">
          <select
            aria-label="牌架排序"
            value={current.mode}
            onChange={(event) => {
              cancel();
              const mode = event.target.value as RackSort;
              setOrder({ mode, ids: sortRack(authorized, mode) });
            }}
          >
            <option value="color">按颜色</option>
            <option value="value">按数字</option>
            <option value="dealt">原顺序</option>
          </select>
          <button
            type="button"
            className="rk-icon-button"
            aria-label="整理牌架"
            title={
              arranging ? '完成牌架整理' : '整理牌架：拖动或用 Alt 加方向键移动'
            }
            aria-pressed={arranging}
            onClick={() => {
              cancel();
              setArranging(!arranging);
            }}
          >
            <ControlIcon name="arrange" />
          </button>
        </div>
      </div>
      <div
        className="rk-rack"
        ref={rack}
        data-own-rack
        data-rack-arranging={arranging}
        data-drop-end={drag?.before === null || undefined}
        onLostPointerCapture={(event) => {
          if (gesture.current?.pointer === event.pointerId) cancel();
        }}
        onKeyDown={(event) => {
          if (arranging && event.key === 'Escape') {
            cancel();
            setArranging(false);
          }
        }}
      >
        {ids.map((id) => (
          <NumberTile
            key={id}
            tile={byId.get(id)!}
            {...(bindings[id] ? { binding: bindings[id] } : {})}
            selected={selected.indexOf(id) + 1}
            extraClass={`${drag?.id === id ? ' rk-tile--dragging' : ''}${drag?.before === id && drag.id !== id ? ' rk-tile--insert' : ''}`}
            onSelect={() => {
              if (!arranging && !disabled) choose?.(id);
            }}
            buttonProps={{
              'aria-disabled': Boolean(choose && disabled && !arranging),
              title: 'Alt 加方向键整理牌架',
              onPointerDown: (event) => down(event, id),
              onPointerMove: move,
              onPointerUp: up,
              onPointerCancel: (event) => {
                if (gesture.current?.pointer === event.pointerId) cancel();
              },
              onKeyDown: (event) => {
                if (
                  !event.altKey ||
                  !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(
                    event.key,
                  )
                )
                  return;
                event.preventDefault();
                cancel();
                const columns = rack.current
                  ? getComputedStyle(rack.current).gridTemplateColumns.split(
                      ' ',
                    ).length
                  : 1;
                const delta =
                  event.key === 'ArrowLeft'
                    ? -1
                    : event.key === 'ArrowRight'
                      ? 1
                      : event.key === 'ArrowUp'
                        ? -columns
                        : columns;
                const at = ids.indexOf(id);
                const target = Math.max(
                  0,
                  Math.min(ids.length - 1, at + delta),
                );
                if (target === at) return;
                const neighbors = ids.filter((entry) => entry !== id);
                setOrder(moveRackTile(current, id, neighbors[target] ?? null));
              },
            }}
          />
        ))}
        {!ids.length && <p>牌架已清空</p>}
      </div>
    </>
  );
}
