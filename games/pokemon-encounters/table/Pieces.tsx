import './specimen.css';
import type { CSSProperties } from 'react';
import { cardArt } from '../../../assets/games/pokemon-encounters/catalog';
import { points, type Face, type Field } from './field';

export function Totem() {
  // The same decorated back is rendered for every concealed card.
  return <span className="pk-emblem" aria-hidden="true" />;
}
// The existing group illustration has a flat turquoise backdrop. Only its
// backdrop has significantly more green than red. Keep the white ink rim.
export function TrioMatte({ id = 'pk-trio-matte' }: { id?: string }) {
  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{ position: 'absolute', pointerEvents: 'none' }}
    >
      <defs>
        <filter id={id} colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  12 -12 0 1 2"
          />
        </filter>
      </defs>
    </svg>
  );
}
export function Portrait({ id }: { id: string }) {
  if (id === 'special-team-rocket')
    return (
      <span
        className="pk-animal pk-trio"
        role="img"
        aria-label="火箭队：武藏、小次郎、喵喵"
      >
        <span className="pk-trio-frame">
          <img
            alt=""
            data-portrait={id}
            src={cardArt(id).image}
            draggable={false}
          />
        </span>
      </span>
    );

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
export function Specimen({ card }: { card: Face }) {
  return (
    <span
      className="pk-specimen"
      style={{ '--pk-frame': cardArt(card.categoryId).frame } as CSSProperties}
    >
      <Portrait id={card.categoryId} />
      <span
        className="pk-value"
        aria-label={
          card.value === null ? '可变分值' : points(card.value) + ' 分'
        }
      >
        {points(card.value)}
      </span>
    </span>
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
          <b
            className="pk-points"
            data-negative={(copy ?? face.value ?? 0) < 0}
          >
            {points(copy ?? face.value)}
          </b>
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
