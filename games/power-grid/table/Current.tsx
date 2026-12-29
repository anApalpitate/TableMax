import { ink } from './pieces';
import { town, toScreen, type Camera, type Size } from './geography';
import type { Receipt } from './model';

/** Transparent, independent overlay. No animated terrain paints and no
 * virtual city buttons. Labels and hit testing stay on the map below. */
export function Connection({
  receipt,
  camera,
  size,
  color,
  number,
}: {
  receipt: Receipt;
  camera: Camera;
  size: Size;
  color: string;
  number: number;
}) {
  if (!receipt.cityId || !receipt.live || size.width < 2 || size.height < 2)
    return null;
  const project = (id: string) => toScreen(town(id), camera, size);
  const aim = project(receipt.cityId);
  if (aim.x < 0 || aim.y < 0 || aim.x > size.width || aim.y > size.height)
    return null;
  // The printed connection fee sits on the straight cable. Arc the pulse
  // slightly to one side and stop short of the house numbers at both ends.
  const points = receipt.line.map(project);
  const route = points
    .slice(1)
    .map((to, i) => {
      const from = points[i]!,
        dx = to.x - from.x,
        dy = to.y - from.y;
      const length = Math.max(1, Math.hypot(dx, dy));
      const gap = Math.min(0.27, 17 / length);
      const bow = Math.min(32, length * 0.43) * (dx < 0 ? -1 : 1);
      return (
        'M ' +
        (from.x + dx * gap) +
        ' ' +
        (from.y + dy * gap) +
        ' Q ' +
        ((from.x + to.x) * 0.5 + (dy / length) * bow) +
        ' ' +
        ((from.y + to.y) * 0.5 - (dx / length) * bow) +
        ' ' +
        (to.x - dx * gap) +
        ' ' +
        (to.y - dy * gap)
      );
    })
    .join(' ');
  const scale = Math.max(0.65, Math.min(1.45, camera.scale * 0.78));
  return (
    <svg
      className="kw-connection"
      aria-hidden="true"
      style={ink(color)}
      viewBox={'0 0 ' + size.width + ' ' + size.height}
      data-segments={Math.max(0, receipt.line.length - 1)}
    >
      {receipt.line.length > 1 && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={route} stroke="var(--wire)" opacity=".82" strokeWidth="8" />
          <path
            className="kw-flow"
            d={route}
            pathLength="100"
            stroke="#fff8b2"
            strokeWidth="4"
          />
        </g>
      )}
      <g
        transform={
          'translate(' + aim.x + ' ' + aim.y + ') scale(' + scale + ')'
        }
      >
        <ellipse
          className="kw-plinth"
          cx="2"
          cy="5"
          rx="25"
          ry="9"
          fill="#2e1a09"
          opacity=".45"
        />
        <g className="kw-lift">
          <path
            d="M-20-22L-4-37 13-37 26-22V-1L8 7H-20Z"
            fill="#3e250d"
            stroke="#553211"
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <path
            d="M-20-22L-5-37 10-22V7H-20Z"
            fill="var(--wire)"
            stroke="#fff1ad"
            strokeWidth="2"
          />
          <path fill="var(--wire)" d="M10-22H26V-1L10 7Z" />
          <path fill="#07212b" opacity=".34" d="M10-22H26V-1L10 7Z" />
          <path
            d="M-6-37H12L28-22H9Z"
            fill="#e59432"
            stroke="#fff1ad"
            strokeWidth="2"
          />
          <path fill="#fff198" d="M15-16h4v6h-4zm6-1h3v6h-3z" />
          <text
            fill="#fff"
            x="-5"
            y="0"
            fontSize="22"
            fontFamily="Arial"
            fontWeight="900"
            textAnchor="middle"
          >
            {number}
          </text>
        </g>
      </g>
    </svg>
  );
}

export function Lights({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 40 36" aria-hidden="true">
      <path d="M3 16 17 4 28 4 38 16V30L27 35H3Z" fill="#081e26" />
      <path d="M4 15 16 4 27 15V32H4Z" fill={lit ? '#ffd361' : '#64948f'} />
      <path d="M27 15H37V28L27 32Z" fill={lit ? '#b75323' : '#477474'} />
      <path
        d="M1 15 15 2H27L39 14 26 17 15 7 4 18Z"
        fill={lit ? '#f59a32' : '#9abdb3'}
      />
      <path
        d="M2 16 15 4 27 16"
        fill="none"
        stroke={lit ? '#fff4ae' : '#cee1cc'}
        strokeWidth="3"
      />
      <path
        d="M8 19h5v6H8zm10 0h5v6h-5zm12-1h4v5h-4z"
        fill={lit ? '#fffce1' : '#123d42'}
      />
      <path fill="#50351e" d="M13 26h5v6h-5z" />
    </svg>
  );
}
