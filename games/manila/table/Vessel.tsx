import type { CSSProperties } from 'react';
import { useChart } from './signs';
import { palette, seatColors, type CargoId } from './voyage';

/** The chart and the 3D scene use the same public cargo and positions. It
 * also works without the Godot runtime, including the first pending frame. */
export function Vessel({ id }: { id: CargoId }) {
  const { anchors, model } = useChart();
  if (anchors) return null;
  const boat = model.boats.find((b) => b.id === id);
  if (!boat) return null;
  const level =
    boat.end === 'sea' ? Math.min(13, Math.max(0, boat.pos)) / 13 : 1;
  return (
    <span
      className="mh-water"
      data-vessel={id}
      aria-hidden="true"
      style={{ '--wake': level, '--cargo': palette[id] } as CSSProperties}
    >
      <span className="mh-hull">
        <svg viewBox="0 0 104 55" fill="none" strokeLinejoin="round">
          <ellipse
            cx="54"
            cy="47"
            rx="46"
            ry="6.5"
            fill="#053744"
            opacity=".6"
          />
          <g stroke="#89e1d6" strokeWidth="1.8" strokeLinecap="round">
            <path d="M0 40q10 7 21 7m-8 4 13 1m48-1q18-1 26-9m-83-4 8 3" />
          </g>
          <path d="M34 29V3" stroke="#62371b" strokeWidth="3.4" />
          <path
            d="M33 4Q24 1 13 5l6 4-6 4q10-4 20-1z"
            fill="var(--cargo)"
            stroke="#fff1bf"
            strokeWidth="1.4"
          />
          <path d="M32 12 17 28h16z" fill="#fff3be" />
          <path
            d="M6 24q31 10 92-4L83 42c-11 7-50 8-62 3z"
            fill="#743b1f"
            stroke="#442114"
            strokeWidth="2.3"
          />
          <path d="M10 27q36 9 83-3l-9 14q-23 8-64 2z" fill="var(--cargo)" />
          <path
            d="M7 25q30 11 90-4M18 41q37 7 67-1"
            stroke="#fcc763"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          {boat.crew.map((index, i) => (
            <circle
              key={i}
              cx={27 + i * 15}
              cy={35}
              r={4.8}
              stroke="#fff5cf"
              strokeWidth={1.5}
              fill={seatColors[index]}
            />
          ))}
        </svg>
        <i />
      </span>
    </span>
  );
}
