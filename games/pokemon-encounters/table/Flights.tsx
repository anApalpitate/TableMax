import { useState, type CSSProperties } from 'react';
import type { Entry } from './field';
import { type Layout, type Rect, mid } from './layout';
import type { Flight } from './routes';
import { Tile } from './Pieces';
import './flights.css';
const centre = (r: Rect) => r.y + r.h / 2;

function pose(f: Flight, l: Layout) {
  const { from, to, lane, delay, span } = f;
  const dx = mid(from) - mid(to),
    dy = centre(from) - centre(to);
  const high =
    f.phase === 'turn'
      ? from.h * 0.09
      : Math.min(l.h * 0.115, Math.hypot(dx, dy) * 0.32 + 12);
  const w = Math.min(to.w, (to.h * 5) / 7);
  const start = Math.min(from.w, (from.h * 5) / 7) / w;
  const vertical = Math.abs(dy) > Math.abs(dx);
  const right = mid(to) + dx * 0.5 + (vertical ? lane * high : 0);
  const top = centre(to) + dy * 0.5 - (vertical ? 0.13 : lane) * high;
  const clamp = (v: number, limit: number, edge: number) =>
    Math.min(limit - edge, Math.max(edge, v));
  return {
    left: mid(to) - w / 2,
    top: centre(to) - w * 0.7,
    width: w,
    height: w * 1.4,
    '--take-x': dx + 'px',
    '--take-y': dy + 'px',
    '--take-scale': start,
    '--bend-x': clamp(right, l.w, w * 0.55) - mid(to) + 'px',
    '--bend-y': clamp(top, l.h, w * 0.74) - centre(to) + 'px',
    '--apex-scale': Math.min(1.46, (1 + start) * 0.57),
    '--rise': high + 'px',
    '--twist': (f.phase === 'turn' ? 0 : lane * 10) + 'deg',
    '--travel': span + 'ms',
    '--lag': delay + 'ms',
  } as CSSProperties;
}

export function Flights({
  entry,
  routes,
  l,
}: {
  entry: Entry;
  routes: Flight[];
  l: Layout;
}) {
  const [finished, finish] = useState(false);
  if (finished || !routes.length) return null;
  const end = Math.max(...routes.map((f) => f.delay + f.span));
  return (
    <div
      className="pk-flights"
      aria-hidden="true"
      data-verb={entry.action?.verb}
    >
      {routes.map((f, i) => (
        <div
          className="pk-arc"
          key={i}
          data-path={f.phase}
          data-flip={f.flip}
          style={pose(f, l)}
          onAnimationEnd={(event) => {
            if (event.animationName === 'pk-cast' && f.delay + f.span === end)
              finish(true);
          }}
        >
          <div className="pk-air-shadow" />
          <div className="pk-wing">
            <div className="pk-sleeve">
              <Tile face={f.face} />
              {f.flip && <Tile face={null} />}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
