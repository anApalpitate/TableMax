import type { ReactNode } from 'react';
import { GardenSprig } from './GardenSprig';
import { topology, type BoardLayout } from '../shared/topology';
import { nextSelectableSlot } from './board-focus';

export type GridSlot = {
  id: string;
  label: string;
  content: ReactNode;
  className?: string;
};
export type GridMarker = {
  slots: readonly number[];
  label: string;
  accessibleLabel: string;
  className: string;
};

/** Rendering and local selection only; callers supply authorized faces and rule-derived markers. */
export function BoardGrid({
  layout,
  slots,
  selectable = [],
  selected = [],
  locked = false,
  select,
  markers = [],
  showIndex = true,
}: {
  layout: BoardLayout;
  slots: readonly GridSlot[];
  selectable?: readonly number[];
  selected?: readonly number[];
  locked?: boolean;
  select?: ((slot: number) => void) | undefined;
  markers?: readonly GridMarker[];
  showIndex?: boolean;
}) {
  const grid = topology(layout);
  if (slots.length !== grid.count) throw new Error('Invalid rendered board');
  return (
    <div
      className="pokemon-board"
      style={{
        gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
      }}
      aria-label={`${layout.rows} 行 ${layout.columns} 列场地`}
    >
      {slots.map((slot, index) => {
        const marked = markers.filter((marker) => marker.slots.includes(index));
        const className = `card-slot ${selected.includes(index) ? 'selected' : ''} ${marked.map((marker) => marker.className).join(' ')} ${slot.className ?? ''}`;
        const content = (
          <>
            {slot.content}
            {(showIndex ||
              marked.some((marker) => marker.slots[0] === index)) && (
              <span className="slot-index">
                {showIndex && index + 1}
                {marked
                  .filter((marker) => marker.slots[0] === index)
                  .map((marker) => (
                    <span
                      key={marker.accessibleLabel}
                      className="zero-column-badge"
                      aria-label={marker.accessibleLabel}
                      title={marker.accessibleLabel}
                    >
                      {marker.label}
                    </span>
                  ))}
              </span>
            )}
          </>
        );
        return select ? (
          <button
            type="button"
            key={slot.id}
            className={className}
            data-slot={slot.id}
            data-pickable={(!locked && selectable.includes(index)) || undefined}
            data-pick-order={
              selected.includes(index) ? selected.indexOf(index) + 1 : undefined
            }
            disabled={locked || !selectable.includes(index)}
            aria-label={
              selected.length === 2 && selected.includes(index)
                ? slot.label + '，第' + (selected.indexOf(index) + 1) + '个选择'
                : slot.label
            }
            aria-pressed={selected.includes(index)}
            onKeyDown={(event) => {
              if (
                event.altKey ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey
              )
                return;
              const next = nextSelectableSlot(
                index,
                event.key,
                grid,
                selectable,
              );
              if (next === null) return;
              const target = event.currentTarget.parentElement
                ?.querySelectorAll('button[data-slot]')
                .item(next);
              if (target instanceof HTMLButtonElement && !target.disabled) {
                event.preventDefault();
                target.focus();
              }
            }}
            onClick={(event) => {
              select(index);
              const bar = document.querySelector('.submit-choice');
              const bounds = bar?.getBoundingClientRect();
              const rect = event.currentTarget.getBoundingClientRect();
              if (
                bar &&
                bounds &&
                rect.right > bounds.left &&
                rect.left < bounds.right &&
                ['fixed', 'sticky'].includes(getComputedStyle(bar).position) &&
                rect.bottom > bounds.top - 8
              )
                window.scrollBy({
                  top: rect.bottom - bounds.top + 8,
                  behavior: 'instant',
                });
            }}
          >
            {content}
          </button>
        ) : (
          <div
            key={slot.id}
            className={className}
            data-slot={slot.id}
            role="group"
            aria-label={slot.label}
          >
            {content}
          </div>
        );
      })}
      {select && <GardenSprig />}
    </div>
  );
}
