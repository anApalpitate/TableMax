import { useId, type ButtonHTMLAttributes } from 'react';
import { COLOR_NAMES } from '../ui/labels';
import type { Binding } from '../ui/draft';
import type { Color, Tile } from '../types';

export function Jester({ small = false }: { small?: boolean }) {
  const key = 'mask' + useId().replace(/[^a-z0-9]/gi, '');
  return (
    <svg className="rm-jester" viewBox="0 0 144 144" aria-hidden="true">
      <defs>
        <linearGradient id={key + 'g'} x2="0.3" y2="1">
          <stop stopColor="#fff6a2" />
          <stop offset=".45" stopColor="#ffca50" />
          <stop offset="1" stopColor="#cc731c" />
        </linearGradient>
        <radialGradient id={key + 'f'} cx=".35" cy=".3" r=".7">
          <stop stopColor="#ffffec" />
          <stop offset=".8" stopColor="#ffe9bf" />
          <stop offset="1" stopColor="#edaa65" />
        </radialGradient>
        <linearGradient id={key + 'r'} x2="0" y2="1">
          <stop stopColor="#ff7350" />
          <stop offset=".65" stopColor="#e22744" />
          <stop offset="1" stopColor="#912036" />
        </linearGradient>
        <linearGradient id={key + 't'} x2=".15" y2="1">
          <stop stopColor="#8ef8d9" />
          <stop offset=".5" stopColor="#13aeae" />
          <stop offset="1" stopColor="#146381" />
        </linearGradient>
      </defs>
      <g stroke="#522131" strokeWidth={small ? 5 : 3} strokeLinejoin="round">
        <path
          fill={`url(#${key}r)`}
          d="M29 77Q14 31 5 54Q8 7 58 38Q65 21 50 15Q89-1 91 39Q141 6 138 65Q121 37 113 81Z"
        />
        <path
          fill={`url(#${key}t)`}
          d="M44 73Q49 44 64 34Q66 17 49 15Q110-4 96 71ZM30 97L7 101L26 118L18 133L54 129L72 141L88 129L126 133L118 114L137 99L109 97Z"
        />
        <path
          fill={`url(#${key}g)`}
          d="M32 110L52 131L72 117L90 131L114 111Z"
        />
        <path
          fill={`url(#${key}f)`}
          d="M29 74C22 125 83 139 107 106Q119 92 114 67Q71 49 29 74Z"
        />
        <path
          fill={`url(#${key}g)`}
          d="M25 64Q69 42 117 64L114 79Q73 57 28 79Z"
        />
        {[
          [8, 55],
          [47, 14],
          [136, 63],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="7" fill={`url(#${key}g)`} />
        ))}
        <path fill="#bd223c" d="M72 49L82 60L72 72L62 60Z" />
      </g>
      <g fill="#e94648">
        <ellipse cx="46" cy="95" rx="8" ry="5" />
        <ellipse cx="98" cy="95" rx="8" ry="5" />
      </g>
      <g
        fill="none"
        stroke="#451e33"
        strokeWidth={small ? 6 : 4}
        strokeLinecap="round"
      >
        <path d="M46 86Q52 76 58 86M85 86Q91 76 97 86" />
        <path
          d="M53 98Q72 119 92 98Q72 130 53 98Z"
          fill="#c03242"
          strokeWidth={small ? 5 : 3}
        />
      </g>
      {!small && (
        <g fill="#fff7be">
          <path d="M20 36Q32 22 50 40Q33 33 20 36M97 41Q112 25 127 37Q116 34 97 41M72 17Q91 20 87 42Q85 26 72 17" />
          <circle cx="7" cy="52" r="2" />
          <circle cx="45" cy="11" r="2" />
          <circle cx="134" cy="60" r="2" />
        </g>
      )}
    </svg>
  );
}

export function Pip({ color }: { color: Color }) {
  return (
    <svg
      aria-hidden="true"
      className="rm-pip"
      viewBox="0 0 16 16"
      fill="currentColor"
    >
      {color === 'red' ? (
        <circle cx="8" cy="8" r="6.2" />
      ) : color === 'black' ? (
        <rect x="2" y="2" width="12" height="12" rx="1" />
      ) : color === 'blue' ? (
        <path d="M8 0L15 8L8 16L1 8Z" />
      ) : (
        <path d="M8 0L16 15H0Z" />
      )}
    </svg>
  );
}

export function tileName(tile: Tile, binding?: Binding) {
  const face = tile.joker ? binding : tile;
  return (
    (tile.joker ? '百搭' : '') +
    (face?.color
      ? (tile.joker ? '代表' : '') +
        COLOR_NAMES[face.color] +
        '色 ' +
        face.value
      : '')
  );
}

export type PieceProps = {
  tile: Tile;
  face: Binding | undefined;
  picked?: number;
  mark?: 'placed' | 'draft' | 'swap' | 'drawn' | 'moved' | undefined;
  group?: number | undefined;
  controls?: ButtonHTMLAttributes<HTMLButtonElement> | undefined;
};

export function Piece({
  tile,
  face,
  picked = 0,
  mark,
  group,
  controls,
}: PieceProps) {
  const { value, color } = tile.joker ? (face ?? tile) : tile;
  const body = (
    <span className="rm-cradle" aria-hidden="true">
      <span className="rm-block">
        <span className="rm-end" />
        <span className="rm-face">
          {mark === 'moved' && (
            <svg
              viewBox="0 0 28 17"
              className="rm-link"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.7"
            >
              <rect x="2" y="3" width="14" height="11" rx="5.5" />
              <rect x="12" y="3" width="14" height="11" rx="5.5" />
            </svg>
          )}
          {tile.joker && <Jester small />}
          {value && (
            <span className="rm-numeral" data-wide={value >= 10}>
              {value}
            </span>
          )}
          {color && <Pip color={color} />}
        </span>
      </span>
    </span>
  );
  const attrs = {
    className: 'rm-tile',
    'data-rm-tile': tile.id,
    'data-color': color ?? 'joker',
    'data-joker': tile.joker,
    'data-picked': !!picked,
    'data-mark': mark,
    'data-origin': group !== undefined ? group + 1 : undefined,
    'aria-label':
      tileName(tile, face) +
      (picked ? '，第 ' + picked + ' 张选中牌' : '') +
      (mark === 'swap'
        ? '，可换下'
        : mark === 'placed'
          ? '，刚打出'
          : mark === 'moved'
            ? '，重组，原第 ' + (group! + 1) + ' 组'
            : mark === 'draft'
              ? '，试拼手牌'
              : mark === 'drawn'
                ? '，刚摸到'
                : ''),
  };
  return controls ? (
    <button type="button" {...attrs} {...controls} aria-pressed={!!picked}>
      {body}
    </button>
  ) : (
    <span role="img" {...attrs}>
      {body}
    </span>
  );
}

export function Deck() {
  return (
    <span className="rm-deck" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
