import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { BoatView, CargoId, ManilaView } from '../rules/view';
import { cargoNames, cargoColors } from './labels';
import { cargoStyle, CargoArt, manilaAsset } from './pieces';
import { berthLabel } from './presentation';
import {
  harborCamera,
  harborPoint,
  harborWorld,
  overlook,
  railPoint,
  type Camera,
} from './lookout';
import './lookout.css';

type Point = { x: number; y: number };
function gesture(points: Map<number, Point>) {
  const [a, b] = points.values();
  if (!a) return;
  return b
    ? {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        spread: Math.hypot(a.x - b.x, a.y - b.y),
      }
    : { ...a, spread: 0 };
}
function locationName(boat: BoatView) {
  const berth = berthLabel(boat);
  return berth
    ? berth
    : boat.position === 13
      ? '海上 13 格'
      : boat.position + ' 格';
}

// Each hull, terminal and wake uses the saved harbor axis. Text, touch targets
// and the cargo index stay in screen space. This surface cannot submit a move.
export function HarborLookout({
  game,
  initial,
}: {
  game: Pick<ManilaView, 'boats' | 'cargos' | 'movement'>;
  initial: CargoId | null;
}) {
  const root = useRef<HTMLDivElement>(null);
  const points = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [focus, setFocus] = useState<CargoId | null>(initial);
  const [manual, setManual] = useState<Camera | null>(null);
  const vertical = size.width < size.height;
  const world = harborWorld(vertical);
  const selected = game.boats.findIndex((b) => b.cargo === focus);
  const hulls = game.boats.map((boat, i) => ({
    boat,
    at: harborPoint(vertical, i, boat),
  }));
  const wanted =
    selected >= 0
      ? { center: hulls[selected]!.at, zoom: 2.15 }
      : overlook(vertical);
  const lens = harborCamera(vertical, size, manual ?? wanted);
  const center = { x: size.width / 2, y: size.height / 2 };
  function choose(cargo: CargoId | null) {
    setManual(null);
    setFocus(cargo);
  }
  useLayoutEffect(() => {
    const surface = root.current!;
    const measured = () => {
      const width = surface.clientWidth,
        height = surface.clientHeight;
      for (const id of points.current.keys())
        if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
      points.current.clear();
      setSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
      setManual(null);
    };
    measured();
    const resize = new ResizeObserver(measured);
    resize.observe(surface);
    const stop = () => {
      for (const id of points.current.keys())
        if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
      points.current.clear();
    };
    window.addEventListener('blur', stop);
    return () => {
      resize.disconnect();
      window.removeEventListener('blur', stop);
    };
  }, []);
  useLayoutEffect(() => {
    const surface = root.current!;
    const wheel = (e: WheelEvent) => {
      if (!lens || !e.deltaY || e.ctrlKey || e.metaKey) return;
      const b = surface.getBoundingClientRect();
      const p = {
        x: ((e.clientX - b.x) * size.width) / b.width,
        y: ((e.clientY - b.y) * size.height) / b.height,
      };
      e.preventDefault();
      setManual(lens.move(p, p, lens.zoom * (e.deltaY > 0 ? 0.8 : 1.25)));
    };
    surface.addEventListener('wheel', wheel, { passive: false });
    return () => surface.removeEventListener('wheel', wheel);
  }, [lens, size]);
  function read(e: PointerEvent<HTMLDivElement>) {
    const b = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - b.left) * size.width) / b.width,
      y: ((e.clientY - b.top) * size.height) / b.height,
    };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const current = points.current;
    if (!lens || !current.has(e.pointerId)) return;
    const before = gesture(current)!;
    const next = read(e);
    if (
      !dragged.current &&
      Math.hypot(next.x - before.x, next.y - before.y) < 4
    )
      return;
    dragged.current = true;
    if (!e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.setPointerCapture(e.pointerId);
    current.set(e.pointerId, next);
    const after = gesture(current)!;
    const factor =
      before.spread > 2 && after.spread > 2 ? after.spread / before.spread : 1;
    setManual((prior) => {
      const active = harborCamera(vertical, size, prior ?? wanted);
      return active ? active.move(before, after, active.zoom * factor) : prior;
    });
  }
  function zoom(factor: number) {
    if (lens) setManual(lens.move(center, center, lens.zoom * factor));
  }
  return (
    <div className="mn-survey">
      <div className="mn-survey-tools">
        <button
          type="button"
          aria-label="缩小港湾"
          disabled={!lens || lens.zoom <= 1}
          onClick={() => zoom(0.8)}
        >
          −
        </button>
        <output aria-label="观察倍率">
          {Math.round((lens?.zoom ?? 1) * 100)}%
        </output>
        <button
          type="button"
          aria-label="放大港湾"
          disabled={!lens || lens.zoom >= 3.5}
          onClick={() => zoom(1.25)}
        >
          ＋
        </button>
        <button
          type="button"
          className="mn-survey-home"
          onClick={() => choose(null)}
        >
          全港
        </button>
      </div>
      <div
        className="mn-survey-window"
        tabIndex={0}
        role="group"
        aria-label="观察航道，方向键移动，加减键缩放，Home 回到全港"
        ref={root}
        data-axis={vertical ? 'vertical' : 'horizontal'}
        onPointerDown={(e) => {
          if (e.button !== 0 || points.current.size >= 2) return;
          // Pinching may start on a hull. Keep a simple click with the
          // button, but transfer both pointers to the sea during navigation.
          if (!points.current.size) dragged.current = false;
          points.current.set(e.pointerId, read(e));
          if (points.current.size === 2) {
            dragged.current = true;
            for (const id of points.current.keys())
              e.currentTarget.setPointerCapture(id);
          } else
            (
              (e.target as Element).closest('button') ?? e.currentTarget
            ).setPointerCapture(e.pointerId);
        }}
        onClickCapture={(e) => {
          if (dragged.current && e.detail) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onPointerMove={move}
        onPointerCancel={(e) => points.current.delete(e.pointerId)}
        onLostPointerCapture={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId))
            points.current.delete(e.pointerId);
        }}
        onPointerUp={(e) => points.current.delete(e.pointerId)}
        onKeyDown={(e) => {
          if (!lens || e.ctrlKey || e.altKey || e.metaKey) return;
          const shift = (
            {
              ArrowDown: [0, -48],
              ArrowUp: [0, 48],
              ArrowRight: [-48, 0],
              ArrowLeft: [48, 0],
            } as Record<string, number[]>
          )[e.key];
          if (shift)
            setManual(
              lens.move(center, {
                x: center.x + shift[0]!,
                y: center.y + shift[1]!,
              }),
            );
          else if (e.key === '+' || e.key === '=') zoom(1.25);
          else if (e.key === '-') zoom(0.8);
          else if (e.key === 'Home') choose(null);
          else return;
          e.preventDefault();
        }}
      >
        {lens && (
          <>
            <svg
              width="100%"
              height="100%"
              className="mn-survey-chart"
              aria-hidden="true"
              focusable="false"
            >
              <g
                transform={`translate(${lens.x} ${lens.y}) scale(${lens.scale})`}
                data-view-transform=""
              >
                <image
                  width={world.width}
                  height={world.height}
                  preserveAspectRatio="xMidYMid slice"
                  href={manilaAsset(
                    vertical ? 'harbor-portrait-v2.webp' : 'harbor-v1.webp',
                  )}
                />
                {hulls.map(({ boat, at }, i) => {
                  const start = railPoint(vertical, i, 0),
                    end = railPoint(vertical, i, 13);
                  const loaded =
                    !boat.plundered && boat.destination !== 'shipyard';
                  const docked = !!berthLabel(boat);
                  return (
                    <g key={boat.cargo}>
                      <path
                        d={`M${start.x} ${start.y} L${end.x} ${end.y}`}
                        stroke="#16433e"
                        strokeWidth="6"
                        opacity=".34"
                      />
                      <path
                        d={`M${start.x} ${start.y} L${end.x} ${end.y}`}
                        stroke="#d7ffef"
                        strokeWidth="2.5"
                        strokeDasharray="4 9"
                      />
                      <path
                        d={`M${start.x} ${start.y} L${at.x} ${at.y}`}
                        stroke="#ffdd99"
                        opacity=".9"
                        strokeWidth="3.5"
                        strokeDasharray="11 5"
                      />
                      {Array.from({ length: 14 }, (_, n) => {
                        const p = railPoint(vertical, i, n);
                        return (
                          <circle
                            key={n}
                            cx={p.x}
                            cy={p.y}
                            r={n === 13 ? 9 : 5}
                            fill={n === 13 ? '#9b4227' : '#ffde8a'}
                            stroke="#174644"
                            strokeWidth="2"
                          />
                        );
                      })}
                      <g
                        transform={`translate(${at.x} ${at.y}) rotate(${vertical ? -90 : 0})`}
                      >
                        {docked && (
                          <>
                            <path
                              d="M-104 -54H124V54H-104"
                              fill="none"
                              stroke="#59321b"
                              strokeWidth="15"
                            />
                            <path
                              d="M-104 -54H124V54H-104"
                              fill="none"
                              stroke="#cf9852"
                              strokeDasharray="9 2"
                              strokeWidth="10"
                            />
                            {boat.destination === 'shipyard' &&
                              [-78, 66].map((x) => (
                                <rect
                                  key={x}
                                  x={x}
                                  y="-51"
                                  width="12"
                                  height="102"
                                  fill="#aa743d"
                                  stroke="#663611"
                                  strokeWidth="3"
                                />
                              ))}
                          </>
                        )}
                        <ellipse
                          cx="4"
                          cy="8"
                          rx="103"
                          ry="30"
                          fill="#002832"
                          opacity=".58"
                        />
                        {!docked && (
                          <path
                            d="M-106 -31 Q-128 -8 -112 22M-119 -28Q-144 -9 -121 23 M-81 36Q24 55 98 14"
                            fill="none"
                            stroke="#defff0"
                            strokeOpacity=".75"
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                        )}
                        <image
                          x="-108"
                          y="-30"
                          width="216"
                          height="60"
                          href={manilaAsset('boat-v1.webp')}
                        />
                        {loaded && (
                          <g transform={vertical ? 'rotate(90)' : 'rotate(-7)'}>
                            <image
                              x="-35"
                              y="-39"
                              width="65"
                              height="65"
                              href={manilaAsset(
                                ('cargo-' +
                                  boat.cargo +
                                  '-v2.webp') as `cargo-${CargoId}-v2.webp`,
                              )}
                            />
                          </g>
                        )}
                      </g>
                    </g>
                  );
                })}
              </g>
            </svg>
            {hulls.map(({ boat, at }) => {
              const p = lens.project(at);
              if (p.x < 0 || p.x > size.width || p.y < 0 || p.y > size.height)
                return null;
              const label = locationName(boat);
              return (
                <button
                  type="button"
                  key={boat.cargo}
                  className="mn-observe-boat"
                  aria-pressed={focus === boat.cargo}
                  onClick={() => choose(boat.cargo)}
                  data-observe-cargo={boat.cargo}
                  style={
                    {
                      ...cargoStyle(cargoColors[boat.cargo]),
                      left: p.x,
                      top: p.y,
                      '--wake-width':
                        Math.max(44, (vertical ? 64 : 216) * lens.scale) + 'px',
                      '--wake-height':
                        Math.max(44, (vertical ? 216 : 64) * lens.scale) + 'px',
                      '--tag-offset':
                        Math.min(
                          size.height - p.y - 30,
                          (vertical ? 110 : 34) * lens.scale + 5,
                        ) + 'px',
                    } as React.CSSProperties
                  }
                  aria-label={'聚焦' + cargoNames[boat.cargo] + '，' + label}
                >
                  <span>{label}</span>
                </button>
              );
            })}
          </>
        )}
      </div>
      <div className="mn-survey-index">
        {hulls.map(({ boat }) => (
          <button
            type="button"
            key={boat.cargo}
            style={cargoStyle(cargoColors[boat.cargo])}
            aria-pressed={focus === boat.cargo}
            onClick={() => choose(boat.cargo)}
            aria-label={'查看' + cargoNames[boat.cargo] + '航道'}
          >
            <CargoArt cargo={boat.cargo} />
            <strong>{cargoNames[boat.cargo]}</strong>
            <span>{locationName(boat)}</span>
          </button>
        ))}
        {selected >= 0 && (
          <p aria-live="polite">
            {cargoNames[game.boats[selected]!.cargo]} · 船员{' '}
            {game.boats[selected]!.crew.length} 人
            {game.boats[selected]!.plundered
              ? '，已遭掠夺'
              : game.boats[selected]!.destination === 'shipyard'
                ? '，进入修船厂'
                : '，整船分红池 ' +
                  game.cargos.find(
                    (item) => item.id === game.boats[selected]!.cargo,
                  )?.payout +
                  ' ₱'}
          </p>
        )}
      </div>
    </div>
  );
}
