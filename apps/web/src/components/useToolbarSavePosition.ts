import { useLayoutEffect, useRef } from 'react';

/** Acknowledgements stay on the safe top edge, independently of toolbar height. */
export function useToolbarSavePosition(active: boolean) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const light = ref.current;
    if (!active || !light) return;
    const place = () => {
      const viewport = document.documentElement.clientWidth;
      const { width, height, top } = light.getBoundingClientRect();
      const right = viewport - width - 16;
      const center = (viewport - width) / 2;
      // Keep clear of a central cutout and of controls flush with the edge.
      const preferred =
        parseFloat(getComputedStyle(light).top) > 0 ? right : center;
      const blockers = Array.from(
        document.querySelectorAll(
          'header :is(a, button, input, select, img, [data-save-obstacle])',
        ),
        (element) => element.getBoundingClientRect(),
      ).filter(
        (rect) =>
          rect.width &&
          rect.height &&
          rect.bottom > top &&
          rect.top < top + height,
      );
      const fits = (x: number) =>
        blockers.every((rect) => rect.right <= x || rect.left >= x + width);
      const x = [
        preferred,
        right,
        16,
        center,
        ...blockers.map((rect) => rect.right + 2),
      ].find((value) => value >= 0 && value + width <= viewport && fits(value));
      if (x === undefined) {
        delete light.dataset.positioned;
        return;
      }
      light.style.left = x + 'px';
      light.dataset.positioned = '';
    };
    const observer = new ResizeObserver(place);
    observer.observe(light);
    const header = light.closest('header');
    if (header) observer.observe(header);
    let frame = 0;
    const schedule = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          place();
        });
    };
    window.addEventListener('scroll', schedule, true);
    window.visualViewport?.addEventListener('resize', schedule);
    window.addEventListener('resize', place);
    place();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule, true);
      window.visualViewport?.removeEventListener('resize', schedule);
      window.removeEventListener('resize', place);
      delete light.dataset.positioned;
    };
  }, [active]);
  return ref;
}
