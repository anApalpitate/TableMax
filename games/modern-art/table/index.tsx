import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  LobbyButton,
  MenuIcon,
  TableValue,
  type TableProps,
} from '@tablemax/web-host';
import type { Action, CardFace } from '../ui/view';
import type { PaintingSort } from '../ui/sorting';
import { AuctionMark } from '../ui/painting-display';
import { Museum, useMuseum } from './cabinet';
import {
  auctionName,
  cardName,
  pigments,
  currentArt,
  isOwn,
  type Game,
  type Sheet,
} from './catalogue';
import { Painter, Patrons, Print, Seat } from './Pieces';
import { CabinetSheet, Market, Sale, Settle } from './Ledger';
import { OfferRack, BidDesk, Forecast, Watching } from './Bidding';
import { Room } from './Room';
import { Effects } from './Effects';
import './salon.css';
import './devices.css';
import './auction.css';

function CabinetIcon({
  name,
}: {
  name: 'hand' | 'coin' | 'collection' | 'market' | 'record';
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 28"
      width="26"
      height="26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'hand' ? (
        <>
          <rect
            x="3"
            y="6"
            width="13"
            height="18"
            rx="2"
            fill="#bc4837"
            transform="rotate(-12 10 14)"
          />
          <rect
            x="11"
            y="4"
            width="13"
            height="19"
            rx="2"
            fill="#347b97"
            transform="rotate(9 18 14)"
          />
          <path d="m17 10 3 4-3 4-2-4Z" fill="#ffe2a8" />
        </>
      ) : name === 'coin' ? (
        <>
          <circle cx="14" cy="14" r="11" fill="#d89c42" stroke="#ffe5a7" />
          <path d="m14 7 5 7-5 7-5-7Z" fill="#fff3b1" stroke="#81501a" />
        </>
      ) : name === 'collection' ? (
        <path
          fill="#e9ac47"
          d="M14 2l4 8 9 1-6.5 6.4L22 26l-8-4.3L6 26l1.5-8.6L1 11l9-1Z"
        />
      ) : name === 'market' ? (
        <>
          <path d="M3 4v20h22" />
          <path
            stroke="#8be4bd"
            strokeWidth="3"
            d="M7 18l6-7 4 4 8-10m-6 0h6v6"
          />
        </>
      ) : (
        <>
          <rect x="5" y="3" width="19" height="22" rx="3" fill="#ffe8b1" />
          <path stroke="#804630" d="M9 4v20m4-15h7m-7 5h7m-7 5h4" />
        </>
      )}
    </svg>
  );
}
function Header() {
  const { game, menu, open, saving, finished, view } = useMuseum();
  const lot = game.auction;
  const self = game.self;
  const stopped = finished || view.paused || !!view.botError;
  return (
    <header className="ma-nav">
      <LobbyButton />
      <button type="button" aria-label="设置" onClick={menu}>
        <MenuIcon />
      </button>
      <span className="ma-wordmark">现代艺术</span>
      <span className="ma-round">第 {game.round} 轮</span>
      <strong className="ma-headline" aria-live="polite">
        {saving ? (
          '提交中…'
        ) : stopped ? (
          finished ? (
            '已结束'
          ) : (
            '暂停中'
          )
        ) : lot ? (
          <>
            <Seat id={lot.seller} />
            拍卖师
          </>
        ) : game.turnSeat ? (
          <>
            <Seat id={game.turnSeat} />
            {self?.seatId === game.turnSeat ? '轮到你' : '选画中'}
          </>
        ) : (
          '本轮结算'
        )}
      </strong>
      <span className="ma-bank">
        {self ? (
          <>
            <span
              className="ma-value"
              title="现金"
              aria-label={'现金 ' + self.cash}
            >
              <CabinetIcon name="coin" />
              {self.cash}
            </span>
          </>
        ) : (
          <>牌库 {game.deckCount}</>
        )}
      </span>
      <button
        type="button"
        className="ma-browser"
        aria-label="行情"
        title="行情"
        onClick={() => open('market')}
      >
        <CabinetIcon name="market" />
        <span>行情</span>
      </button>
      {self && (
        <button
          type="button"
          className="ma-browser"
          aria-label="手牌"
          title="手牌"
          onClick={() => open('hand')}
        >
          <CabinetIcon name="hand" />
          {self.hand.length}
        </button>
      )}
      <button
        type="button"
        className="ma-browser"
        aria-label="馆藏"
        title="馆藏"
        onClick={() => open('collections')}
      >
        <CabinetIcon name="collection" />
        {self ? game.players[self.seatId]!.collection.length : '馆藏'}
      </button>
      <button
        type="button"
        className="ma-browser"
        aria-label="记录"
        title="记录"
        onClick={() => open('record')}
      >
        <CabinetIcon name="record" />
        <span>记录</span>
      </button>
    </header>
  );
}

function Centre({ selected }: { selected: CardFace | undefined }) {
  const { game, open, view, finished, replay, locked, light } = useMuseum();
  const lot = game.auction;
  const sale = game.latest?.verb === 'sale' ? game.latest : null;
  const privateSeat = !!game.self;
  const works = lot?.cards ?? (!selected ? sale?.cards : undefined) ?? [];
  const show = selected ? [...works, selected] : works;
  const paired = show.length > 1 || lot?.kind === 'double';
  const method = lot?.kind ?? selected?.auctionKind;
  const artist = show.length ? currentArt(game, show[0]!.artistId) : null;
  const stopped = view.paused || view.botError || finished;
  return (
    <div
      className="ma-hall"
      data-private={privateSeat ? 'yes' : undefined}
      data-kind={lot?.kind}
    >
      <Room
        light={light}
        exhibit={[
          show.map((card) => card.id).join(','),
          paired,
          sale?.id,
          lot?.kind,
          lot?.submitted.join(),
          lot?.actingSeats.join(),
          selected?.id,
        ].join('/')}
      />
      <div className="ma-sunlight" />
      {!privateSeat && (
        <div className="ma-bourse">
          <Market short />
        </div>
      )}
      {!privateSeat && (
        <div className="ma-exchange">
          {lot ? (
            <Watching lot={lot} />
          ) : sale ? (
            <>
              <div className="ma-stamp" data-instrument="sold">
                成交
              </div>
              <Sale entry={sale} />
            </>
          ) : (
            <div className="ma-discovery">
              <strong data-instrument="deed">{game.round}</strong>
              <span>
                {game.round === 1
                  ? '每人起始现金 100'
                  : game.round === 4
                    ? '末轮不补画'
                    : '本轮已补画'}
              </span>
              <span>四轮后财富最高者胜</span>
            </div>
          )}
        </div>
      )}
      <div className="ma-portals" data-pair={paired}>
        {show.map((card) => (
          <button
            type="button"
            data-portal=""
            aria-label={'查看 ' + cardName(card)}
            key={card.id}
            onClick={() => open(card)}
          >
            <Print card={card} />
          </button>
        ))}
        {lot?.kind === 'double' && !selected && (
          <div className="ma-vacancy" data-portal="">
            同画家
            <br />
            待补画
          </div>
        )}
      </div>
      <div
        className="ma-label"
        style={
          artist
            ? ({ '--ma-pigment': pigments[artist.id] } as CSSProperties)
            : undefined
        }
      >
        {artist && (
          <>
            <div>
              {method && (
                <span className="ma-auction-kind" data-method={method}>
                  <AuctionMark kind={method} />
                  {auctionName(method)}
                </span>
              )}
              <Painter id={artist.id} short={!!lot || !!selected} />
              <span className="ma-work-number">
                {show
                  .map((card) => String(card.artIndex).padStart(2, '0'))
                  .join('＋')}
              </span>
            </div>
            {selected ? (
              <Forecast card={selected} />
            ) : (
              <div className="ma-rate-line">
                <span>上拍 {artist.playedCount} 幅</span>
                {lot && privateSeat && (
                  <span className="ma-here">
                    暂估{' '}
                    <TableValue kind="coin">{artist.currentValue}</TableValue>
                    /幅
                  </span>
                )}
              </div>
            )}
          </>
        )}
        {!artist && (
          <>
            <strong>现代艺术</strong>
            <div>
              {game.round === 4 ? '末轮不补画' : '第 ' + game.round + ' 轮开馆'}
            </div>
          </>
        )}
        {privateSeat && sale && !selected && <Sale entry={sale} />}
        {!privateSeat && game.turnSeat && !lot && !stopped && (
          <div className="ma-call">
            请<Seat id={game.turnSeat} full />
            选画
          </div>
        )}
        {finished && replay && (
          <button
            type="button"
            className="ma-go"
            disabled={locked}
            onClick={replay}
          >
            再来一局
          </button>
        )}
      </div>
    </div>
  );
}

/** The lifting motion belongs only to the picker. The sale uses a separate
 * transfer keyed to a newly saved log entry, never this draft. */
function Lift({ card }: { card: CardFace }) {
  const ref = useRef<HTMLDivElement>(null);
  const { view, reducedMotion, resync } = useMuseum();
  const firstSync = useRef(resync);
  useLayoutEffect(() => {
    if (
      reducedMotion ||
      view.playMode === 'test' ||
      firstSync.current !== resync
    )
      return;
    const copy = ref.current!;
    const root = copy.closest<HTMLElement>('.ma-salon')!;
    const from = root.querySelector('.ma-rack [aria-pressed=true] .ma-print');
    const to = root.querySelector('.ma-portals button:last-of-type .ma-print');
    if (!from || !to || !copy.animate) return;
    const zoom = root.getBoundingClientRect().width / root.clientWidth;
    const base = copy.getBoundingClientRect();
    function place(item: Element, angle: number) {
      const bounds = item.getBoundingClientRect();
      const x =
        (bounds.left - base.left + (bounds.width - base.width) * 0.5) / zoom;
      const y =
        (bounds.top - base.top + (bounds.height - base.height) * 0.5) / zoom;
      return (
        'translate(' +
        x +
        'px,' +
        y +
        'px) rotate(' +
        angle +
        'deg) scale(' +
        bounds.width / base.width +
        ')'
      );
    }
    const animation = copy.animate(
      [
        { transform: place(from, -7), opacity: 0.8 },
        { transform: place(to, 0), opacity: 0 },
      ],
      { duration: 320, easing: 'cubic-bezier(.24,.64,.41,1)' },
    );
    return () => animation.cancel();
  }, [card, resync, reducedMotion, view.playMode]);
  return (
    <div ref={ref} className="ma-consignment ma-lift" aria-hidden="true">
      <Print card={card} />
    </div>
  );
}

function Floor() {
  const { game, view, legal, finished } = useMuseum();
  const [draft, select] = useState<CardFace>();
  const lot = game.auction;
  const active = !!legal.length;
  const selected =
    active && draft && legal.some((a) => 'cardId' in a && a.cardId === draft.id)
      ? draft
      : undefined;
  const choosing = game.phase === 'offer' || game.phase === 'double';
  return (
    <>
      <div className="ma-floor">
        <Centre selected={selected} />
        {game.self && (
          <div className="ma-desk" data-kind={lot?.kind}>
            {finished ? (
              <strong>拍卖已结束</strong>
            ) : active && choosing ? (
              <OfferRack selected={selected} choose={select} />
            ) : lot ? (
              active ? (
                <BidDesk lot={lot} key={lot.id + lot.kind} />
              ) : (
                <Watching lot={lot} />
              )
            ) : (
              <div className="ma-wait">
                {game.turnSeat && !view.paused && !view.botError && (
                  <strong>
                    <Seat id={game.turnSeat} full />
                    选画中
                  </strong>
                )}
                <Market short />
              </div>
            )}
          </div>
        )}
      </div>
      <Patrons />
      {selected && <Lift card={selected} />}
    </>
  );
}

function Salon(props: TableProps & { game: Game }) {
  const { view, game, locked, act } = props;
  const [sheets, present] = useState<Sheet[]>([]);
  const [order, sort] = useState<PaintingSort>('artist');
  const [saving, setSaving] = useState(false);
  const [failure, fail] = useState<string>();
  const working = useRef(false);
  const legal = (
    game.self && view.decisionId && !view.paused && !props.finished
      ? view.actions
      : []
  ) as Action[];
  const current = view.decisionId ?? game.latest?.id;
  async function send(action: Action) {
    if (locked || working.current) return;
    working.current = true;
    setSaving(true);
    fail(undefined);
    try {
      if (!(await act(action))) fail(current);
    } catch {
      fail(current);
    } finally {
      working.current = false;
      setSaving(false);
    }
  }
  const open = (sheet: Sheet) => present((stack) => [...stack, sheet]);
  const back = () => present((stack) => stack.slice(0, -1));
  return (
    <Museum.Provider
      value={{
        ...props,
        locked: locked || saving,
        send,
        legal,
        saving,
        open,
        order,
        sort,
      }}
    >
      <div
        className="ma-salon"
        data-player={!!game.self}
        data-still={props.reducedMotion || view.playMode === 'test'}
        data-kind={game.auction?.kind}
        data-count={game.seatOrder.length}
      >
        <div
          className="ma-main"
          inert={!!sheets.length}
          data-result={!!game.roundResult}
        >
          <Header />
          {game.roundResult ? <Settle /> : <Floor />}
          <Effects reading={!!sheets.length} />
        </div>
        {failure && failure === current && (
          <button
            className="ma-failure"
            type="button"
            role="alert"
            onClick={() => fail(undefined)}
          >
            提交未确认，请核对后重试 ×
          </button>
        )}
        {sheets.map((sheet, i) => (
          <div inert={i < sheets.length - 1} key={i}>
            <CabinetSheet sheet={sheet} back={back} nested={i > 0} />
          </div>
        ))}
      </div>
    </Museum.Provider>
  );
}

export default function ModernArt(props: TableProps) {
  const { view } = props;
  const projection = view.gameView as Game | null;
  if (!projection)
    return (
      <>
        <LobbyButton />
        <button type="button" onClick={props.menu} aria-label="设置">
          等待画廊载入
        </button>
      </>
    );
  const game = isOwn(view, projection)
    ? projection
    : { ...projection, self: null };
  return (
    <Salon
      key={[view.instanceId, view.branch, game.self?.seatId ?? 'display'].join(
        '/',
      )}
      {...props}
      game={game}
    />
  );
}
