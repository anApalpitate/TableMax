import { LobbyButton, MenuIcon } from '@tablemax/web-host';
import { useLayoutEffect, useRef, useState } from 'react';
import type { PokemonView } from './field';
import { describe, slots } from './field';
import { Stars, Tile } from './Pieces';
import { AbilityInfo } from './AbilityInfo';

type Seat = {
  id: string;
  number: number;
  name: string;
  avatar?: string | undefined;
  mine: boolean;
  active: boolean;
  status: string;
  wins: number;
  cards: PokemonView['boards'][string];
  total?: number | undefined;
};

/** Only publicly visible seat summaries and card faces reach this screen. */
export function WholeTable({
  seats,
  round,
  title,
  ready,
  reducedMotion,
  onBack,
  menu,
  reading,
  onRead,
}: {
  seats: Seat[];
  round: number;
  title: string;
  ready: boolean;
  reducedMotion: boolean;
  onBack: () => void;
  menu: () => void;
  reading: boolean;
  onRead: (tab: 'piles' | 'events', opener: HTMLButtonElement) => void;
}) {
  const [selected, select] = useState<string>();
  const back = useRef<HTMLButtonElement>(null);
  const switches = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLElement>(null);
  const active = seats.find((seat) => seat.id === selected);
  useLayoutEffect(() => back.current?.focus({ preventScroll: true }), []);

  function showSeat(id: string | undefined) {
    const previousSeat = switches.current?.querySelector<HTMLButtonElement>(
      '[aria-pressed="true"]',
    );
    select(id);
    requestAnimationFrame(() => {
      if (id) details.current?.focus({ preventScroll: true });
      else previousSeat?.focus({ preventScroll: true });
    });
  }

  return (
    <section
      className="pk-whole"
      aria-label="实时全桌"
      inert={reading}
      data-pk-view="whole"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        if (active) showSeat(undefined);
        else onBack();
      }}
    >
      <header className="pk-whole-head">
        <LobbyButton />
        <button
          type="button"
          className="pk-quick"
          aria-label="设置"
          title="设置"
          onClick={menu}
        >
          <MenuIcon />
        </button>
        <div>
          <strong>全桌</strong>
          <span>第 {round} 局</span>
        </div>
        <span className="pk-whole-phase">{title}</span>
        <button
          type="button"
          className="pk-quick"
          aria-label="记录"
          title="记录"
          onClick={(e) => onRead('events', e.currentTarget)}
        >
          <svg viewBox="0 0 24 24" className="pk-tool-mark" aria-hidden="true">
            <rect x="6" y="3" width="14" height="18" rx="2" />
            <path d="M4 7h4m-4 5h4m-4 5h4m3-9h6m-6 4h6m-6 4h4" />
          </svg>
        </button>
        <button
          type="button"
          className="pk-whole-piles"
          onClick={(e) => onRead('piles', e.currentTarget)}
        >
          牌堆
        </button>
        <button
          ref={back}
          type="button"
          className="pk-whole-return"
          onClick={onBack}
          data-ready={ready}
          data-pulse={ready && !reducedMotion}
          aria-label={ready ? '轮到你，返回操作' : '返回个人视角'}
        >
          <span aria-hidden="true">↶</span>
          {ready ? <strong role="status">轮到你</strong> : '我的场地'}
        </button>
      </header>
      <div className="pk-whole-body">
        <div
          ref={switches}
          className="pk-whole-seats"
          data-detail={!!active}
          style={{
            gridTemplateRows:
              'repeat(' + Math.ceil(seats.length / (active ? 2 : 3)) + ',auto)',
          }}
        >
          {seats.map((seat) => (
            <button
              type="button"
              className="pk-whole-seat"
              aria-pressed={seat.id === selected}
              aria-label={'查看' + seat.name + '的公开场地'}
              data-acting={seat.active}
              data-pk-seat={seat.number}
              key={seat.id}
              onClick={() => showSeat(seat.id)}
            >
              <span className="pk-whole-seat-head">
                <span className="pk-whole-avatar">
                  {seat.avatar && <img alt="" src={seat.avatar} />}
                  <b>{seat.number}</b>
                </span>
                <strong data-player-name>{seat.mine ? '你' : seat.name}</strong>
                <Stars count={seat.wins} />
              </span>
              <span className="pk-whole-status">{seat.status}</span>
              <span
                className="pk-whole-mini"
                aria-label={seat.name + '的公开牌位'}
              >
                {seat.cards.map(({ card }, i) => (
                  <span
                    key={i}
                    className="pk-mini-slot"
                    data-face={!!card}
                    role="img"
                    aria-label={slots[i] + ' ' + describe(card)}
                  >
                    <Tile face={card} />
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>
        {active && (
          <article
            className="pk-whole-detail"
            ref={details}
            tabIndex={-1}
            aria-label={active.name + '的公开场地'}
          >
            <div className="pk-whole-detail-head">
              <h2>
                <bdi data-player-name>{active.name}</bdi>的场地
              </h2>
              {active.total !== undefined && <span>{active.total} 分</span>}
              <button
                type="button"
                title="关闭场地明细"
                aria-label="关闭场地明细"
                onClick={() => showSeat(undefined)}
              >
                ×
              </button>
            </div>
            <div className="pk-whole-cards">
              {active.cards.map(({ card }, i) => (
                <span
                  key={i}
                  className="pk-detail-slot"
                  role="group"
                  aria-label={slots[i] + ' ' + describe(card)}
                  title={describe(card)}
                  data-face={!!card}
                >
                  <Tile face={card} large />
                  <AbilityInfo key={card?.categoryId} face={card} />
                </span>
              ))}
            </div>
          </article>
        )}
      </div>
    </section>
  );
}
