import { AuctionBadge, Cash } from './Notation';
import { useEffect, useState, type CSSProperties } from 'react';
import { OverlayPanel } from '@tablemax/web-host';
import { paintingImage } from '../../../assets/games/modern-art/catalog';
import type { CardFace, ModernArtView } from './view';
import { auctionNames } from './public/labels';
import { marketValueParts } from './market-value';
import { ArtistMark, AuctionMark } from './painting-display';
import { artistPresentation } from './artist-presentation';

export function ArtCard({
  card,
  artist,
  compact = false,
  ending,
  inspect,
  unavailable,
}: {
  card: CardFace;
  artist?: { name: string; color: string } | undefined;
  compact?: boolean;
  ending?: string | null;
  inspect?: () => void;
  unavailable?: boolean;
}) {
  const image = paintingImage(card.artistId, card.artIndex);
  const presentation = artistPresentation[card.artistId];
  return (
    <span
      className={`ma-card ${compact ? 'ma-card--compact' : ''}`}
      style={{ '--ma-artist': presentation.color } as CSSProperties}
      data-card-id={card.id}
      data-artist-id={card.artistId}
      data-auction-kind={card.auctionKind}
      aria-label={`${artist?.name ?? card.artistId}，${card.title}，${auctionNames[card.auctionKind]}`}
      title={`${artist?.name ?? card.artistId} / ${card.title} / ${auctionNames[card.auctionKind]}`}
    >
      <span className="ma-card__head">
        <span className="ma-card__artist-mark">
          <ArtistMark artistId={card.artistId} />
        </span>
        <span className="ma-card__artist-name">{presentation.shortName}</span>
        <span className="ma-card__auction-mark">
          <AuctionMark kind={card.auctionKind} />
        </span>
      </span>
      <span
        className={`ma-card__art ${image.url ? '' : 'ma-card__art--pending'}`}
        role="img"
        aria-label={card.title}
        style={{
          ...(image.url ? { backgroundImage: `url("${image.url}")` } : {}),
          backgroundPosition: image.position,
        }}
      >
        {unavailable && (
          <span className="ma-card__missing">
            <ArtistMark artistId={card.artistId} />
            <span>暂缺图</span>
          </span>
        )}
      </span>
      <span className="ma-card__foot">
        <strong>{card.title}</strong>
        <span>
          <AuctionBadge kind={card.auctionKind} />
        </span>
        {ending && <b className="ma-card__ending">{ending} 不成交</b>}
      </span>
      {inspect && (
        <button
          type="button"
          className="ma-card__inspect"
          aria-haspopup="dialog"
          aria-label={`放大 ${artist?.name ?? card.artistId} ${card.title} 并查看估值`}
          onClick={inspect}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10" cy="10" r="7" />
            <path d="M15 15l6 6M6 10h8m-4-4v8" />
          </svg>
        </button>
      )}
    </span>
  );
}

// A public lot can be inspected at any time without remounting the private bid.
// Key this component to the live lot, so it closes with a sale or rollback.
export function AuctionPainting({
  card,
  artist,
  round,
}: {
  card: CardFace;
  artist: ModernArtView['artists'][number];
  round: number;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const { historical, increment, eligible } = marketValueParts(artist, round);
  const image = paintingImage(card.artistId, card.artIndex);
  // Only observe the one or two public atlas URLs. Never block the table on a
  // decode, request the private hand, or turn a network error into a remount.
  useEffect(() => {
    if (!image.url) return;
    const probe = new Image();
    probe.onerror = () => setFailed(true);
    probe.src = image.url;
    return () => {
      probe.onerror = null;
    };
  }, [image.url]);
  return (
    <>
      <ArtCard
        card={card}
        artist={artist}
        inspect={() => setOpen(true)}
        unavailable={failed || !image.url}
      />
      {open && (
        <OverlayPanel
          className="ma-print"
          title={
            <>
              {artist.name}{' '}
              <span className="ma-print__title">{card.title}</span>
            </>
          }
          close={() => setOpen(false)}
        >
          <figure>
            <div className="ma-print__image" role="img" aria-label={card.title}>
              <span>画面暂未载入</span>
              {image.url && (
                <span
                  style={{
                    backgroundImage: `url("${image.url}")`,
                    backgroundPosition: image.position,
                  }}
                />
              )}
            </div>
            <figcaption>
              <strong>
                <AuctionBadge kind={card.auctionKind} /> 已上拍{' '}
                {artist.playedCount} / 5
              </strong>
              <b>
                每幅预估 <Cash>{artist.currentValue}</Cash>
              </b>
              <span>
                历史 <Cash>{historical}</Cash>{' '}
                {eligible ? (
                  <>
                    ＋ 本轮 <Cash>{increment}</Cash>
                  </>
                ) : (
                  '本轮暂未入前三'
                )}
              </span>
            </figcaption>
          </figure>
        </OverlayPanel>
      )}
    </>
  );
}
