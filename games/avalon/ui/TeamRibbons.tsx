import { useLayoutEffect, useRef } from 'react';
import { sceneAnchor } from '@tablemax/web-host';

// Only confirmed public team members get a ribbon. The path is behind the
// embossed names and never responds to draft, identity or ballot changes.
export function TeamRibbons({ seats }: { seats: readonly string[] }) {
  const layer = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const node = layer.current;
    const board = node?.parentElement;
    const centre = board?.querySelector('.av-council-center');
    if (!node || !board || !centre) return;
    const cords = [...node.querySelectorAll<SVGGElement>('[data-ribbon]')].map(
      (group) => ({
        group,
        portrait: board.querySelector(
          '[data-av-seat="' +
            CSS.escape(group.dataset.ribbon!) +
            '"] .av-seat-portrait',
        ),
      }),
    );
    function position() {
      if (!node || !centre) return;
      const stage = node.getBoundingClientRect();
      if (!stage.width || !stage.height) return;
      const stamp = centre.getBoundingClientRect();
      const start = sceneAnchor(stage, stamp);
      const ends = cords.map(
        ({ portrait }) =>
          portrait && sceneAnchor(stage, portrait.getBoundingClientRect()),
      );
      node.setAttribute('viewBox', '0 0 ' + stage.width + ' ' + stage.height);
      cords.forEach(({ group }, i) => {
        const end = ends[i];
        if (!start || !end) {
          group.style.display = 'none';
          return;
        }
        const dx = end.x - start.x,
          dy = end.y - start.y;
        const length = Math.hypot(dx, dy);
        const trim = Math.min(
          0.82,
          Math.min(
            (stamp.width / 2 + 6) / Math.abs(dx),
            (stamp.height / 2 + 6) / Math.abs(dy),
          ),
        );
        if (!length || !Number.isFinite(trim)) {
          group.style.display = 'none';
          return;
        }
        group.style.display = '';
        const bow = Math.min(18, length * 0.06);
        const path = [
          'M',
          start.x + dx * trim,
          start.y + dy * trim,
          'Q',
          start.x + dx * (1 + trim) * 0.5 - (dy * bow) / length,
          start.y + dy * (1 + trim) * 0.5 + (dx * bow) / length,
          end.x,
          end.y,
        ].join(' ');
        group
          .querySelectorAll('path')
          .forEach((p) => p.setAttribute('d', path));
      });
    }
    const resize = new ResizeObserver(position);
    for (const element of [node, centre, ...cords.map((c) => c.portrait)])
      if (element) resize.observe(element);
    position();
    return () => resize.disconnect();
  }, [seats]);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="av-team-ribbons"
      ref={layer}
    >
      {seats.map((id) => (
        <g key={id} data-ribbon={id} fill="none" strokeLinecap="round">
          <path stroke="#1c2422" strokeWidth="8" />
          <path stroke="#d4ae6f" strokeWidth="6" />
          <path stroke="#198074" strokeWidth="4" />
          <path stroke="#ffe3a0" strokeWidth="1" strokeDasharray="1 6" />
        </g>
      ))}
    </svg>
  );
}
