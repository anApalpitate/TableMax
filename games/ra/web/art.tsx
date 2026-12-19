import { memo, useState } from 'react';
import { tileNames, type Tile } from '../rules/data';
import { sunDiskFace } from './sun-disk';

const artwork = import.meta.glob<string>(
  [
    '../../../assets/games/ra/tiles/*.webp',
    '../../../assets/games/ra/table/*.webp',
    '../../../assets/games/ra/sun-back.svg',
  ],
  { eager: true, query: '?url', import: 'default' },
);
const raArt = (file: string) => artwork[`../../../assets/games/ra/${file}`];

export function TileFace({
  tile,
  decorative = false,
}: {
  tile: Tile;
  decorative?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const url = raArt(`tiles/${tile.face}.webp`);
  // A single optional bitmap must not suspend the board or make an exchange
  // ambiguous. Only fall back to the already projected face, never another tile.
  if (!url || failed === url)
    return (
      <span
        className={`ra-tile ra-${tile.kind} ra-tile-missing`}
        aria-hidden={decorative}
      >
        {tileNames[tile.face]}
      </span>
    );
  return (
    <img
      className={`ra-tile ra-${tile.kind}`}
      src={url}
      onError={() => setFailed(url)}
      alt={decorative ? '' : tileNames[tile.face]}
      draggable={false}
    />
  );
}

type TablePiece =
  | 'auction-board'
  | 'sun-boat'
  | 'ra-statue'
  | 'epoch-first'
  | 'epoch-second'
  | 'tile-bag'
  | 'rulebook-illustration';

export function TableArt({
  piece,
  className,
}: {
  piece: TablePiece;
  className: string;
}) {
  return (
    <img
      className={className}
      src={raArt(`table/${piece}.webp`)}
      alt=""
      draggable={false}
    />
  );
}

// A single bid updates only a few disks. Keep unchanged faces out of the
// reconciliation work on every waiting, receipt and settlement frame.
export const SunDisk = memo(function SunDisk({ value }: { value?: number }) {
  return (
    <span className="ra-sun" data-value={value}>
      <img
        src={value === undefined ? raArt('sun-back.svg') : sunDiskFace(value)}
        alt={value === undefined ? '已用太阳盘' : String(value)}
        draggable={false}
      />
    </span>
  );
});
