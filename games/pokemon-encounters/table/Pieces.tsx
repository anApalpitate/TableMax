import type { CSSProperties } from 'react';
import { cardArt } from '../../../assets/games/pokemon-encounters/catalog';
import { points, type Face, type Field } from './field';

export function Totem() {
  return (
    <svg className="pk-emblem" viewBox="0 0 100 100" aria-hidden="true">
      <circle
        cx="50"
        cy="50"
        r="45"
        fill="#15586a"
        stroke="#123e54"
        strokeWidth="4"
      />
      <circle
        cx="50"
        cy="48"
        r="45"
        fill="#ffc362"
        stroke="#ffecac"
        strokeWidth="2.8"
      />
      <circle
        cx="50"
        cy="49"
        r="39"
        fill="#17647b"
        stroke="#a36b3d"
        strokeWidth="1.8"
      />
      <circle
        cx="50"
        cy="48"
        r="35"
        fill="#228788"
        stroke="#ffdc83"
        strokeWidth="1.8"
      />
      <path
        d="M50 14Q56 39 86 48Q56 54 50 83Q43 54 14 48Q43 39 50 14"
        fill="#ffe0a0"
      />
      <path
        d="M30 28L50 38L70 28L60 48L70 68L50 58L30 68L40 48Z"
        fill="#f6ae4d"
      />
      <circle
        cx="50"
        cy="48"
        r="17"
        fill="#934d29"
        stroke="#fff2b3"
        strokeWidth="3"
      />
      <circle
        cx="50"
        cy="47"
        r="12"
        fill="#ef6349"
        stroke="#b63d34"
        strokeWidth="2"
      />
      <ellipse
        cx="46"
        cy="42"
        rx="5"
        ry="3"
        transform="rotate(-32 46 42)"
        fill="#ffe2ab"
      />
    </svg>
  );
}
export function Portrait({ id }: { id: string }) {
  return (
    <img
      alt=""
      className="pk-animal"
      data-portrait={id}
      src={cardArt(id).image}
      draggable={false}
    />
  );
}
export function Tile({
  face,
  large = false,
  copy,
}: {
  face: Face | null;
  large?: boolean;
  copy?: number | undefined;
}) {
  const art = face ? cardArt(face.categoryId) : null;
  return (
    <span
      className={'pk-tile ' + (face ? 'pk-front' : 'pk-back')}
      style={{ '--pk-frame': art?.frame } as CSSProperties}
    >
      {face ? (
        <>
          <Portrait id={face.categoryId} />
          <b className="pk-points">{points(copy ?? face.value)}</b>
          {large && <span className="pk-cardname">{face.name}</span>}
        </>
      ) : (
        <Totem />
      )}
    </span>
  );
}
export function Badge({
  t,
  id,
  picture,
}: {
  t: Field;
  id: string;
  picture?: string | undefined;
}) {
  return (
    <span className="pk-badge" data-seat={t.number(id)}>
      {picture && <img alt="" src={picture} draggable={false} />}
      <b>{t.number(id)}</b>
    </span>
  );
}
export function Stars({ count }: { count: number }) {
  return (
    <span className="pk-stars" aria-label={count + ' 星'}>
      {[1, 2, 3].map((n) => (
        <i key={n} data-gold={count >= n}>
          {count >= n ? '★' : '☆'}
        </i>
      ))}
    </span>
  );
}
export function Laurel() {
  return (
    <svg viewBox="0 0 200 190" className="pk-laurel" aria-hidden="true">
      <path
        d="M62 56C-4 22 31 124 79 105M138 56C204 22 169 124 121 105"
        stroke="#885222"
        fill="none"
        strokeWidth="15"
      />
      <path
        d="M62 51C-4 17 31 119 79 100M138 51C204 17 169 119 121 100"
        stroke="#ffca4d"
        fill="none"
        strokeWidth="10"
      />
      <path
        d="M47 36H153C143 102 142 103 110 119V134L141 150V162H59V150L90 134V119C58 103 57 102 47 36Z"
        fill="#ef932a"
        stroke="#874329"
        strokeWidth="5"
      />
      <path
        d="M50 39H135C133 88 117 107 99 117C68 108 58 97 50 39"
        fill="#ffd354"
      />
      <path d="M55 41Q57 84 78 95L72 41" fill="#fff5ac" />
      <path
        d="M100 50L108 67L126 70L113 83L116 101L100 92L84 101L87 83L74 70L92 67Z"
        fill="#ff6640"
        stroke="#fffbd7"
        strokeWidth="3"
      />
      <rect
        x="43"
        y="28"
        width="114"
        height="14"
        rx="7"
        fill="#ffe59a"
        stroke="#bf7022"
        strokeWidth="3"
      />
      <rect
        x="54"
        y="151"
        width="92"
        height="19"
        rx="5"
        fill="#9c552b"
        stroke="#683620"
        strokeWidth="4"
      />
      <rect x="68" y="154" width="64" height="11" rx="3" fill="#ffe06a" />
    </svg>
  );
}
