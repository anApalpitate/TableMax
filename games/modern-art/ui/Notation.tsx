import type { ReactNode } from 'react';
import type { AuctionKind } from './view';
import { AuctionMark } from './painting-display';
import { auctionNames } from './public/labels';
import './notation.css';

export function Banknotes() {
  return (
    <svg
      className="ma-notes"
      viewBox="0 0 32 24"
      width="28"
      height="21"
      role="img"
      aria-label="金额"
      focusable="false"
    >
      <g stroke="#50331b" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M2 6h28v14L4 23l-2-4Z" fill="#d69b47" />
        <path d="M2 3 28 1l2 15-26 3Z" fill="#b1e5b1" />
        <path
          d="M6 7q3 0 3-2l13-1q0 2 3 2l1 6q-3 0-3 2l-13 1q0-2-3-2Z"
          stroke="#18604c"
          fill="#36785b"
        />
        <path d="M12 2.3 18 2l2 19-6 .7Z" fill="#ffc44b" />
        <path d="m14 5 2 12" stroke="#fff3a7" />
      </g>
    </svg>
  );
}
export function Cash({ children }: { children: ReactNode }) {
  return (
    <span className="ma-cash" data-value="coin" data-rule-object="money">
      <Banknotes />
      {children}
    </span>
  );
}
export function AuctionBadge({
  kind,
  stage = false,
}: {
  kind: AuctionKind;
  stage?: boolean;
}) {
  return (
    <span
      className={stage ? 'ma-kind ma-auction-kind' : 'ma-kind'}
      data-method={kind}
      data-rule-object={'auction:' + kind}
    >
      <AuctionMark kind={kind} />
      {auctionNames[kind]}
    </span>
  );
}
