import { Banknotes, Cash } from './Notation';
import type { CSSProperties } from 'react';
import type { ModernArtView } from './view';
import { artistPresentation } from './artist-presentation';
import { ArtistMark, AuctionMark } from './painting-display';

export function AuctionTheme({
  view,
  names,
  portraits,
  activityMessage,
}: {
  view: ModernArtView;
  names: Record<string, string>;
  portraits?: Record<string, string> | undefined;
  activityMessage?: string | undefined;
}) {
  const auction = view.auction;
  if (!auction) return null;
  const kind = view.phase === 'double' ? 'double' : auction.kind;
  const identity = (seat: string) => (
    <span className="ma-theme__identity" title={names[seat] ?? '玩家'}>
      <b className="ma-seat-number" data-seat-id={seat}>
        {view.seatOrder.indexOf(seat) + 1}
      </b>
      {portraits ? (
        portraits[seat] && (
          <img
            className="ma-auction__portrait"
            src={portraits[seat]}
            alt={names[seat] ?? '玩家'}
          />
        )
      ) : (
        <span>{names[seat] ?? '玩家'}</span>
      )}
    </span>
  );
  const acting = auction.actingSeats[0];
  const message = activityMessage ?? null;
  return (
    <div
      className={`ma-auction__price ma-theme ma-theme--${kind}`}
      data-activity-message={message ? 'true' : undefined}
    >
      {kind === 'open' && (
        <>
          <div className="ma-theme__stairs" aria-hidden="true">
            <i />
            <i />
            <i />
            <AuctionMark kind="open" />
          </div>
          <span>当前最高价</span>
          <strong>
            <span className="ma-bid-figure">
              {auction.currentBid.toLocaleString('zh-CN')}
            </span>{' '}
            <Banknotes />
          </strong>
          {auction.highBidder ? (
            <div className="ma-theme__lead">
              {identity(auction.highBidder)}
              <span>领拍</span>
            </div>
          ) : (
            <span>等待第一声报价</span>
          )}
          <span className="ma-theme__caption">
            {message ?? (
              <>
                已确认当前价{' '}
                {
                  new Set([
                    ...auction.passes,
                    ...(auction.highBidder ? [auction.highBidder] : []),
                  ]).size
                }
                /{view.seatOrder.length} <span>加价后重新确认</span>
              </>
            )}
          </span>
        </>
      )}
      {kind === 'once' && (
        <>
          <div className="ma-theme__ring" aria-label="顺序拍卖出价席位">
            <svg viewBox="0 0 180 150" aria-hidden="true">
              <path d="M90 17a58 58 0 1 1-45 21" />
              <path d="m38 31 7 8 10-3" />
            </svg>
            {view.seatOrder.map((seat, index) => {
              const angle =
                (index * 2 * Math.PI) / view.seatOrder.length - Math.PI / 2;
              return (
                <b
                  key={seat}
                  className={`ma-seat-number ${!message && auction.actingSeats.includes(seat) ? 'ma-theme__current' : ''}`}
                  title={names[seat] ?? '玩家'}
                  style={
                    {
                      left: `${50 + 35 * Math.cos(angle)}%`,
                      top: `clamp(var(--ma-ring-seat-inset, 0px), ${50 + 36 * Math.sin(angle)}%, calc(100% - var(--ma-ring-seat-inset, 0px)))`,
                    } as CSSProperties
                  }
                >
                  {index + 1}
                </b>
              );
            })}
            <span>一次机会</span>
          </div>
          <strong>
            <Cash>{auction.currentBid}</Cash>
          </strong>
          <div className="ma-theme__lead">
            {message ??
              (acting ? (
                <>
                  {identity(acting)}
                  <span>轮到出价</span>
                </>
              ) : (
                '本轮出价完成'
              ))}
          </div>
          {auction.highBidder && (
            <span className="ma-theme__caption">
              领拍：{identity(auction.highBidder)}
            </span>
          )}
        </>
      )}
      {kind === 'sealed' && (
        <>
          <div className="ma-theme__envelopes" aria-label="暗标封存状态">
            {view.seatOrder.map((seat, index) => (
              <span
                key={seat}
                className={
                  auction.submitted.includes(seat) ? 'ma-theme__sealed' : ''
                }
                title={`${names[seat] ?? '玩家'} ${auction.submitted.includes(seat) ? '已封存' : '待提交'}`}
              >
                <AuctionMark kind="sealed" />
                <b className="ma-seat-number">{index + 1}</b>
                <span>
                  {auction.submitted.includes(seat) ? '已封存' : '待提交'}
                </span>
              </span>
            ))}
          </div>
          <strong>
            {auction.submitted.length} / {view.seatOrder.length}
          </strong>
          <span>{message ?? '全员提交后揭标'}</span>
        </>
      )}
      {kind === 'fixed' && (
        <>
          <div className="ma-theme__price-tag">
            <strong>
              {auction.fixedPrice === null ? (
                '待定价'
              ) : (
                <Cash>{auction.fixedPrice}</Cash>
              )}
            </strong>
          </div>
          {(message || auction.fixedPrice !== null) && (
            <div className="ma-theme__lead">
              {message ??
                (acting ? (
                  <>
                    {identity(acting)}
                    <span>
                      {acting === auction.seller ? '拍卖师自购' : '正在询价'}
                    </span>
                  </>
                ) : (
                  '等待买入'
                ))}
            </div>
          )}
          <span className="ma-theme__caption">
            顺时针询价 → 无人买入则拍卖师按原价自购
          </span>
        </>
      )}
      {kind === 'double' && (
        <>
          <div
            className="ma-theme__pair"
            style={
              {
                '--ma-artist':
                  artistPresentation[auction.cards[0]!.artistId].color,
              } as CSSProperties
            }
            aria-label="双重拍卖的同画家配对"
          >
            <span>
              <ArtistMark artistId={auction.cards[0]!.artistId} />
            </span>
            <b aria-hidden="true">＋</b>
            <span className="ma-theme__pair-slot">?</span>
          </div>
          <strong>
            {artistPresentation[auction.cards[0]!.artistId].shortName}
          </strong>
          <span>同画家，不能是双重拍卖</span>
          <div className="ma-theme__lead">
            {message ??
              (acting ? (
                <>
                  {identity(acting)}
                  <span>可补画或跳过</span>
                </>
              ) : (
                '等待补画'
              ))}
          </div>
        </>
      )}
    </div>
  );
}
