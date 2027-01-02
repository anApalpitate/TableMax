import { AuctionBadge, Cash } from './Notation';
import { useState, type ReactNode } from 'react';
import { OverlayPanel } from '@tablemax/web-host';
import type { ModernArtView, ModernArtLog } from './view';
import { paintingImage } from '../../../assets/games/modern-art/catalog';
import { money } from './public/labels';
import { ArtistMark } from './painting-display';

type PublicGallery = Pick<ModernArtView, 'seatOrder' | 'artists'>;
type People = Record<string, string>;
function owner(gallery: PublicGallery, names: People, id: string) {
  return `${gallery.seatOrder.indexOf(id) + 1} 号玩家 ${names[id] ?? '玩家'}`;
}

/** Only completed public sales may reach this component. The receipt
 * deliberately accepts no private cash, bid field or in-progress auction. */
export function SaleRecord({
  gallery,
  names,
  sale,
  children,
  className,
  summaryOnly = false,
}: {
  gallery: PublicGallery;
  names: People;
  sale: ModernArtLog;
  children: ReactNode;
  className: string;
  summaryOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (
    sale.verb !== 'sale' ||
    !sale.winner ||
    !sale.actor ||
    sale.amount === null
  )
    return null;
  const buyer = owner(gallery, names, sale.winner);
  const receiver =
    sale.actor === sale.winner
      ? '银行（拍卖师自购）'
      : owner(gallery, names, sale.actor);
  const payee =
    sale.actor === sale.winner
      ? '银行'
      : gallery.seatOrder.indexOf(sale.actor) + 1 + ' 号玩家';
  const bids = sale.sealedBids;
  const disclosed =
    bids && gallery.seatOrder.every((id) => Object.hasOwn(bids, id));
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`查看成交明细，${buyer}以${money(sale.amount)}拍得${sale.cards.length}幅，收款方为${receiver}`}
      >
        {children}
        {!summaryOnly && (
          <span
            className="ma-sale-payment"
            data-payment-to={sale.actor === sale.winner ? 'bank' : 'seller'}
          >
            {payee}收款
          </span>
        )}
      </button>
      {open && (
        <OverlayPanel
          className="ma-record"
          title="成交明细"
          close={() => setOpen(false)}
        >
          <div className="ma-record__art">
            {sale.cards.map((card) => {
              const image = paintingImage(card.artistId, card.artIndex);
              return (
                <figure key={card.id}>
                  <div
                    className="ma-print__image"
                    role="img"
                    aria-label={card.title}
                  >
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
                    {gallery.artists.find((a) => a.id === card.artistId)?.name}{' '}
                    <span>
                      {card.title} <AuctionBadge kind={card.auctionKind} />
                    </span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
          <dl className="ma-record__payment">
            <div>
              <dt>成交总价</dt>
              <dd>
                <Cash>{sale.amount}</Cash>
              </dd>
            </div>
            <div>
              <dt>收藏人</dt>
              <dd>{buyer}</dd>
            </div>
            <div>
              <dt>收款方</dt>
              <dd>{receiver}</dd>
            </div>
          </dl>
          {disclosed && (
            <section className="ma-record__sealed">
              <h3>暗标揭晓</h3>
              <ol>
                {gallery.seatOrder.map((id) => (
                  <li data-winner={id === sale.winner || undefined} key={id}>
                    <b>{names[id] ?? '玩家'}</b>
                    <span>
                      {bids[id] ? <Cash>{bids[id]!}</Cash> : '未投标'}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </OverlayPanel>
      )}
    </>
  );
}

export function IncomeRecord({
  gallery,
  result,
  names,
}: {
  gallery: PublicGallery;
  result: NonNullable<ModernArtView['roundResult']>;
  names: People;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="secondary ma-revenue-open"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        收入明细
      </button>
      {open && (
        <OverlayPanel
          className="ma-record"
          title={`第 ${result.round} 轮收藏收入`}
          close={() => setOpen(false)}
        >
          <p>
            每位藏家按本轮结算单价收款。未入前三的画家，本轮每幅计{' '}
            <Cash>0</Cash>。
          </p>
          {gallery.seatOrder.map((seat) => {
            const collection = result.paintings[seat] ?? [];
            return (
              <article
                className="ma-revenue-row"
                key={seat}
                data-ma-income-seat={seat}
              >
                <h3>
                  <span>{owner(gallery, names, seat)}</span>{' '}
                  <strong>
                    <Cash>{result.income[seat] ?? 0}</Cash>
                  </strong>
                </h3>
                {!collection.length && <p>本轮未收藏</p>}
                {gallery.artists.map((artist) => {
                  const count = collection.filter(
                    (card) => card.artistId === artist.id,
                  ).length;
                  if (!count) return null;
                  const price = result.values[artist.id] ?? 0;
                  return (
                    <div key={artist.id} data-ma-subtotal={count * price}>
                      <b>
                        <ArtistMark artistId={artist.id} />
                        {artist.name}
                      </b>
                      <span>
                        {count} 幅 × {price}
                      </span>
                      <strong>
                        <Cash>{count * price}</Cash>
                      </strong>
                    </div>
                  );
                })}
              </article>
            );
          })}
        </OverlayPanel>
      )}
    </>
  );
}
