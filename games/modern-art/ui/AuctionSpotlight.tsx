import type { CSSProperties } from 'react';
import type { AuctionKind } from './view';
import './auction-entrance.css';
import { AuctionMark } from './painting-display';
import { auctionNames } from './public/labels';

export const entranceThemes: Record<
  AuctionKind,
  { color: string; line: string }
> = {
  open: { color: '#dc782c', line: '自由加价，一锤定音' },
  once: { color: '#3094c4', line: '顺时针出价，每人一次机会' },
  sealed: { color: '#9361c5', line: '秘密落笔，同时揭标' },
  fixed: { color: '#cf9e32', line: '卖家定价，先买先得' },
  double: { color: '#33826d', line: '同一画家，两幅联拍' },
};

export function AuctionSpotlight({ kind }: { kind: AuctionKind }) {
  const theme = entranceThemes[kind];
  const style = { '--ma-entrance-color': theme.color } as CSSProperties;
  return (
    <div
      className={`ma-entrance ma-entrance--${kind}`}
      data-auction-entrance={kind}
      aria-hidden="true"
      style={style}
    >
      <div className="ma-entrance__rays" />
      <div className="ma-entrance__seal">
        <AuctionMark kind={kind} />
      </div>
      <div className="ma-entrance__banner">
        <span>拍卖开场</span>
        <strong>{auctionNames[kind]}</strong>
        <p>{theme.line}</p>
      </div>
      <div className="ma-entrance__sweep" />
    </div>
  );
}
