import { Cash, AuctionBadge, Banknotes } from '../ui/Notation';
import { bindPress } from '@tablemax/web-host';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { Action, CardFace } from '../ui/view';
import { closingOffer } from '../ui/market-value';
import { AuctionMark } from '../ui/painting-display';
import { useMuseum } from './cabinet';
import {
  amountKind,
  currentArt,
  matchPrice,
  movePrice,
  type Lot,
  type Money,
} from './catalogue';
import { OrderPicker, Seat, Works } from './Pieces';

function FooterAction({
  action,
  label,
  primary = false,
}: {
  action: Action | undefined;
  label: React.ReactNode;
  primary?: boolean;
}) {
  const { locked, send } = useMuseum();
  return (
    <button
      type="button"
      className={primary ? 'ma-go' : 'ma-pass'}
      onPointerDown={bindPress}
      disabled={locked || !action}
      onClick={() => action && send(action)}
    >
      {label}
    </button>
  );
}

export function OfferRack({
  selected,
  choose,
}: {
  selected: CardFace | undefined;
  choose: (card: CardFace | undefined) => void;
}) {
  const { game, legal, locked } = useMuseum();
  const pair = game.phase === 'double';
  const rack = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const area = rack.current;
    if (!area || !selected) return;
    const target = area.querySelector<HTMLButtonElement>('[aria-pressed=true]');
    if (!target) return;
    const reveal = () => {
      const boundary = area.getBoundingClientRect(),
        item = target.getBoundingClientRect();
      if (item.bottom > boundary.bottom)
        area.scrollTop +=
          target.offsetHeight +
          target.offsetTop -
          area.scrollTop -
          area.clientHeight +
          5;
      if (item.top < boundary.top) area.scrollTop = target.offsetTop - 5;
    };
    const watcher = new ResizeObserver(reveal);
    watcher.observe(area);
    watcher.observe(target);
    reveal();
    return () => watcher.disconnect();
  }, [selected]);
  const cards = game.self!.hand.filter((card) =>
    legal.some((a) => 'cardId' in a && a.cardId === card.id),
  );
  const send = selected
    ? legal.find((a) => 'cardId' in a && a.cardId === selected.id)
    : undefined;
  const skip = legal.find((a) => a.type === 'decline-double');
  const close = selected && closingOffer(game, selected.artistId);
  return (
    <div className="ma-rack">
      <header>
        <strong>{pair ? '同画家补画' : '选一幅上拍'}</strong>
        {cards.length > 1 && <OrderPicker />}
      </header>
      <div className="ma-scrollworks" ref={rack} tabIndex={0}>
        {cards.length ? (
          <Works
            cards={cards}
            choose={(card) => choose(selected === card ? undefined : card)}
            chosen={selected?.id}
            paired={pair && !locked}
          />
        ) : (
          <p>没有可补的同画家作品。</p>
        )}
      </div>
      {(pair || selected) && (
        <div className="ma-decide">
          {pair ? (
            <FooterAction label="不补画" action={skip} />
          ) : (
            <button
              type="button"
              className="ma-pass"
              onClick={() => choose(undefined)}
            >
              取消
            </button>
          )}
          {selected && (
            <FooterAction
              primary
              label={
                close ? (
                  '确认封馆'
                ) : (
                  <>
                    {pair ? '补画' : '上拍'}{' '}
                    <AuctionBadge kind={selected.auctionKind} />
                  </>
                )
              }
              action={send}
            />
          )}
        </div>
      )}
    </div>
  );
}

export function Forecast({ card }: { card: CardFace }) {
  const { game } = useMuseum();
  const artist = currentArt(game, card.artistId);
  const closing = closingOffer(game, artist.id);
  return (
    <span className="ma-forecast">
      {closing ? (
        <strong>
          {closing}，{game.auction ? '两幅' : ''}不成交
        </strong>
      ) : game.auction ? (
        <strong>补画后由你主持双重拍卖</strong>
      ) : (
        <span>上拍后 {artist.playedCount + 1} 幅</span>
      )}
    </span>
  );
}

function Price({ lot }: { lot: Lot }) {
  const { game } = useMuseum();
  switch (lot.kind) {
    case 'sealed':
      return (
        <>
          已提交 {lot.submitted.length} / {game.seatOrder.length}
        </>
      );
    case 'double':
      return (
        <>
          请<Seat id={lot.actingSeats[0]!} />
          补画
        </>
      );
    case 'fixed':
      return lot.fixedPrice === null ? (
        <>
          请<Seat id={lot.seller} />
          定价
        </>
      ) : (
        <>
          <AuctionBadge kind="fixed" />{' '}
          <b>
            <Cash>{lot.fixedPrice}</Cash>
          </b>
        </>
      );
    default:
      return lot.highBidder ? (
        <>
          <Seat id={lot.highBidder} />
          出价{' '}
          <b>
            <Cash>{lot.currentBid}</Cash>
          </b>
        </>
      ) : (
        <>无人出价</>
      );
  }
}

function Device({ lot }: { lot: Lot }) {
  const { game } = useMuseum();
  if (lot.kind === 'sealed')
    return (
      <div className="ma-letters">
        {game.seatOrder.map((id) => (
          <span
            key={id}
            data-instrument={lot.submitted.includes(id) ? 'sealed' : 'letter'}
            data-sealed={lot.submitted.includes(id)}
          >
            <Seat id={id} />
          </span>
        ))}
      </div>
    );
  if (lot.kind === 'once')
    return (
      <div className="ma-clock" data-instrument="clock">
        {game.seatOrder.map((id, index) => {
          const theta =
            ((index - game.seatOrder.indexOf(lot.seller)) * 2 * Math.PI) /
            game.seatOrder.length;
          return (
            <span
              key={id}
              data-now={lot.actingSeats.includes(id)}
              style={{
                left: 50 + 42 * Math.sin(theta) + '%',
                top: 50 - 42 * Math.cos(theta) + '%',
              }}
            >
              <Seat id={id} />
            </span>
          );
        })}
        <b>↻</b>
      </div>
    );
  if (lot.kind === 'open')
    return (
      <div className="ma-stair" data-instrument="stairs">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} style={{ height: 18 + i * 18 + '%' }} />
        ))}
        <AuctionMark kind="open" />
      </div>
    );
  return (
    <div className="ma-icon" data-instrument={lot.kind}>
      <AuctionMark kind={lot.kind} />
    </div>
  );
}

function Detail({ lot }: { lot: Lot }) {
  switch (lot.kind) {
    case 'open':
      return (
        <>
          有人加价后，其他人<bdi data-table-cue="turn">可再出价</bdi>
        </>
      );
    case 'sealed':
      return (
        <>
          <bdi data-table-cue="limit">全员提交</bdi>后同时揭晓
        </>
      );
    case 'fixed':
      return (
        <>
          无人买入，拍卖师<bdi data-table-cue="limit">须自购</bdi>
        </>
      );
    case 'once':
      return (
        <>
          <bdi data-table-cue="value">每人一次</bdi>，拍卖师最后出价
        </>
      );
    case 'double':
      return (
        <>
          <bdi data-table-cue="turn">补画者</bdi>担任拍卖师
        </>
      );
  }
}

export function Watching({ lot }: { lot: Lot }) {
  const { game } = useMuseum();
  const self = game.self;
  const submitted = self && lot.kind === 'sealed' && self.sealedBid !== null;
  const passed = !!self && lot.passes.includes(self.seatId);
  return (
    <div className="ma-apparatus" data-kind={lot.kind}>
      <Device lot={lot} />
      <div className="ma-inlay">
        <strong>
          <Price lot={lot} />
        </strong>
        {submitted ? (
          <strong className="ma-personal">
            {self.sealedBid ? (
              <>
                我的暗标 <Cash>{self.sealedBid}</Cash>
              </>
            ) : (
              '我不投标'
            )}
          </strong>
        ) : (
          passed && (
            <strong>{lot.kind === 'open' ? '你已不加价' : '你已放弃'}</strong>
          )
        )}
        <span>
          <Detail lot={lot} />
        </span>
      </div>
    </div>
  );
}

function Raise({ lot, amounts }: { lot: Lot; amounts: Money[] }) {
  const { locked, legal, send } = useMuseum();
  const min = amounts[0]!.amount,
    max = amounts.at(-1)!.amount;
  const helpId = useId();
  const [raw, edit] = useState(String(min));
  const chosen = matchPrice(amounts, raw);
  const bump = (step: number) => edit(String(movePrice(raw, step, min, max)));
  const sealed = lot.kind === 'sealed',
    fixed = lot.kind === 'fixed';
  const label = sealed ? '暗标金额' : fixed ? '一口价金额' : '出价金额';
  const primary = sealed
    ? '投暗标'
    : fixed
      ? '定价'
      : lot.kind === 'once'
        ? '报价'
        : '出价';
  const pass = sealed
    ? amounts.find((a) => a.amount === 0)
    : legal.find((a) => a.type === 'pass');
  return (
    <>
      <div className="ma-dial">
        <div className="ma-types">
          <button
            type="button"
            aria-label="填入最低价"
            onClick={() => edit(String(min))}
          >
            最低
          </button>
          <button
            type="button"
            aria-label="减少 1"
            disabled={chosen?.amount === min}
            onClick={() => bump(-1)}
          >
            −
          </button>
          <span className="ma-money-input">
            <Banknotes />
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              value={raw}
              aria-describedby={helpId}
              aria-invalid={!chosen}
              aria-label={label}
              onFocus={(e) => e.target.select()}
              onChange={(e) => edit(e.target.value)}
            />
          </span>
          <button
            type="button"
            aria-label="增加 1"
            disabled={chosen?.amount === max}
            onClick={() => bump(1)}
          >
            ＋
          </button>
          <button
            type="button"
            aria-label="增加 5"
            disabled={chosen?.amount === max}
            onClick={() => bump(5)}
          >
            +5
          </button>
        </div>
        <input
          aria-label="滑动调价"
          className="ma-range"
          type="range"
          min={min}
          max={max}
          disabled={min === max}
          step="1"
          value={chosen?.amount ?? min}
          onChange={(e) => edit(e.target.value)}
        />
      </div>
      <div
        className="ma-consequence"
        data-invalid={!chosen}
        id={helpId}
        aria-live="polite"
      >
        {chosen ? (
          sealed && chosen.amount === 0 ? (
            <>
              出 <Cash>0</Cash> 请点「不投标」
            </>
          ) : null
        ) : /^\d+$/.test(raw) && Number(raw) < min ? (
          <>
            至少出 <Cash>{min}</Cash>，点「最低」跟价
          </>
        ) : (
          <>
            填{' '}
            <Cash>
              {min} 至 {max}
            </Cash>{' '}
            的整数
          </>
        )}
      </div>
      <div
        className="ma-decide"
        key={lot.kind === 'open' ? lot.currentBid : undefined}
      >
        {!fixed && (
          <FooterAction
            label={sealed ? '不投标' : lot.kind === 'open' ? '不加价' : '放弃'}
            action={pass}
          />
        )}
        <button
          className="ma-go"
          type="button"
          disabled={locked || !chosen || (sealed && chosen.amount === 0)}
          onClick={() => chosen && send(chosen)}
          onPointerDown={bindPress}
          data-bid={lot.kind}
        >
          {primary}
        </button>
      </div>
    </>
  );
}

export function BidDesk({ lot }: { lot: Lot }) {
  const { legal, game } = useMuseum();
  const amounts = legal.filter(amountKind);
  const buy = legal.find((a) => a.type === 'buy');
  const title =
    lot.kind === 'sealed'
      ? '投标后不能改'
      : lot.kind === 'fixed' && lot.fixedPrice === null
        ? '无人买须自购'
        : lot.kind === 'once'
          ? '每人报价一次'
          : null;
  return (
    <div className="ma-bid" data-kind={lot.kind}>
      <div className="ma-instrument">
        <div className="ma-post">
          <strong>
            <Price lot={lot} />
          </strong>
          {title ? (
            <span>
              <bdi data-table-cue={lot.kind === 'once' ? 'value' : 'limit'}>
                {title}
              </bdi>
            </span>
          ) : (
            <span className="ma-recipient">
              {game.self?.seatId === lot.seller ? (
                '自购付银行'
              ) : (
                <>
                  付给
                  <Seat id={lot.seller} />
                </>
              )}
            </span>
          )}
        </div>
        {amounts.length ? (
          <Raise lot={lot} amounts={amounts} />
        ) : (
          <>
            <div className="ma-consequence">
              {buy ? null : (
                <>
                  现金 <Cash>{game.self!.cash}</Cash>，不足以
                  {lot.kind === 'fixed' ? '买入' : '加价'}
                </>
              )}
            </div>
            <div
              className="ma-decide"
              key={lot.kind === 'open' ? lot.currentBid : undefined}
            >
              <FooterAction
                label={lot.kind === 'open' ? '不加价' : '放弃'}
                action={legal.find((a) => a.type === 'pass')}
              />
              {buy && <FooterAction label="买入" action={buy} primary />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
