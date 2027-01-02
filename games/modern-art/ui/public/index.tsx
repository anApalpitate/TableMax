import { AuctionBadge, Banknotes, Cash } from '../Notation';
import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { ModernArtLog, ModernArtView } from '../view';
import { ArtCard, AuctionPainting } from '../ArtCard';
import { ArtistMark } from '../painting-display';
import { artistPresentation } from '../artist-presentation';
import { marketValueParts } from '../market-value';
import { MarketTips } from '../MarketTips';
import { AuctionTheme } from '../AuctionTheme';
import { GalleryWall } from '../GalleryWall';
import { SaleRecord, IncomeRecord } from '../SaleRecord';
import { sortPaintings, type PaintingSort } from '../sorting';

function paintingsLabel(view: ModernArtView, entry: ModernArtLog) {
  return entry.cards
    .map(
      (card) =>
        `${view.artists.find((a) => a.id === card.artistId)?.name.split(' ')[0] ?? card.artistId} ${card.title}`,
    )
    .join(' + ');
}

function publicSeatNumber(view: ModernArtView, seat: string | null) {
  if (!seat) return null;
  const index = view.seatOrder.indexOf(seat);
  return index < 0 ? null : index + 1;
}

function MuseumCount({
  kind,
  count,
}: {
  kind: 'hand' | 'collection';
  count: number;
}) {
  const label = `${kind === 'hand' ? '手牌' : '收藏'} ${count} 张`;
  return (
    <span
      className="ma-museum__count"
      role="img"
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {kind === 'hand' ? (
          <g stroke="#513b2e" strokeWidth="1.4">
            <rect
              x="4"
              y="4"
              width="10"
              height="15"
              rx="2"
              fill="#57a59e"
              transform="rotate(-16 9 12)"
            />
            <rect
              x="10"
              y="4"
              width="10"
              height="15"
              rx="2"
              fill="#bf5758"
              transform="rotate(12 15 12)"
            />
            <path d="m13 13 2.5-2.5 2 3.5Z" fill="#ffefc0" stroke="none" />
          </g>
        ) : (
          <path
            d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"
            fill="#e4ad3e"
            stroke="#765327"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        )}
      </svg>
      {count}
    </span>
  );
}

export function SavedAction({
  view,
  names,
}: {
  view: ModernArtView;
  names: Record<string, string>;
}) {
  const entry = view.latest;
  if (!entry) return null;
  const cardLabel = paintingsLabel(view, entry);
  const actorNumber = publicSeatNumber(view, entry.actor);
  return (
    <div className="ma-latest" aria-live="polite">
      <div className="ma-latest__copy">
        <p
          title={`${actorNumber === null ? '' : `${actorNumber} `}${entry.actor ? (names[entry.actor] ?? '玩家') : '拍卖行'} ${entry.text}`}
        >
          {actorNumber !== null && (
            <b
              className="ma-seat-number ma-latest__actor-number"
              data-seat-id={entry.actor}
            >
              {actorNumber}
            </b>
          )}
          <strong>
            {entry.actor ? (names[entry.actor] ?? '玩家') : '拍卖行'}
          </strong>{' '}
          <span>{entry.verb === 'offer' ? '出画' : entry.text}</span>
        </p>
        {(entry.cards.length > 0 || entry.winner) && (
          <p
            className="ma-latest__details"
            title={`${cardLabel}${entry.winner ? ` → ${names[entry.winner] ?? '玩家'}` : ''}`}
          >
            {cardLabel}
            {entry.winner && (
              <strong>
                {' '}
                →{' '}
                <b className="ma-seat-number">
                  {publicSeatNumber(view, entry.winner)}
                </b>{' '}
                {names[entry.winner] ?? '玩家'}
              </strong>
            )}
          </p>
        )}
      </div>
    </div>
  );
}

export function MarketBoard({
  view,
  showHistory,
  compact = false,
  management = false,
}: {
  view: ModernArtView;
  showHistory(): void;
  compact?: boolean;
  management?: boolean;
}) {
  const settled = view.phase === 'round-result' || view.phase === 'ended';
  const featured = view.auction?.cards[0]?.artistId;
  if (management) {
    const values = view.artists.map((artist) =>
      marketValueParts(artist, view.round),
    );
    const amount = settled ? '兑现' : '估值';
    return (
      <section
        className="ma-market ma-market--exhibit"
        aria-label="艺术家估值板"
      >
        <div className="ma-section-heading">
          <h2>艺术市场</h2>
          <span>
            <Banknotes />
            ／幅
          </span>
        </div>
        <table className="ma-exhibit-prices" aria-label="画家行情">
          <thead>
            <tr>
              <td />
              {view.artists.map(({ id, name }) => (
                <th
                  key={id}
                  scope="col"
                  aria-current={featured === id || undefined}
                  title={name}
                  style={
                    {
                      '--ma-artist': artistPresentation[id].color,
                    } as CSSProperties
                  }
                >
                  <span className="ma-artist__swatch">
                    <ArtistMark artistId={id} />
                  </span>
                  {artistPresentation[id].shortName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">上拍</th>
              {view.artists.map(({ id, playedCount }) => (
                <td
                  key={id}
                  data-featured={featured === id || undefined}
                  style={
                    {
                      '--ma-artist': artistPresentation[id].color,
                    } as CSSProperties
                  }
                >
                  <span>{playedCount}/5</span>
                  <span className="ma-exhibit-prices__pips" aria-hidden="true">
                    {Array.from({ length: 5 }, (_, index) => (
                      <i key={index} data-filled={index < playedCount} />
                    ))}
                  </span>
                </td>
              ))}
            </tr>
            <tr className="ma-exhibit-prices__amount">
              <th scope="row">{amount}</th>
              {view.artists.map(({ id, currentValue }) => (
                <td key={id} data-featured={featured === id || undefined}>
                  <Cash>{currentValue}</Cash>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">历史</th>
              {values.map(({ historical }, index) => (
                <td
                  key={view.artists[index]!.id}
                  data-featured={
                    featured === view.artists[index]!.id || undefined
                  }
                >
                  <Cash>{historical}</Cash>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">本轮</th>
              {values.map(({ eligible, increment }, index) => (
                <td
                  key={view.artists[index]!.id}
                  data-featured={
                    featured === view.artists[index]!.id || undefined
                  }
                >
                  {eligible ? (
                    <Cash>+{increment}</Cash>
                  ) : (
                    <abbr title="未入前三" aria-label="未入前三">
                      —
                    </abbr>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <div className="ma-exhibit-supply">
          <div className="ma-exhibit-piles">
            <span className="ma-exhibit-pile" data-pile="deck">
              <span className="ma-exhibit-pile__cards" aria-hidden="true" />
              <span>牌库</span>
              <b>{view.deckCount}</b>
            </span>
            <span className="ma-exhibit-pile" data-pile="discard">
              <span className="ma-exhibit-pile__cards" aria-hidden="true" />
              <span>弃牌</span>
              <b>{view.discardCount}</b>
            </span>
          </div>
          {values.some(({ eligible }) => !eligible) && (
            <p className="ma-exhibit-legend">— 未入前三</p>
          )}
          <button
            type="button"
            className="secondary ma-market-history-control"
            onClick={showHistory}
          >
            历轮行情
          </button>
        </div>
      </section>
    );
  }
  if (compact)
    return (
      <section
        className="ma-market ma-market--summary"
        aria-label="艺术家估值板"
      >
        <div className="ma-section-heading">
          <div>
            <h2>艺术市场</h2>
            <p>上拍 / {settled ? '兑现' : '估值'}</p>
          </div>
          <button
            type="button"
            className="secondary ma-market-history-control"
            aria-label="历轮行情"
            onClick={showHistory}
          >
            详情
          </button>
        </div>
        <div className="ma-market__columns">
          {view.artists.map((artist) => (
            <div
              key={artist.id}
              className="ma-artist"
              aria-current={featured === artist.id || undefined}
              style={
                {
                  '--ma-artist': artistPresentation[artist.id].color,
                } as CSSProperties
              }
            >
              <h3 title={artist.name}>
                {artistPresentation[artist.id].shortName}
              </h3>
              <div className="ma-artist__summary-numbers">
                <span
                  className="ma-artist__count"
                  aria-label={`已上拍 ${artist.playedCount} / 5`}
                >
                  <strong>{artist.playedCount}</strong>
                </span>
                <span aria-hidden="true">/</span>
                <strong
                  className="ma-artist__value"
                  aria-label={`每幅${settled ? '兑现' : '预估兑现'} ${artist.currentValue}`}
                >
                  <Cash>{artist.currentValue}</Cash>
                </strong>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  return (
    <section className="ma-market" aria-label="艺术家估值板">
      <div className="ma-section-heading">
        <h2>艺术市场</h2>
        <span>{settled ? '每幅结算兑现' : '每幅预估兑现'}</span>
      </div>
      <div className="ma-market__columns">
        {view.artists.map((artist) => (
          <div
            key={artist.id}
            className="ma-artist"
            style={
              {
                '--ma-artist': artistPresentation[artist.id].color,
              } as CSSProperties
            }
          >
            <div className="ma-artist__identity">
              <span className="ma-artist__swatch" aria-hidden="true">
                <ArtistMark artistId={artist.id} />
              </span>
              <h3 title={artist.name}>
                {artistPresentation[artist.id].shortName}
              </h3>
              <b
                className="ma-artist__total"
                title={`全套总量 ${artist.cardCount} 张`}
                aria-label={`全套总量 ${artist.cardCount} 张`}
              >
                {artist.cardCount}
              </b>
            </div>
            <div className="ma-artist__count">
              <span>已上拍 </span>
              <strong>{artist.playedCount}</strong>
              <span> / 5</span>
            </div>
            <div className="ma-artist__pips" aria-hidden="true">
              {Array.from({ length: 5 }, (_, n) => (
                <i
                  key={n}
                  className={n < artist.playedCount ? 'ma-filled' : ''}
                />
              ))}
            </div>
            <strong
              className="ma-artist__value"
              data-three-digit={artist.currentValue >= 100 ? 'true' : undefined}
            >
              <Cash>{artist.currentValue}</Cash>
            </strong>
            <span className="ma-artist__breakdown">
              <span>
                历史{' '}
                <Cash>{marketValueParts(artist, view.round).historical}</Cash>
              </span>
              <span>
                {marketValueParts(artist, view.round).eligible ? (
                  <>
                    {' '}
                    ＋ 本轮{' '}
                    <Cash>
                      {marketValueParts(artist, view.round).increment}
                    </Cash>
                  </>
                ) : (
                  '；未入前三'
                )}
              </span>
            </span>
          </div>
        ))}
      </div>
      <div className="ma-market__supply">
        <span>牌库 {view.deckCount} 张</span>
        <span>弃牌 {view.discardCount} 张</span>
        <span className="ma-market__total-legend">色块数字：全套总量</span>
        <button
          type="button"
          className="secondary ma-market-history-control"
          onClick={showHistory}
        >
          历轮行情
        </button>
      </div>
      <MarketTips />
    </section>
  );
}

export function MarketHistory({ view }: { view: ModernArtView }) {
  return (
    <div className="ma-market-history">
      <table>
        <thead>
          <tr>
            <th scope="col">画家</th>
            {[1, 2, 3, 4].map((round) => (
              <th key={round} scope="col">
                第 {round} 轮
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {view.artists.map((artist) => (
            <tr key={artist.id}>
              <th scope="row" title={artist.name}>
                {artistPresentation[artist.id].shortName}
              </th>
              {[0, 1, 2, 3].map((round) => (
                <td key={round}>
                  {artist.history[round] === undefined ? (
                    '—'
                  ) : (
                    <>
                      <span>
                        <Cash>＋{artist.history[round]}</Cash>
                      </span>
                      <strong>
                        {artist.history
                          .slice(0, round + 1)
                          .reduce((total, value) => total + value, 0)}
                      </strong>
                    </>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ma-market-history__legend">
        <div>
          <dt>上行</dt>
          <dd>各轮增值</dd>
        </div>
        <div>
          <dt>下行</dt>
          <dd>累计价值</dd>
        </div>
      </dl>
      <p className="ma-market-history__unit">
        <Banknotes />
        ／幅
      </p>
      <p>只有本轮前三画家可按累计价值兑现。</p>
    </div>
  );
}

export function AuctionStage({
  receiptInFooter = false,
  opening,
  view,
  names,
  portraits,
  activityMessage,
  waitingNotice,
  management = false,
}: {
  view: ModernArtView;
  names: Record<string, string>;
  portraits?: Record<string, string>;
  activityMessage?: string | undefined;
  waitingNotice?: ReactNode;
  opening?: ReactNode;
  receiptInFooter?: boolean;
  management?: boolean;
}) {
  const auction = view.auction;
  const actor = view.turnSeat ? (names[view.turnSeat] ?? '玩家') : '';
  const offering = view.phase === 'offer' && Boolean(view.turnSeat);
  const waitingLabel =
    activityMessage ?? (offering ? '正在选画' : '本轮拍卖已结束');
  const sale =
    offering &&
    !activityMessage &&
    view.latest?.verb === 'sale' &&
    view.latest.winner &&
    view.latest.amount !== null
      ? view.latest
      : null;
  if (!auction)
    return (
      <section
        className={`ma-auction ma-auction--waiting ${offering ? 'ma-auction--offer' : ''}`}
        aria-label="拍卖台"
      >
        <GalleryWall layout={sale ? 'sold' : 'waiting'} />
        {management && sale?.winner && sale.amount !== null && (
          <SaleRecord
            key={sale.id}
            className="ma-sold-lot"
            gallery={{ artists: view.artists, seatOrder: view.seatOrder }}
            sale={sale}
            names={names}
          >
            <span className="ma-sold-preview">
              {sale.cards.map((card) => (
                <ArtCard
                  key={card.id}
                  card={card}
                  artist={view.artists.find((a) => a.id === card.artistId)}
                />
              ))}
              <span className="ma-sale-seal" aria-hidden="true">
                成交
              </span>
            </span>
            <strong>
              {publicSeatNumber(view, sale.winner)} 号玩家{' '}
              <Cash>{sale.amount}</Cash> 拍得
            </strong>
          </SaleRecord>
        )}
        {offering ? (
          <div className="ma-offer-identity" data-seat-id={view.turnSeat}>
            {portraits?.[view.turnSeat!] && (
              <img
                className="ma-offer-portrait"
                src={portraits[view.turnSeat!]}
                alt=""
              />
            )}
            <h2
              className="ma-offer-name"
              aria-label={management ? actor : undefined}
              title={actor}
            >
              {management ? (
                <span className="ma-seat-number">
                  {publicSeatNumber(view, view.turnSeat)}
                </span>
              ) : (
                actor
              )}
            </h2>
          </div>
        ) : (
          <span className="ma-gavel" aria-hidden="true">
            <svg width="64" height="64" viewBox="0 0 64 64">
              <g fill="currentColor" transform="rotate(-35 32 30)">
                <rect x="17" y="9" width="30" height="14" rx="3" />
                <rect x="14" y="7" width="6" height="18" rx="2" />
                <rect x="44" y="7" width="6" height="18" rx="2" />
                <rect x="28" y="22" width="8" height="30" rx="3" />
              </g>
              <path d="M8 57h33v5H8z" fill="currentColor" />
            </svg>
          </span>
        )}
        {waitingNotice ?? <p className="ma-offer-status">{waitingLabel}</p>}
        {!management &&
          !receiptInFooter &&
          sale?.winner &&
          sale.amount !== null && (
            <SaleRecord
              key={sale.id}
              className="ma-sale-receipt"
              gallery={{ artists: view.artists, seatOrder: view.seatOrder }}
              sale={sale}
              names={names}
            >
              <span className="ma-sold-preview" aria-hidden="true">
                {sale.cards.map((card) => (
                  <ArtCard
                    key={card.id}
                    card={card}
                    artist={view.artists.find((a) => a.id === card.artistId)}
                  />
                ))}
                <span className="ma-sale-seal">成交</span>
              </span>
              <span className="ma-ticket-title">
                {paintingsLabel(view, sale)}
              </span>
              <strong>
                {view.self?.seatId === sale.winner ? '你' : names[sale.winner]}
                以 <Cash>{sale.amount}</Cash> 拍得
              </strong>
            </SaleRecord>
          )}
      </section>
    );
  const title = (
    <>
      <AuctionBadge kind={auction.kind} />
      {view.phase === 'double' ? ' 补画' : ''}
    </>
  );
  const sellerNumber = publicSeatNumber(view, auction.seller);
  const confirmed = (seat: string) =>
    auction.kind === 'open' &&
    (auction.highBidder === seat || auction.passes.includes(seat));
  const participantStatus = (seat: string) =>
    confirmed(seat)
      ? '已确认当前价'
      : auction.submitted.includes(seat)
        ? '已提交'
        : auction.passes.includes(seat)
          ? '本次不参与'
          : (activityMessage ??
            (auction.actingSeats.includes(seat) ? '可行动' : '等待'));
  return (
    <section className="ma-auction" aria-label="拍卖台">
      <GalleryWall layout={auction.kind + auction.cards.length} />
      <div className="ma-auction__label">
        <div>
          <h2>
            {title}
            {opening}
          </h2>
          <p
            title={`拍卖师 ${sellerNumber === null ? '' : `${sellerNumber} `}${names[auction.seller] ?? '玩家'}`}
          >
            拍卖师{' '}
            {sellerNumber !== null && (
              <>
                <b
                  className="ma-seat-number ma-auction__seller-number"
                  data-seat-id={auction.seller}
                >
                  {sellerNumber}
                </b>{' '}
              </>
            )}
            {management
              ? portraits?.[auction.seller] && (
                  <img
                    className="ma-auction__portrait"
                    src={portraits[auction.seller]}
                    alt={names[auction.seller] ?? '玩家'}
                  />
                )
              : (names[auction.seller] ?? '玩家')}
          </p>
        </div>
      </div>
      <div className="ma-auction__paintings">
        {auction.cards.map((card) => (
          <AuctionPainting
            key={`${auction.id}:${card.id}`}
            card={card}
            artist={view.artists.find((a) => a.id === card.artistId)!}
            round={view.round}
          />
        ))}
      </div>
      <AuctionTheme
        view={view}
        names={names}
        portraits={management ? portraits : undefined}
        activityMessage={activityMessage}
      />
      <div
        className="ma-auction__participants"
        aria-label="拍卖参与状态"
        style={{ '--ma-seats': view.seatOrder.length } as CSSProperties}
      >
        {view.seatOrder.map((seat, index) => (
          <span
            key={seat}
            data-own-seat={view.self?.seatId === seat || undefined}
            className={
              !activityMessage && auction.actingSeats.includes(seat)
                ? 'ma-active'
                : ''
            }
            title={`${index + 1} 号玩家 ${names[seat] ?? '玩家'} ${participantStatus(seat)}`}
          >
            <b className="ma-seat-number ma-auction__seat-number">
              {index + 1}
            </b>
            {auction.kind === 'open' && view.self?.seatId === seat && (
              <span className="ma-my-seat">我</span>
            )}
            {management ? (
              portraits?.[seat] && (
                <img
                  className="ma-auction__portrait"
                  src={portraits[seat]}
                  alt={names[seat] ?? '玩家'}
                />
              )
            ) : (
              <strong>{names[seat] ?? '玩家'}</strong>
            )}
            {!activityMessage &&
            auction.kind === 'open' &&
            auction.actingSeats.includes(seat) ? (
              <span className="ma-bid-pending">待定</span>
            ) : (
              <span
                className="ma-auction__seat-status"
                role="img"
                aria-label={participantStatus(seat)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {confirmed(seat) || auction.submitted.includes(seat) ? (
                    <path d="m4 12 5 5 11-11" />
                  ) : auction.passes.includes(seat) ? (
                    <>
                      <circle cx="12" cy="12" r="9" />
                      <path d="M6 18 18 6" />
                    </>
                  ) : !activityMessage && auction.actingSeats.includes(seat) ? (
                    <path d="m9 4 10 8-10 8Z" />
                  ) : (
                    <>
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 6v6l4 3" />
                    </>
                  )}
                </svg>
              </span>
            )}
          </span>
        ))}
      </div>
    </section>
  );
}

export function Museums({
  view,
  names,
  portraits,
  selfId,
  sort = 'artist',
  management = false,
  inactive = false,
}: {
  view: ModernArtView;
  names: Record<string, string>;
  portraits: Record<string, string>;
  selfId: string | null;
  sort?: PaintingSort;
  management?: boolean;
  inactive?: boolean;
}) {
  const galleryRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const gallery = galleryRef.current;
    const table = gallery?.parentElement;
    const market = table?.querySelector(':scope > .ma-market');
    const footer = table?.querySelector(':scope > .ma-table-footer');
    if (
      !management ||
      !gallery ||
      !table ||
      !market ||
      !footer ||
      !table.querySelector('.ma-auction')
    )
      return;

    const fitCollections = () => {
      const museums = [
        ...gallery.querySelectorAll<HTMLElement>(':scope > .ma-museum'),
      ];
      // Measure the regular cards before deciding which galleries need to compact.
      for (const museum of museums) {
        delete museum.dataset.galleryDensity;
        museum.style.removeProperty('--ma-tight-art-size');
      }
      const style = getComputedStyle(gallery);
      if (style.overflowY !== 'auto') return;
      const gap = parseFloat(getComputedStyle(table).rowGap);
      const budget =
        table.clientHeight -
        market.getBoundingClientRect().height -
        footer.getBoundingClientRect().height -
        2 * gap;
      const top = gallery.getBoundingClientRect().top;
      const crowded = museums.filter((museum) => {
        const last = museum.querySelector(
          '.ma-museum__collection > .ma-card:last-child',
        );
        return (
          last &&
          last.getBoundingClientRect().bottom - top + gallery.scrollTop >
            budget - 1
        );
      });
      for (const museum of crowded) museum.dataset.galleryDensity = 'tight';
      const limits = crowded.map((museum) => {
        const collection = museum.querySelector('.ma-museum__collection')!;
        const grid = getComputedStyle(collection);
        const columns = grid.gridTemplateColumns.split(' ').length;
        const rows = Math.min(
          2,
          Math.ceil(collection.childElementCount / columns),
        );
        const track =
          (budget -
            (collection.getBoundingClientRect().top - top + gallery.scrollTop) -
            (rows - 1) * parseFloat(grid.rowGap) -
            2) /
          rows;
        const card = collection.firstElementChild!;
        const art = card.querySelector('.ma-card__art')!;
        const chrome =
          card.getBoundingClientRect().height -
          art.getBoundingClientRect().height;
        return Math.max(64, Math.floor(track - chrome));
      });
      crowded.forEach((museum, index) => {
        museum.style.setProperty('--ma-tight-art-size', `${limits[index]}px`);
      });
    };
    fitCollections();
    const observer = new ResizeObserver(fitCollections);
    for (const region of [table, market, footer]) observer.observe(region);
    return () => observer.disconnect();
  }, [management, view.players, view.phase]);
  return (
    <section
      ref={galleryRef}
      className="ma-museums"
      aria-label="各位玩家的博物馆"
      tabIndex={management ? 0 : undefined}
      style={{ '--ma-seats': view.seatOrder.length } as CSSProperties}
    >
      {view.seatOrder.map((seat, index) => {
        const player = view.players[seat];
        if (!player) return null;
        const active =
          !inactive &&
          (view.auction?.actingSeats.includes(seat) || view.turnSeat === seat);
        const seatNumber = publicSeatNumber(view, seat);
        return (
          <article
            key={seat}
            data-seat-id={seat}
            data-gallery-theme={management ? index + 1 : undefined}
            data-ma-buyer={
              (management &&
                view.latest?.verb === 'sale' &&
                view.latest.winner === seat) ||
              undefined
            }
            className={`ma-museum ${active ? 'ma-museum--active' : ''} ${view.winners.includes(seat) ? 'ma-museum--winner' : ''}`}
          >
            <div className="ma-museum__screen">
              {portraits[seat] && (
                <img
                  className="ma-museum__portrait"
                  src={portraits[seat]}
                  alt=""
                />
              )}
              <div>
                <h3 title={names[seat] ?? `玩家 ${index + 1}`}>
                  {seatNumber !== null && (
                    <b
                      className="ma-seat-number ma-museum__seat-number"
                      data-seat-id={seat}
                    >
                      {seatNumber}
                    </b>
                  )}
                  <span className="ma-museum__name">
                    {names[seat] ?? `玩家 ${index + 1}`}
                  </span>
                  {seat === selfId && (
                    <span className="ma-museum__self">你</span>
                  )}
                </h3>
                <p>
                  <MuseumCount kind="hand" count={player.handCount} />
                  <MuseumCount
                    kind="collection"
                    count={player.collection.length}
                  />
                </p>
              </div>
            </div>
            {view.finalCash && (
              <strong className="ma-museum__cash">
                <Cash>{view.finalCash[seat] ?? 0}</Cash>
                {view.winners.includes(seat) ? ' 冠军' : ''}
              </strong>
            )}
            {player.collection.length > 0 && (
              <div className="ma-museum__collection">
                {sortPaintings(player.collection, sort).map((card) => (
                  <ArtCard
                    key={card.id}
                    card={card}
                    compact
                    artist={view.artists.find((a) => a.id === card.artistId)}
                  />
                ))}
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}

export function RoundResult({
  view,
  names,
  portraits,
}: {
  view: ModernArtView;
  names: Record<string, string>;
  portraits: Record<string, string>;
}) {
  const result = view.roundResult;
  if (!result) return null;
  const ended = view.phase === 'ended';
  return (
    <section
      className={`ma-results ${ended ? 'ma-results--ended' : ''}`}
      aria-label={ended ? '最终成绩' : '本轮结算'}
    >
      <div className="ma-section-heading">
        <h2>{ended ? '总资产' : `第 ${result.round} 轮落槌`}</h2>
        <span>
          {ended
            ? '四轮拍卖结束'
            : result.reason === 'fifth-card'
              ? '第 5 张画作结束本轮'
              : '本轮画作全部上拍'}
        </span>
        <IncomeRecord
          key={result.round}
          gallery={{ artists: view.artists, seatOrder: view.seatOrder }}
          result={result}
          names={names}
        />
      </div>
      {!ended && (
        <div className="ma-results__ranking">
          {result.ranking.map((id, n) => (
            <div key={id}>
              <b>{n + 1}</b>
              <span>{view.artists.find((a) => a.id === id)?.name ?? id}</span>
              <strong>
                <Cash>{result.values[id] ?? 0}</Cash> / 张
              </strong>
            </div>
          ))}
        </div>
      )}
      <div className="ma-results__income">
        {view.seatOrder.map((seat) => {
          const finalCash = view.finalCash?.[seat];
          const winner = ended && view.winners.includes(seat);
          return (
            <div
              key={seat}
              data-seat-id={seat}
              data-final-cash={ended ? finalCash : undefined}
              data-champion={winner ? 'true' : undefined}
            >
              <div className="ma-results__identity">
                <b className="ma-seat-number">{publicSeatNumber(view, seat)}</b>
                {portraits[seat] && (
                  <img
                    className="ma-results__portrait"
                    src={portraits[seat]}
                    alt=""
                  />
                )}
                <span
                  className="ma-results__name"
                  title={names[seat] ?? '玩家'}
                >
                  {names[seat] ?? '玩家'}
                </span>
                {winner && (
                  <span
                    className="ma-results__champion"
                    role="img"
                    aria-label="冠军"
                    title="冠军"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" />
                    </svg>
                  </span>
                )}
              </div>
              <strong>
                {ended ? (
                  typeof finalCash === 'number' &&
                  Number.isFinite(finalCash) ? (
                    <Cash>{finalCash}</Cash>
                  ) : (
                    '待同步'
                  )
                ) : (
                  <Cash>+{result.income[seat] ?? 0}</Cash>
                )}
              </strong>
              {winner && !view.self && (
                <span className="ma-results__champion-label">冠军</span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function PublicLog({
  view,
  names,
}: {
  view: ModernArtView;
  names: Record<string, string>;
}) {
  return (
    <div className="ma-log">
      {[...view.history].reverse().map((entry) => (
        <article key={entry.id}>
          <strong>
            {entry.actor && (
              <b className="ma-seat-number">
                {publicSeatNumber(view, entry.actor)}
              </b>
            )}{' '}
            {entry.actor ? (names[entry.actor] ?? '玩家') : '拍卖行'}
          </strong>
          <p>{entry.text}</p>
          {entry.cards.length > 0 && (
            <p className="ma-log__cards">{paintingsLabel(view, entry)}</p>
          )}
          {entry.amount !== null && (
            <span>
              <Cash>{entry.amount}</Cash>
            </span>
          )}
          {entry.verb === 'sale' && (
            <SaleRecord
              className="secondary ma-log-review"
              summaryOnly
              gallery={{ artists: view.artists, seatOrder: view.seatOrder }}
              names={names}
              sale={entry}
            >
              查看成交
            </SaleRecord>
          )}
          {entry.winner && (
            <span>
              {' '}
              收藏人{' '}
              <b className="ma-seat-number">
                {publicSeatNumber(view, entry.winner)}
              </b>{' '}
              {names[entry.winner] ?? '玩家'}
            </span>
          )}
          {entry.sealedBids && (
            <div className="ma-log__bids">
              {Object.entries(entry.sealedBids).map(([seat, amount]) => (
                <span key={seat}>
                  <b className="ma-seat-number">
                    {publicSeatNumber(view, seat)}
                  </b>{' '}
                  {names[seat] ?? '玩家'} <Cash>{amount ?? 0}</Cash>
                </span>
              ))}
            </div>
          )}
        </article>
      ))}
      {!view.history.length && <p>尚无已保存的拍卖操作。</p>}
    </div>
  );
}
