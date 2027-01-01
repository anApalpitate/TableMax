import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RoomFeedback } from '@tablemax/web-host';
import type { AuctionKind, ModernArtView } from './view';
import {
  ModernArtSavedFeedback,
  modernArtFeedbackKey,
} from './presentation-state';
import { AuctionSpotlight } from './AuctionSpotlight';
import { entranceThemes } from './public/labels';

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
  const theme = entranceThemes[kind];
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
  return { spotlight: <AuctionSpotlight key={key} kind={kind} /> };
}
