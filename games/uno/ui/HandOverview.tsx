import { useLayoutEffect, useRef, type RefObject } from 'react';
import { sceneAxis } from '@tablemax/web-host';
import type { Card } from '../types';

/** The strip follows the owner's local ordering. Sliding never focuses or
 * plays a card, and dragging the hand keeps the visible range in sync. */
export function HandOverview({
  scroll,
  cards,
}: {
  scroll: RefObject<HTMLDivElement | null>;
  cards: Card[];
}) {
  const control = useRef<HTMLInputElement>(null);
  const range = useRef<HTMLOutputElement>(null);
  const total = cards.length;
  useLayoutEffect(() => {
    const list = scroll.current,
      slider = control.current,
      readout = range.current;
    if (!list || !slider || !readout) return;
    const track = list.querySelector<HTMLElement>('.uno-hand-cards');
    if (!track) return;
    let leading = 0,
      step = 0;
    const sync = () => {
      const max = list.scrollWidth - list.clientWidth;
      const axis = sceneAxis(0, max, 1000);
      if (!axis || max < 1 || step <= 0) return;
      const x = Math.max(0, Math.min(max, list.scrollLeft));
      const first = Math.max(
        1,
        Math.min(total, 1 + Math.floor((x - leading + step * 0.5) / step)),
      );
      const last =
        x >= max - 1
          ? total
          : Math.min(
              total,
              Math.max(
                first,
                Math.floor(
                  (x + list.clientWidth - leading + step * 0.5) / step,
                ),
              ),
            );
      slider.value = String(Math.round(axis.read(x)));
      const text = first + '–' + last;
      if (readout.textContent !== text) {
        readout.textContent = text;
        slider.setAttribute(
          'aria-valuetext',
          '第 ' + first + ' 至 ' + last + ' 张，共 ' + total + ' 张',
        );
      }
    };
    const size = () => {
      const [one, two] =
        track.querySelectorAll<HTMLButtonElement>('.uno-hand-card');
      if (!one || !two) return;
      step = two.offsetLeft - one.offsetLeft;
      leading = one.offsetLeft;
      const parent = slider.closest<HTMLElement>('.uno-overview');
      if (parent) parent.hidden = list.scrollWidth - list.clientWidth < 1;
      slider.style.setProperty(
        '--span',
        (100 * list.clientWidth) / Math.max(1, list.scrollWidth) + '%',
      );
      sync();
    };
    const observer = new ResizeObserver(size);
    observer.observe(list);
    observer.observe(track);
    size();
    list.addEventListener('scroll', sync, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', sync);
    };
  }, [scroll, total]);
  return (
    <div className="uno-overview">
      <div className="uno-overview-strip">
        <div aria-hidden="true">
          {cards.map((card) => (
            <i key={card.id} data-ink={card.color ?? 'wild'} />
          ))}
        </div>
        <input
          ref={control}
          type="range"
          min={0}
          max={1000}
          step={1}
          defaultValue={0}
          aria-label="浏览长手牌"
          onKeyDown={(e) => {
            const list = scroll.current;
            if (
              !list ||
              !['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.key)
            )
              return;
            const [one, two] =
              list.querySelectorAll<HTMLButtonElement>('.uno-hand-card');
            if (!one || !two) return;
            e.preventDefault();
            const delta = e.key.startsWith('Page')
              ? list.clientWidth * 0.8
              : two.offsetLeft - one.offsetLeft;
            list.scrollBy({
              left: ['ArrowLeft', 'PageUp'].includes(e.key) ? -delta : delta,
              behavior: 'instant',
            });
          }}
          onInput={(e) => {
            const list = scroll.current;
            if (!list) return;
            const axis = sceneAxis(
              0,
              list.scrollWidth - list.clientWidth,
              1000,
            );
            if (axis)
              list.scrollTo({
                left: axis.project(e.currentTarget.valueAsNumber),
                behavior: 'instant',
              });
          }}
        />
      </div>
      <output ref={range} aria-hidden="true" />
    </div>
  );
}
