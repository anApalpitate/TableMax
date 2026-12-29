import { TableValue } from '@tablemax/web-host';
import { useId, useLayoutEffect, useRef } from 'react';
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
import type { ModernArtLog } from '../ui/view';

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
                  {row.history.slice(0, game.round - 1).join(' + ') || '—'}
                </span>
                <span>+{increment}</span>
              </>
            )}
            <strong>
              <TableValue kind="coin">{row.currentValue}</TableValue>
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
          <TableValue kind="coin">{entry.sealedBids![id]}</TableValue>
        </span>
      ))}
    </span>
  );
}

export function Sale({ entry }: { entry: ModernArtLog }) {
  const receiver = salePayee(entry.actor, entry.winner);
  return (
    <div className="ma-sale" data-sale={entry.id}>
      <div>
        <Seat id={entry.winner!} />
        {entry.amount ? (
          <>
            以 <TableValue kind="coin">{entry.amount}</TableValue> 入藏，付给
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
                      <TableValue kind="coin">{entry.amount}</TableValue>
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
              <span>手牌 {game.players[id]!.handCount}</span>
              <span>
                {game.roundResult ? '本轮收藏' : '馆藏'} {works.length}
              </span>
              {game.roundResult && (
                <span>收入 +{game.roundResult.income[id]}</span>
              )}
              {game.finalCash && (
                <span>
                  终局现金{' '}
                  <TableValue kind="coin">{game.finalCash[id]}</TableValue>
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
  const artist = currentArt(game, sheet.artistId);
  return (
    <figure className="ma-study">
      <Print card={sheet} />
      <figcaption>
        <Painter id={artist.id} /> 上拍 {artist.playedCount} 幅{' '}
        {game.roundResult ? '兑付' : '暂估'}{' '}
        <TableValue kind="coin">{artist.currentValue}</TableValue> / 幅<br />
        TableMax 原创演绎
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
              <span key={id}>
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
                  <TableValue kind="coin">{result.values[id]}</TableValue> / 幅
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
                收入 <TableValue kind="coin">+{result.income[id]}</TableValue>
              </span>
              {game.finalCash && (
                <strong>
                  现金 <TableValue kind="coin">{game.finalCash[id]}</TableValue>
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
