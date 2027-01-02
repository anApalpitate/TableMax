import { memo } from 'react';
import type { UnoView } from '../types';
import type { Frame } from './layout';
import { seatInk } from './paint';
import { carScale, raceLap, lapPath } from './circuit';

export const Racers = memo(function Racers({ f, g }: { f: Frame; g: UnoView }) {
  const { cars, lights, radius } = raceLap(f, g.direction);
  const size = carScale(f) * (f.publicTable ? 0.75 : 1);
  const lane = lapPath(f, g, 1) + 'Z';
  const lightSize = radius * (f.publicTable ? 0.008 : 0.0155);
  const place = (
    { x, y, angle }: { x: number; y: number; angle: number },
    scale: number,
  ) =>
    'translate(' +
    x +
    ' ' +
    y +
    ') rotate(' +
    (angle * 180) / Math.PI +
    ') scale(' +
    scale +
    ')';
  return (
    <svg
      aria-hidden="true"
      className="u8-racers"
      data-way={g.direction}
      viewBox={'0 0 ' + f.w + ' ' + f.h}
    >
      <g className="u8-paper-track" fill="none">
        {f.publicTable && (
          <>
            <path d={lane} strokeWidth={radius * 0.4} stroke="#ffeac7" />
            <path
              d={lane}
              strokeWidth={radius * 0.4}
              stroke="#ca392f"
              strokeDasharray={radius * 0.16}
            />
          </>
        )}
        <path d={lane} strokeWidth={radius * 0.31} stroke="#143951" />
      </g>
      {lights.map((p, i) => (
        <g key={i} transform={place(p, lightSize)}>
          <path
            className="u8-beacon"
            d="M-4 -7 4 0 -4 7"
            fill="none"
            stroke="#fff595"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              animationDelay:
                ((g.direction * i) / lights.length - 1) * 1.8 + 's',
            }}
          />
        </g>
      ))}
      {cars.map((p, i) => {
        const active = g.seatOrder[i] === g.turnSeat;
        return (
          <g
            key={i}
            className="u8-paper-car"
            data-active={active}
            transform={place(p, (size * (active ? 1.08 : 0.86)) / 40)}
          >
            {active && (
              <circle r="22" fill="#ffc54c" stroke="#fff6aa" strokeWidth="2" />
            )}
            <path
              d="M-13 -10H13M-13 10H13"
              stroke="#122333"
              strokeWidth="8"
              strokeDasharray="7 12"
            />
            <rect
              x="-20"
              y="-9"
              width="40"
              height="18"
              rx="7"
              fill={seatInk(i)}
              stroke="#ffffdc"
              strokeWidth="1.5"
            />
            <path d="M-13 -5L-13 5H5Q10 0 5 -5Z" fill="#143951" />
            <path d="M3 -5H6Q10 0 6 5H3ZM12 -2H20V2H12Z" fill="#fff6d8" />
          </g>
        );
      })}
    </svg>
  );
});
