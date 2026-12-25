import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RoomFeedback } from '@tablemax/web-host';
import type { AuctionKind, ModernArtView } from './view';
import {
  ModernArtSavedFeedback,
  modernArtFeedbackKey,
} from './presentation-state';
import { AuctionMark } from './painting-display';
import { auctionNames } from './public/labels';

const themes: Record<AuctionKind, { color: string; line: string }> = {
  open: { color: '#dc782c', line: '自由加价，一锤定音' },
  once: { color: '#3094c4', line: '顺时针出价，每人一次机会' },
  sealed: { color: '#9361c5', line: '秘密落笔，同时揭标' },
  fixed: { color: '#cf9e32', line: '卖家定价，先买先得' },
  double: { color: '#33826d', line: '同一画家，两幅联拍' },
};

/** A fresh public save may illuminate one slot. Keep the consumer mounted
 * across changes of lot so reconnecting never replays an old entrance. */
export function useAuctionEntrance(
  feedback: RoomFeedback | null,
  game: ModernArtView | null,
  disabled: boolean | undefined,
  player: boolean,
) {
  const seen = useRef(new ModernArtSavedFeedback(feedback));
  const [entrance, setEntrance] = useState<{
    key: string;
    kind: AuctionKind;
    reduced: boolean;
  } | null>(null);
  const key = modernArtFeedbackKey(feedback);
  const latest = game?.latest;
  const kind =
    latest?.verb === 'offer'
      ? latest.cards[0]?.auctionKind
      : latest?.verb === 'double-add'
        ? game?.auction?.kind
        : null;
  const live = game?.phase === 'auction' || game?.phase === 'double';
  useEffect(() => {
    if (
      !feedback ||
      !seen.current.accept(feedback) ||
      disabled ||
      !live ||
      !kind ||
      document.hidden
    )
      return;
    const frame = window.requestAnimationFrame(() => {
      if (document.hidden) return;
      const reduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      setEntrance({ key, kind, reduced });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [feedback, key, kind, live, disabled]);
  useEffect(() => {
    if (!entrance) return;
    const stop = () => setEntrance(null);
    const hide = () => {
      if (document.hidden) stop();
    };
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer = window.setTimeout(stop, entrance.reduced ? 450 : 1600);
    document.addEventListener('visibilitychange', hide);
    motion.addEventListener('change', stop);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
      motion.removeEventListener('change', stop);
    };
  }, [entrance]);
  if (
    !entrance ||
    disabled ||
    !live ||
    entrance.key !== key ||
    entrance.kind !== kind
  )
    return null;
  const theme = themes[kind];
  const style = { '--ma-entrance-color': theme.color } as CSSProperties;
  if (player || entrance.reduced)
    return {
      title: (
        <span
          key={key}
          className="ma-opening-rim"
          data-auction-entrance={kind}
          aria-hidden="true"
          style={style}
        >
          <span className="ma-entrance__rays" />
          <span className="ma-entrance__seal" />
        </span>
      ),
    };
  return {
    spotlight: (
      <div
        key={key}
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
    ),
  };
}
