import { useId, useState } from 'react';
import { BOARD_HEIGHT, GERMANY_EDGES, GERMANY_REGIONS } from '../data/germany';
import { MAP_CITIES, POSITIONS, quoteFrame } from './map-layout';
import type { MapPoint } from './map-camera';

type WindowRect = MapPoint & { width: number; height: number };
type Network = { cities: readonly string[]; color: string };

// The small diagram shares the board's 90-degree orientation. It draws
// only known public cities, optional public pieces and the supplied quote.
// It cannot look up a player, choose a city or compute a new route.
export function GridDiagram({
  regions,
  networks = [],
  destination,
  route = [],
  segment,
  windowRect,
}: {
  regions?: readonly string[];
  networks?: readonly Network[];
  destination: string | null;
  route?: readonly string[];
  segment?: number | undefined;
  windowRect?: WindowRect;
}) {
  const id = useId().replaceAll(':', '');
  const active = (region: string) => !regions || regions.includes(region);
  const target = destination ? POSITIONS[destination] : undefined;
  const frame = quoteFrame(route);
  const first = route[0] ? POSITIONS[route[0]] : undefined;
  return (
    <svg
      className="pg-grid-diagram"
      viewBox={[frame.x, frame.y, frame.width, frame.height].join(' ')}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern
          width="50"
          height="50"
          patternUnits="userSpaceOnUse"
          id={id + '-mesh'}
        >
          <path
            d="M0 50V0H50"
            stroke="#fff6c8"
            strokeOpacity=".16"
            fill="none"
            strokeWidth="3"
          />
        </pattern>
        <linearGradient id={id + '-sky'} x2=".3" y2="1">
          <stop stopColor="#326e70" />
          <stop offset="1" stopColor="#123c48" />
        </linearGradient>
      </defs>
      <rect width="1200" height="900" fill={'url(#' + id + '-sky)'} />
      <rect width="1200" height="900" fill={'url(#' + id + '-mesh)'} />
      <g
        transform={`translate(${BOARD_HEIGHT} 0) rotate(90)`}
        stroke="#f2d493"
        strokeWidth="4"
      >
        {GERMANY_REGIONS.map((r) => (
          <path
            key={r.id}
            d={r.path}
            fill={r.color}
            opacity={active(r.id) ? 0.94 : 0.22}
          />
        ))}
      </g>
      <g
        fill="none"
        stroke="#263a34"
        strokeWidth="5"
        opacity={route.length ? 0.52 : 0.8}
      >
        {GERMANY_EDGES.map((e) => {
          const a = POSITIONS[e.from]!,
            b = POSITIONS[e.to]!;
          return (
            <line
              key={e.from + ':' + e.to}
              data-grid-link=""
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              opacity={active(a.region) && active(b.region) ? 1 : 0.23}
            />
          );
        })}
      </g>
      {windowRect && (
        <rect
          className="pg-chart-window"
          {...windowRect}
          fill="#f4ffbf"
          fillOpacity=".27"
          stroke="#fffcd5"
          strokeWidth="8"
          strokeDasharray="18 8"
          rx="10"
        />
      )}
      <g stroke="#143a3f" strokeWidth="4">
        {MAP_CITIES.map((city) => {
          const pieces = networks.filter((network) =>
            network.cities.includes(city.id),
          );
          return (
            <g
              key={city.id}
              data-grid-node={city.id}
              transform={`translate(${city.x} ${city.y})`}
              opacity={active(city.region) ? 1 : 0.38}
            >
              {pieces.length ? (
                pieces.map(({ color }, i) => (
                  <path
                    key={i}
                    d="M-12 14V-3L0-15 12-3V14Z"
                    fill={color}
                    stroke="#1b302f"
                    data-grid-piece=""
                    transform={
                      'translate(' + (i - (pieces.length - 1) / 2) * 22 + ' 0)'
                    }
                  />
                ))
              ) : (
                <circle r={route.length ? 7 : 10} fill="#ffefbd" />
              )}
            </g>
          );
        })}
      </g>
      {route.length > 1 && (
        <g strokeLinecap="round" strokeLinejoin="round">
          {route.slice(1).map((city, i) => {
            const a = POSITIONS[route[i]!]!,
              b = POSITIONS[city]!;
            const line = 'M' + a.x + ' ' + a.y + 'L' + b.x + ' ' + b.y;
            return (
              <g
                key={city}
                data-grid-leg={i}
                data-emphasis={segment === i || undefined}
              >
                <path d={line} stroke="#452b17" strokeWidth="32" />
                <path
                  d={line}
                  stroke={segment === i ? '#fff' : '#ffd65d'}
                  strokeWidth={segment === i ? 22 : 15}
                />
                <circle
                  cx={a.x}
                  cy={a.y}
                  r="12"
                  fill="#fff6b3"
                  stroke="#784816"
                  strokeWidth="4"
                />
              </g>
            );
          })}
          {first && (
            <circle
              cx={first.x}
              cy={first.y}
              r="22"
              fill="#fff"
              stroke="#152f39"
              strokeWidth="10"
            />
          )}
          {segment !== undefined && route[segment + 1] && (
            <circle
              cx={POSITIONS[route[segment + 1]!]!.x}
              cy={POSITIONS[route[segment + 1]!]!.y}
              r="34"
              fill="none"
              stroke="#fff"
              strokeWidth="8"
            />
          )}
        </g>
      )}
      {target && (
        <g
          data-grid-destination={target.id}
          transform={`translate(${target.x} ${target.y})`}
        >
          {route.length ? (
            <>
              <circle r="33" fill="#fff4c2" stroke="#613518" strokeWidth="8" />
              <path
                d="M-19 19V-6L0-23 19-6V19H6V2H-6V19Z"
                fill="#b73c25"
                stroke="#64220e"
                strokeWidth="4"
                strokeLinejoin="round"
              />
            </>
          ) : (
            <>
              <circle r="40" fill="none" stroke="#15343e" strokeWidth="14" />
              <circle r="40" fill="none" stroke="#ffde66" strokeWidth="9" />
            </>
          )}
        </g>
      )}
    </svg>
  );
}

export function GridOverview({
  regions,
  networks,
  selected,
  windowRect,
  move,
}: {
  regions: readonly string[];
  networks: readonly Network[];
  selected: string | null;
  windowRect: WindowRect;
  move(point: MapPoint): void;
}) {
  const [cursor, setCursor] = useState<MapPoint>();
  const current = selected ? POSITIONS[selected] : undefined;
  const point = cursor ?? current ?? { x: 600, y: 450 };
  return (
    <div className="pg-grid-overview" data-map-selection-preserve>
      <button
        type="button"
        className="pg-chart-pan"
        aria-label="移动地图取景，可用方向键和回车"
        onKeyDown={(event) => {
          const dx =
            event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
          const dy =
            event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
          if (!dx && !dy) return;
          event.preventDefault();
          setCursor({
            x: Math.max(0, Math.min(1200, point.x + dx * 50)),
            y: Math.max(0, Math.min(900, point.y + dy * 50)),
          });
        }}
        onClick={(event) => {
          if (event.detail === 0) {
            move({ x: point.x, y: point.y });
            return;
          }
          const transform = event.currentTarget
            .querySelector('svg')
            ?.getScreenCTM();
          if (!transform) return;
          const { x, y } = new DOMPoint(
            event.clientX,
            event.clientY,
          ).matrixTransform(transform.inverse());
          if (x >= 0 && y >= 0 && x <= 1200 && y <= 900) move({ x, y });
        }}
      >
        <GridDiagram
          regions={regions}
          networks={networks}
          destination={selected}
          windowRect={windowRect}
        />
        {cursor && (
          <i
            className="pg-chart-cross"
            aria-hidden="true"
            style={{
              left: (100 * cursor.x) / 1200 + '%',
              top: (100 * cursor.y) / 900 + '%',
            }}
          />
        )}
      </button>
      <div className="pg-chart-key">
        <span>虚线框是当前视野，点图移动</span>
        {current && (
          <button
            type="button"
            onClick={() => move({ x: current.x, y: current.y })}
          >
            回到{current.name}
          </button>
        )}
      </div>
    </div>
  );
}
