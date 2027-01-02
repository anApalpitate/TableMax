import { AuctionBadge } from './Notation';
import type { CSSProperties } from 'react';
import type { AuctionKind } from './view';
import './auction-entrance.css';
import { AuctionMark } from './painting-display';
import { entranceThemes } from './public/labels';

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
        <strong>
          <AuctionBadge kind={kind} />
        </strong>
        <p>{theme.line}</p>
      </div>
      <div className="ma-entrance__sweep" />
    </div>
  );
}
