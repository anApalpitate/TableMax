import type { CSSProperties, ReactNode } from 'react';
import './table-marks.css';

/** The number always belongs to the seat, never to its rank in a sorted list. */
export function PlayerMark({
  image,
  name,
  number,
  tint,
  className = '',
}: {
  image?: string | undefined;
  name: string;
  number: number;
  tint?: string;
  className?: string;
}) {
  return (
    <i
      className={'tm-player-mark ' + className}
      data-table-hint={name}
      role="img"
      aria-label={name + '，座位 ' + number}
      style={{ '--seat-ink': tint } as CSSProperties}
    >
      {image && <img src={image} alt="" draggable={false} />}
      <sup>{number}</sup>
    </i>
  );
}

const symbols = {
  coin: (
    <>
      <circle cx="12" cy="12" r="10.8" fill="#ffd665" stroke="#914710" />
      <circle cx="12" cy="12" r="8.1" stroke="#fff0b1" fill="#e39727" />
      <path fill="#723616" d="M12 5.8l4.7 6.2-4.7 6.2L7.3 12z" />
    </>
  ),
  energy: (
    <>
      <circle cx="12" cy="12" r="10.6" stroke="#9f5918" fill="#ffcb58" />
      <path fill="#653908" d="M13 2L5 14h6l-1 8 9-13h-6z" />
    </>
  ),
  cards: (
    <>
      <path d="M2 6l11-3 4 16-11 3z" fill="#efd398" stroke="#815636" />
      <path d="M10 2l12 2-3 17-12-2z" fill="#fff6de" stroke="#815636" />
      <path d="M15 6l3 6-4 5-3-6z" fill="#bd4033" />
    </>
  ),
  trophy: (
    <path
      fill="#faca60"
      stroke="#81401b"
      strokeWidth="1.2"
      d="M5 5H1q0 8 7 9l3 2v3l-5 1v2h12v-2l-5-1v-3l3-2q7-1 7-9h-4V2H5zM5 7l1 4q-2-1-3-4zm14 0h2q-1 3-3 4z"
      fillRule="evenodd"
    />
  ),
  people: (
    <path
      fill="currentColor"
      d="M8 3a4 4 0 110 8 4 4 0 010-8M1 21v-2a7 7 0 0114 0v2zm14-11a4 4 0 100-6q2 3 0 6m2 11v-2q0-4-3-7 9-1 9 8v1z"
    />
  ),
  stock: (
    <>
      <path fill="#ffedba" stroke="#8d5428" d="M2 4h20v16H2z" />
      <path
        fill="none"
        stroke="#246553"
        strokeWidth="2"
        d="M5 16l5-6 3 3 6-6M14 7h5v5"
      />
    </>
  ),
  stone: (
    <path
      fill="#ecbd75"
      stroke="#7c4318"
      strokeWidth="1.5"
      d="M4 21V8a8 7 0 0116 0v13zM8 10h8M8 14h8M8 18h5"
    />
  ),
};
const units = {
  coin: '金额',
  energy: '电币',
  cards: '张',
  trophy: '得分',
  people: '人数',
  stock: '股份',
  stone: '石板',
};
export function TableValue({
  kind,
  children,
  label = units[kind],
}: {
  kind: keyof typeof symbols;
  children: ReactNode;
  label?: string;
}) {
  return (
    <i className="tm-table-value" data-value={kind}>
      <svg viewBox="0 0 24 24" role="img" aria-label={label}>
        {symbols[kind]}
      </svg>
      {children}
    </i>
  );
}
