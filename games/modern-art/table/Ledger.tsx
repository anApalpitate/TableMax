import { Cash, AuctionBadge } from '../ui/Notation';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { marketValueParts } from '../ui/market-value';
import { useMuseum } from './cabinet';
import { Room } from './Room';
import {
  currentArt,
  owned,
  salePayee,
  cardName,
  type Sheet,
} from './catalogue';
import { OrderPicker, Painter, Print, Seat, Works } from './Pieces';
import type { CardFace, ModernArtLog } from '../ui/view';

export function Market({ short = false }: { short?: boolean }) {
  const { game, open } = useMuseum();
  const body = (
    <>
      <div className="ma-prices ma-column-head">
        <strong>画家</strong>
        <span>上拍</span>
        {!short && (
          <>
            <span>历轮增值</span>
            <span>本轮</span>
          </>
        )}
        <strong>{game.roundResult ? '兑付' : '暂估'}/幅</strong>
      </div>
      {game.artists.map((row) => {
        const { increment } = marketValueParts(row, game.round);
        return (
          <div
            className="ma-prices"
            key={row.id}
            data-featured={game.auction?.cards[0]?.artistId === row.id}
          >
            <Painter id={row.id} short={short} />
            <span>{row.playedCount} 幅</span>
            {!short && (
              <>
                <span>
                  {game.round > 1 ? (
                    <Cash>
                      {row.history.slice(0, game.round - 1).join(' + ')}
                    </Cash>
                  ) : (
                    '—'
                  )}
                </span>
                <span>
                  <Cash>+{increment}</Cash>
                </span>
              </>
            )}
            <strong>
              <Cash>{row.currentValue}</Cash>
            </strong>
          </div>
        );
      })}
    </>
  );
  if (short)
    return (
      <button
        type="button"
        aria-label="查看完整行情"
        className="ma-pricelist"
        onClick={() => open('market')}
      >
        {body}
      </button>
    );
  return (
    <div className="ma-valuation">
      {body}
      <p>
        按上拍数量排名，同数时排在上面的画家优先。前三名按历轮累计价结算，其他画家本轮每幅值
        0。
      </p>
      <p>
        牌库剩 {game.deckCount} 幅，已移出 {game.discardCount} 幅。
      </p>
    </div>
  );
}

export function Revealed({ entry }: { entry: ModernArtLog }) {
  const { game } = useMuseum();
  if (!entry.sealedBids) return null;
  return (
    <span className="ma-revealed" aria-label="全员暗标已揭晓">
      {game.seatOrder.map((id) => (
        <span key={id} data-won={entry.winner === id}>
          <Seat id={id} />
          <Cash>{entry.sealedBids![id]}</Cash>
        </span>
      ))}
    </span>
  );
}

export function Sale({ entry }: { entry: ModernArtLog }) {
  const receiver = salePayee(entry.actor, entry.winner);
  return (
    <div className="ma-sale" data-sale={entry.id}>
      <div className="ma-deal">
        <Seat id={entry.winner!} />
        {entry.amount ? (
          <>
            <span>{entry.cards.length === 2 ? '总价' : '入藏'}</span>{' '}
            <Cash>{entry.amount}</Cash>{' '}
            <span className="ma-paid-to" role="img" aria-label="付给">
              付给
            </span>
            {receiver ? <Seat id={receiver} /> : <span data-bank="">银行</span>}
          </>
        ) : (
          '免费入藏'
        )}
      </div>
      <Revealed entry={entry} />
    </div>
  );
}

function RecordBook() {
  const { game, open } = useMuseum();
  return (
    <ol className="ma-sales-book">
      {!game.history.length && (
        <li className="ma-empty-record">
          第一幅画上拍后，这里会列出公开报价和成交结果。
        </li>
      )}
      {game.history
        .slice()
        .reverse()
        .map((entry) => (
          <li
            key={entry.id}
            data-sale={entry.verb === 'sale'}
            data-verb={entry.verb}
          >
            {entry.verb === 'sale' ? (
              <Sale entry={entry} />
            ) : (
              <div>
                {entry.actor && (
                  <span className="ma-bidder">
                    <Seat id={entry.actor} full />
                  </span>
                )}
                <span>
                  {(entry.verb === 'bid' || entry.verb === 'set-price') &&
                  entry.amount !== null ? (
                    <>
                      {entry.verb === 'bid' ? '出价' : '定价'}{' '}
                      <Cash>{entry.amount}</Cash>
                    </>
                  ) : entry.verb === 'pass' &&
                    entry.text === '确认当前价不加价。' ? (
                    '本次不加价。'
                  ) : (
                    entry.text
                  )}
                </span>
              </div>
            )}
            {entry.cards.length > 0 && (
              <div className="ma-samples">
                {entry.cards.length === 2 && <AuctionBadge kind="double" />}
                <AuctionBadge kind={entry.cards.at(-1)!.auctionKind} />
                {entry.cards.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => open(card)}
                    aria-label={'查看 ' + cardName(card)}
                  >
                    <Print card={card} />
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
    </ol>
  );
}

function Gallery({ seat }: { seat?: string }) {
  const { game, view } = useMuseum();
  return (
    <>
      {(seat ? [seat] : game.seatOrder).map((id) => {
        const person = view.seats.find((s) => s.id === id)!;
        const works = owned(game, id);
        return (
          <section className="ma-alcove" key={id}>
            <h3>
              <Seat id={id} full />
              <span>
                {person.controller === 'bot'
                  ? '电脑'
                  : person.online
                    ? '在线'
                    : '离线'}
              </span>
              <span>
                手牌{' '}
                <bdi data-table-cue="value">{game.players[id]!.handCount}</bdi>
              </span>
              <span>
                {game.roundResult ? '本轮收藏' : '馆藏'}{' '}
                <bdi data-table-cue="value">{works.length}</bdi>
              </span>
              {game.roundResult && (
                <span>
                  收入 <Cash>+{game.roundResult.income[id]}</Cash>
                </span>
              )}
              {game.finalCash && (
                <span>
                  终局现金 <Cash>{game.finalCash[id]}</Cash>
                </span>
              )}
            </h3>
            <Works cards={works} />
          </section>
        );
      })}
    </>
  );
}

function Title({ sheet }: { sheet: Sheet }) {
  if (typeof sheet === 'string')
    return {
      market: '画家行情',
      collections: '各席馆藏',
      record: '拍卖记录',
      hand: '我的手牌',
    }[sheet];
  return 'seat' in sheet ? (
    <>
      <Seat id={sheet.seat} /> 馆藏
    </>
  ) : (
    cardName(sheet)
  );
}

function Content({ sheet }: { sheet: Sheet }) {
  const { game } = useMuseum();
  if (sheet === 'market') return <Market />;
  if (sheet === 'record') return <RecordBook />;
  if (sheet === 'collections') return <Gallery />;
  if (sheet === 'hand')
    return game.self?.hand.length ? (
      <Works cards={game.self.hand} />
    ) : (
      <p>手牌已空，仍可参加竞拍。</p>
    );
  if ('seat' in sheet) return <Gallery seat={sheet.seat} />;
  return <Study key={sheet.id} sheet={sheet} />;
}

const bound = (n: number) => Math.min(50, Math.max(-50, n));
function Study({ sheet }: { sheet: CardFace }) {
  const { game } = useMuseum();
  const artist = currentArt(game, sheet.artistId);
  const [near, zoom] = useState(false);
  const [pan, move] = useState({ x: 0, y: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const tap = useRef<{ id: number; x: number; y: number } | null>(null);
  const handled = useRef(false);
  const touch = useRef<{
    id: number;
    x: number;
    y: number;
    size: number;
    start: typeof pan;
  } | null>(null);
  function drop() {
    touch.current = null;
  }
  function toggle() {
    drop();
    move({ x: 0, y: 0 });
    zoom(!near);
    if (!near) stage.current?.focus({ preventScroll: true });
  }
  return (
    <figure className="ma-study">
      <div
        className="ma-detail"
        role="group"
        tabIndex={-1}
        ref={stage}
        data-zoom={near}
        aria-label={near ? '已放大，可拖动或用方向键移动' : '画作全图'}
        onKeyDown={(e) => {
          if (!near) return;
          const dx =
            e.key === 'ArrowRight' ? -10 : e.key === 'ArrowLeft' ? 10 : 0;
          const dy = e.key === 'ArrowDown' ? -10 : e.key === 'ArrowUp' ? 10 : 0;
          if (!dx && !dy) return;
          e.preventDefault();
          move((pos) => ({ x: bound(pos.x + dx), y: bound(pos.y + dy) }));
        }}
        onPointerDown={(e) => {
          if (!near || !e.isPrimary || e.button !== 0) return;
          const size = e.currentTarget.getBoundingClientRect().width;
          if (!size) return;
          touch.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            size,
            start: pan,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const t = touch.current;
          if (!near || t?.id !== e.pointerId) return;
          move({
            x: bound(t.start.x + ((e.clientX - t.x) * 100) / t.size),
            y: bound(t.start.y + ((e.clientY - t.y) * 100) / t.size),
          });
        }}
        onPointerUp={drop}
        onLostPointerCapture={drop}
        onPointerCancel={drop}
      >
        <div
          style={{
            transform: near
              ? 'translate(' + pan.x + '%,' + pan.y + '%) scale(2)'
              : 'none',
          }}
        >
          <Print card={sheet} />
        </div>
      </div>
      <figcaption>
        <AuctionBadge kind={sheet.auctionKind} /> <Painter id={artist.id} />{' '}
        上拍 {artist.playedCount} 幅 {game.roundResult ? '兑付' : '暂估'}{' '}
        <Cash>{artist.currentValue}</Cash> / 幅<br />
        <button
          type="button"
          className="ma-loupe"
          aria-pressed={near}
          onPointerDown={(e) => {
            if (!e.isPrimary) return;
            handled.current = false;
            tap.current =
              e.pointerType === 'touch'
                ? { id: e.pointerId, x: e.clientX, y: e.clientY }
                : null;
          }}
          onPointerCancel={() => {
            tap.current = null;
          }}
          onPointerUp={(e) => {
            // After panning, a touch can end on the button without the
            // browser synthesizing a click. Count the same tap only once.
            const start = tap.current;
            if (start?.id !== e.pointerId) return;
            tap.current = null;
            const r = e.currentTarget.getBoundingClientRect();
            if (
              Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10 ||
              e.clientX < r.left ||
              e.clientX > r.right ||
              e.clientY < r.top ||
              e.clientY > r.bottom
            )
              return;
            handled.current = true;
            toggle();
          }}
          onClick={(e) => {
            if (!handled.current || e.detail === 0) toggle();
            handled.current = false;
          }}
        >
          <svg
            viewBox="0 0 22 22"
            width="21"
            height="21"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="9" cy="9" r="7" />
            <path d="M14 14L20 20M5 9H13" />
            {!near && <path d="M9 5V13" />}
          </svg>
          {near ? '看全图' : '放大画作'}
        </button>
        <small>TableMax 原创演绎</small>
      </figcaption>
    </figure>
  );
}

export function CabinetSheet({
  sheet,
  back,
  nested,
}: {
  sheet: Sheet;
  back: () => void;
  nested: boolean;
}) {
  const titleId = useId();
  const root = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const previous = document.activeElement;
    close.current?.focus({ preventScroll: true });
    // Let React remove inert from the underlying folio before returning focus.
    return () =>
      queueMicrotask(() => {
        if (previous instanceof HTMLElement && previous.isConnected)
          previous.focus({ preventScroll: true });
      });
  }, []);
  const sorting =
    sheet === 'hand' ||
    sheet === 'collections' ||
    (typeof sheet === 'object' && 'seat' in sheet);
  return (
    <div
      className="ma-dimmer"
      onClick={(e) => {
        if (e.target === e.currentTarget) back();
      }}
    >
      <div
        ref={root}
        role="dialog"
        aria-modal="true"
        className="ma-ledger"
        aria-labelledby={titleId}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            back();
          }
          if (e.key === 'Tab') {
            const controls = root.current!.querySelectorAll<HTMLElement>(
              'button, select, [tabindex="0"]',
            );
            const first = controls[0],
              last = controls[controls.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            }
            if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <header>
          <h2 id={titleId}>
            <Title sheet={sheet} />
          </h2>
          {sorting && <OrderPicker />}
          <button type="button" ref={close} onClick={back}>
            {nested ? '返回' : '关闭'}
          </button>
        </header>
        <div tabIndex={0} className="ma-page">
          <Content sheet={sheet} />
        </div>
      </div>
    </div>
  );
}

export function Settle() {
  const { view, game, open, finished, locked, replay, send, light } =
    useMuseum();
  const result = game.roundResult!;
  const next = view.lifecycleActions.find(
    (a) => (a as { type: string }).type === 'next-round',
  );
  const seats = game.seatOrder.slice();
  const exhibition = [
    ...Object.values(result.paintings).flat(),
    ...game.latest!.cards,
  ];
  if (game.finalCash)
    seats.sort((a, b) => game.finalCash![b]! - game.finalCash![a]!);
  return (
    <div className="ma-settle">
      <div className="ma-hall ma-closing" data-private="yes">
        <Room light={light} exhibit={'round' + result.round} />
        <div className="ma-portals" data-pair={game.latest!.cards.length > 1}>
          {game.latest!.cards.map((card) => (
            <button
              data-portal=""
              key={card.id}
              type="button"
              onClick={() => open(card)}
              aria-label={cardName(card) + ' 未成交'}
            >
              <Print card={card} />
            </button>
          ))}
        </div>
        <div className="ma-label">
          <strong>
            {result.reason === 'exhausted' ? '最后一组流拍' : '第五幅封馆'}
          </strong>
          <div>{game.latest!.cards.length} 幅未成交</div>
        </div>
      </div>
      <div className="ma-awards">
        <h2>{finished ? '终局拍卖榜' : '第 ' + result.round + ' 轮收入'}</h2>
        <div className="ma-ranks">
          {result.ranking.slice(0, 3).map((id) => {
            const example = exhibition.find((card) => card.artistId === id);
            return (
              <span key={id} data-rank={id}>
                {example && (
                  <button
                    type="button"
                    aria-label={cardName(example)}
                    onClick={() => open(example)}
                  >
                    <Print card={example} />
                  </button>
                )}
                <Painter id={id} short />
                <i className="ma-rate">
                  <Cash>{result.values[id]}</Cash> / 幅
                </i>
              </span>
            );
          })}
        </div>
        <div className="ma-receipts" tabIndex={0}>
          {seats.map((id) => (
            <button
              type="button"
              data-buyer={id}
              data-victor={game.winners.includes(id)}
              key={id}
              onClick={() => open({ seat: id })}
            >
              <Seat id={id} full />
              <span className="ma-set">
                {result.paintings[id]!.slice(-4).map((card) => (
                  <Print key={card.id} card={card} />
                ))}
              </span>
              <span>
                {game.winners.includes(id)
                  ? '获胜'
                  : result.paintings[id]!.length + ' 幅'}
              </span>
              <span data-payout={result.income[id]}>
                收入 <Cash>+{result.income[id]}</Cash>
              </span>
              {game.finalCash && (
                <strong>
                  终局现金 <Cash>{game.finalCash[id]}</Cash>
                </strong>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="ma-next">
        {finished ? (
          replay ? (
            <button
              disabled={locked}
              className="ma-go"
              type="button"
              onClick={replay}
            >
              再来一局
            </button>
          ) : (
            <strong>本局结束</strong>
          )
        ) : next ? (
          <button
            type="button"
            disabled={locked}
            className="ma-go"
            onClick={() => send({ type: 'next-round' })}
          >
            开始第 {result.round + 1} 轮
          </button>
        ) : (
          <strong>等待房主开启下一轮</strong>
        )}
      </div>
    </div>
  );
}
