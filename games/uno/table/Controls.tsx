import {
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { LobbyButton, MenuIcon, type TableProps } from '@tablemax/web-host';
import { COLORS, type Action, type Card } from '../types';
import { COLOR_LABELS } from '../data/catalog';
import { markerPositions, type Driver, type Drag } from './circuit';
import { type Box } from './layout';
import { type Position, describe } from './decisions';
import { glyph, paint, seatInk, symbols } from './paint';

export type Page = 'seats' | 'history' | 'proof';
export interface Controls {
  d: Driver;
  t: Position;
  p: TableProps;
  start: number;
  key: string;
  ordered: Card[];
  locked: boolean;
  wait: number;
  open(page: Page): void;
  submit(action: Action | undefined): void;
  choose(id: string): void;
  page(first: number, focus?: number): void;
  arrangeto(id: string, delta: number): void;
  sort(): void;
  focus(id: string): void;
  drag(d: Drag | null): void;
}

const at = (x: number, y: number, w?: number, h?: number): CSSProperties => ({
  left: x,
  top: y,
  width: w,
  height: h,
});
const hit = (b: Box) => at(b.x, b.y, Math.max(44, b.w), Math.max(44, b.h));
const idStyle = (index: number) => ({ backgroundColor: seatInk(index) });
export function Paper({ card }: { card: Card | null }) {
  return (
    <span
      className="u8-paper"
      style={card?.color ? { backgroundColor: paint[card.color] } : undefined}
    >
      {card ? glyph(card) : '◆'}
    </span>
  );
}
export function DriverFlag({ t, id }: { t: Position; id: string }) {
  const n = t.g.seatOrder.indexOf(id);
  const face = t.portrait(id);
  return (
    <span className="u8-driver" style={idStyle(n)}>
      {face && <img src={face} alt="" />}
      {n + 1}
    </span>
  );
}
export function Hood({ ctx }: { ctx: Controls }) {
  const {
      d: { g, f },
      t,
      p,
      open,
    } = ctx,
    holder = g.turnSeat ?? g.results.at(-1)?.winner;
  return (
    <header className="u8-hood" style={{ height: f.bar }}>
      <LobbyButton />
      <button
        type="button"
        aria-label="游戏菜单"
        title="游戏菜单"
        onClick={p.menu}
      >
        <MenuIcon />
      </button>
      <button
        onClick={() => open('seats')}
        aria-label="查看席位和比分"
        className="u8-number"
      >
        第 {g.roundNumber} 局
      </button>
      <div className="u8-headline">
        {holder && <DriverFlag t={t} id={holder} />}
        <b data-table-hint={t.status}>
          {f.w < 740 &&
          !t.myTurn &&
          g.phase === 'playing' &&
          t.status.length > 6
            ? t.instruction
            : t.status}
        </b>
      </div>
      <button
        className="u8-flow"
        aria-label="座次与行牌方向"
        onClick={() => open('seats')}
      >
        <b aria-hidden="true">{g.direction === 1 ? '↻' : '↺'}</b>
        {g.direction === 1 ? '顺时针' : '逆时针'}
      </button>
      <button
        type="button"
        onClick={() => open('history')}
        className="u8-words"
        aria-label="本局记录"
      >
        <svg
          width="25"
          height="25"
          aria-hidden="true"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
        >
          <path d="M5 22V3m0 1 7-2 7 2v11l-7-2-7 2" />
          <path
            fill="currentColor"
            stroke="none"
            d="M6 5h4v4H6zm4 4h4v4h-4zm4-4h4v4h-4Z"
          />
        </svg>
        <span>记录</span>
      </button>
    </header>
  );
}
export function PublicTrack({ ctx }: { ctx: Controls }) {
  const {
    t,
    d: { f, g },
    open,
  } = ctx;
  const slots = markerPositions(f);
  return (
    <>
      {g.seatOrder.map((id, i) => {
        const seat = g.players[id]!,
          p = slots[i]!;
        const top = p.dy < -0.15;
        const y = top
          ? Math.max(f.bar + 27, p.y - 0.129 * f.inner)
          : Math.min(f.h - Math.max(29, 0.048 * f.h), p.y + 0.085 * f.inner);
        return (
          <button
            key={id}
            onClick={() => open('seats')}
            className="u8-float u8-marker"
            data-table-hint={t.name(id)}
            data-lower={!top}
            data-active={id === g.turnSeat}
            style={at(p.x, y)}
          >
            <DriverFlag t={t} id={id} />
            <strong>{t.name(id)}</strong>
            <span>{seat.handCount} 张</span>
            <span className="u8-total">{seat.score} 分</span>
            {seat.uno ? (
              <b className="u8-shout">UNO!</b>
            ) : g.unoWindow?.seatId === id ? (
              <b className="u8-shout">漏喊</b>
            ) : null}
          </button>
        );
      })}
      <div className="u8-float u8-object" style={hit(f.draw)}>
        <Paper card={null} />
      </div>
      <div className="u8-float u8-object" style={hit(f.topCard)}>
        <Paper card={g.topCard} />
      </div>
      <div
        className="u8-float u8-signal"
        style={at(f.draw.x, f.draw.y + f.draw.h * 0.67)}
      >
        牌库 {g.drawCount}
      </div>
      <div
        className="u8-float u8-signal"
        style={at(f.topCard.x, f.topCard.y + f.topCard.h * 0.67)}
      >
        {g.activeColor && (
          <i style={{ color: paint[g.activeColor] }}>
            {symbols[g.activeColor]}
          </i>
        )}
        {g.activeColor ? '跟' + COLOR_LABELS[g.activeColor] + '色' : '待选色'}
      </div>
      {t.cost > 0 && (
        <div className="u8-float u8-levy" style={at(f.w * 0.72, f.desk.y)}>
          累计补 <b>{t.cost}</b> 张
        </div>
      )}
      <button
        className="u8-float u8-news"
        onClick={() => open('history')}
        style={at(f.w * 0.5, f.h - Math.max(27, f.inner * 0.045))}
      >
        {t.raw || '已经发牌'}
      </button>
    </>
  );
}

export function Dial({ ctx }: { ctx: Controls }) {
  const {
    t,
    d: { g, f, picked },
    choose,
    submit,
    locked,
    focus,
  } = ctx;
  const selected = t.self?.hand.find((c) => c.id === picked);
  const prior = g.activeColor;
  const same = !!prior && t.self?.hand.some((c) => c.color === prior);
  const bluff = same && selected?.kind === 'wild-draw-four';
  return (
    <div className="u8-dial" role="group" aria-label="选择跟随颜色">
      <div
        className="u8-float u8-dial-left"
        style={at(f.w * 0.173, f.bar + f.inner * 0.776)}
      >
        <strong>
          {selected ? '预选 ' + describe(selected) : '选择起始颜色'}
        </strong>
        {selected && (
          <button
            className="u8-plain"
            data-u="cancel"
            disabled={locked}
            onClick={() => choose('')}
          >
            放回手牌
          </button>
        )}
      </div>
      <div
        className="u8-float u8-object"
        style={at(f.pivot.x, f.pivot.y, f.dial * 0.48, f.dial * 0.66)}
      >
        <Paper card={g.topCard} />
      </div>
      {COLORS.map((color, i) => {
        const a = t.actions.find((o) =>
          picked
            ? o.type === 'play' && o.cardId === picked && o.color === color
            : o.type === 'choose-color' && o.color === color,
        );
        return (
          <button
            key={color}
            data-u={'color-' + color}
            className="u8-float u8-knob"
            style={
              {
                ...hit(f.buttons[i]!),
                '--button-color': paint[color],
              } as CSSProperties
            }
            onFocus={() => focus(color)}
            onBlur={() => focus('')}
            onClick={() => submit(a)}
            disabled={!a || locked}
            aria-label={'选择' + COLOR_LABELS[color] + '色'}
          >
            {COLOR_LABELS[color]}
          </button>
        );
      })}
      <div
        className="u8-float u8-manual"
        style={at(f.w * 0.83, f.bar + f.inner * 0.47)}
      >
        <strong>{selected ? '选颜色后出牌' : '选择起始颜色'}</strong>
        {prior && <b>原色 {COLOR_LABELS[prior]}</b>}
        {bluff ? (
          <em>
            你还有{COLOR_LABELS[prior!]}色牌
            <br />
            质疑成立将由你补牌
          </em>
        ) : selected?.kind === 'wild-draw-four' ? (
          <span>
            没有同色牌
            <br />
            下家可以质疑
          </span>
        ) : (
          <span>四色都可以选</span>
        )}
      </div>
    </div>
  );
}

function Response({ ctx }: { ctx: Controls }) {
  const {
    t,
    d: { g, f },
    submit,
    locked,
    open,
  } = ctx;
  const a = t.find('accept-draw-four') ?? t.find('accept-draw-penalty');
  const challenge = t.find('challenge-draw-four');
  const proof = !!t.self?.challengeEvidence;
  const pass = t.find('pass');
  return (
    <div className="u8-float u8-response" style={at(f.w * 0.86, f.top)}>
      {t.cost > 0 ? (
        <strong>累计补 {t.cost} 张</strong>
      ) : pass ? (
        <strong>只能出新摸的牌</strong>
      ) : (
        <strong>
          {t.myTurn
            ? t.plays.length
              ? '选一张打出'
              : t.find('draw')
                ? '请摸一张'
                : '等待出牌'
            : g.turnSeat
              ? '等 ' + (g.seatOrder.indexOf(g.turnSeat) + 1) + ' 号行动'
              : '等待下一局'}
        </strong>
      )}
      {a ? (
        <div className="u8-options">
          <button
            className="u8-orange"
            data-u="accept"
            disabled={locked}
            onClick={() => submit(a)}
          >
            补牌
          </button>
          {challenge && (
            <button
              className="u8-plain"
              data-u="challenge"
              disabled={locked}
              onClick={() => submit(challenge)}
            >
              质疑
            </button>
          )}
        </div>
      ) : pass ? (
        <button
          className="u8-orange"
          data-u="pass"
          disabled={locked}
          onClick={() => submit(pass)}
        >
          留牌并过牌
        </button>
      ) : (
        <button className="u8-stats" onClick={() => open('seats')}>
          座次与比分
        </button>
      )}
      {t.cost && t.myTurn && t.plays.length ? (
        <span>也可出 {g.stage === 'draw-four' ? '+4' : '+2 或 +4'}</span>
      ) : proof ? (
        <button
          data-u="proof"
          className="u8-proof"
          onClick={() => open('proof')}
        >
          查看质疑证据
        </button>
      ) : null}
    </div>
  );
}
export function Cockpit({ ctx }: { ctx: Controls }) {
  const {
    d: { g, f },
    t,
    locked,
    submit,
    open,
    wait,
  } = ctx;
  const draw = t.find('draw'),
    shout = t.find('declare-uno'),
    caught = t.find('catch-uno');
  const color = g.activeColor;
  // The reference colour is public. Only a completed challenge can reveal
  // evidence, and only to the challenger.
  const challenge = t.find('challenge-draw-four') && g.drawFour;
  const reminder = challenge
    ? '上家有' +
      COLOR_LABELS[challenge.previousColor] +
      '牌才违规，质疑错多摸 2 张'
    : t.myTurn && t.cost && !t.plays.length
      ? '补 ' + t.cost + ' 张后跳过本回合'
      : caught && g.unoWindow
        ? g.seatOrder.indexOf(g.unoWindow.seatId) +
          1 +
          ' 号还没喊 UNO，抓到罚摸 2 张'
        : undefined;
  return (
    <>
      <button
        data-u="draw"
        className="u8-float u8-object u8-stack"
        aria-label={'摸一张，牌库 ' + g.drawCount + ' 张'}
        disabled={!draw || locked}
        style={hit(f.draw)}
        onClick={() => submit(draw)}
      >
        <Paper card={null} />
        <span className="u8-draw">
          {draw ? '摸 1 张' : '牌库'}{' '}
          <b>
            {draw ? '余 ' : ''}
            {g.drawCount}
          </b>
        </span>
      </button>
      <button
        className="u8-float u8-object"
        title={describe(g.topCard)}
        style={hit(f.topCard)}
        onClick={() => open('history')}
        aria-label={'弃牌 ' + describe(g.topCard) + '，查看记录'}
      >
        <Paper card={g.topCard} />
      </button>
      {color && (
        <span className="u8-float u8-active" style={at(f.w * 0.673, f.top)}>
          {COLOR_LABELS[color]}
        </span>
      )}
      <Response ctx={ctx} />
      <div className="u8-belt" style={{ bottom: f.tray + 2 }}>
        <button
          className="u8-locate"
          data-u="locate"
          onClick={() => {
            const i = ctx.ordered.findIndex(
              (c, i) =>
                ctx.d.legal.has(c.id) &&
                i > ctx.ordered.findIndex((q) => q.id === ctx.d.focused),
            );
            const index =
              i < 0 ? ctx.ordered.findIndex((c) => ctx.d.legal.has(c.id)) : i;
            if (index >= 0) ctx.page(index - Math.floor(f.max / 2), index);
          }}
          disabled={!t.plays.length}
          title="定位到下一张可出的牌"
        >
          可出 {ctx.d.legal.size}
        </button>
        <button
          className="u8-line"
          onClick={() => open('history')}
          data-table-hint={reminder ? t.raw : undefined}
          data-rule={!!reminder}
        >
          {reminder || t.raw || '已发牌'}
        </button>
        {shout ? (
          <button
            className="u8-alert"
            data-u="declare"
            disabled={locked}
            onClick={() => submit(shout)}
          >
            喊 UNO!
          </button>
        ) : caught ? (
          <button
            className="u8-alert"
            data-u="catch"
            disabled={locked || wait > 0}
            onClick={() => submit(caught)}
          >
            {wait > 0
              ? (Math.ceil(wait / 100) / 10).toFixed(1) + ' 秒后可抓'
              : '抓漏 ' +
                (caught.type === 'catch-uno' && f.w < 740
                  ? g.seatOrder.indexOf(caught.target) + 1 + ' 号'
                  : t.name(caught.type === 'catch-uno' ? caught.target : ''))}
          </button>
        ) : (
          <button data-u="sort" onClick={ctx.sort}>
            整理 {t.self?.hand.length}
          </button>
        )}
      </div>
      <Fan ctx={ctx} />
    </>
  );
}

function Fan({ ctx }: { ctx: Controls }) {
  const {
    d: { cards, f, legal, g },
    t,
    ordered,
    start,
    page,
    drag,
    focus,
    arrangeto,
    choose,
    key,
    locked,
  } = ctx;
  const press = useRef<
    | {
        pointer: number;
        x: number;
        y: number;
        id: string;
        when: number;
        source: string;
        moving: boolean;
      }
    | undefined
  >(undefined);
  const suppress = useRef(false);
  const n = ordered.length;
  function point(e: PointerEvent<HTMLButtonElement>) {
    const host = e.currentTarget.closest<HTMLElement>('.u8-table')!;
    const r = host.getBoundingClientRect();
    return [
      ((e.clientX - r.x) * host.clientWidth) / r.width,
      ((e.clientY - r.y) * host.clientHeight) / r.height,
    ] as const;
  }
  function released(e: PointerEvent<HTMLButtonElement>, cancel = false) {
    const p = press.current;
    if (!p || p.pointer !== e.pointerId) return;
    press.current = undefined;
    const [x, y] = point(e);
    drag(null);
    suppress.current = cancel || key !== p.source || p.moving || locked;
    if (cancel || key !== p.source || locked || !p.moving) return;
    if (
      Math.hypot(
        (x - f.topCard.x) / f.topCard.w,
        (y - f.topCard.y) / f.topCard.h,
      ) < 0.85 &&
      legal.has(p.id)
    )
      choose(p.id);
    else if (
      Math.abs(y - p.y) < f.tray * 0.72 &&
      Math.abs(x - p.x) > 23 &&
      x >= 0 &&
      x < f.w &&
      y < f.h
    ) {
      if (performance.now() - p.when >= 380 || n <= f.max)
        arrangeto(p.id, Math.round((x - p.x) / f.step));
      else
        page(
          start +
            Math.sign(p.x - x) *
              Math.max(1, Math.round(Math.abs(x - p.x) / f.step)),
        );
    }
  }
  function keys(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return;
    }
    const absolute = start + i,
      delta = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (delta && e.shiftKey) {
      e.preventDefault();
      arrangeto(ordered[absolute]!.id, delta);
      return;
    }
    const target =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? n - 1
          : e.key === 'PageUp'
            ? absolute - f.max
            : e.key === 'PageDown'
              ? absolute + f.max
              : delta
                ? absolute + delta
                : -Infinity;
    if (!Number.isFinite(target)) return;
    e.preventDefault();
    const j = Math.max(0, Math.min(n - 1, target));
    page(j < start ? j : j >= start + f.count ? j - f.count + 1 : start, j);
  }
  return (
    <div role="group" aria-label="我的手牌" className="u8-palm">
      <button
        className="u8-float u8-shelf"
        style={at(f.side * 0.5, f.laneY)}
        aria-label={n > f.count ? '上一组手牌' : '我的分数'}
        disabled={n > f.count && !start}
        onClick={() =>
          n > f.count ? page(start - f.count) : ctx.open('seats')
        }
      >
        {n > f.count ? (
          '‹'
        ) : (
          <>
            <b>{g.players[t.me!]!.score}</b>分
          </>
        )}
      </button>
      {cards.map((card, i) => {
        const b = f.cardBox(i),
          active = legal.has(card.id);
        return (
          <button
            key={card.id}
            className="u8-float u8-held"
            data-u="card"
            data-legal={active}
            data-drawn={card.id === t.self?.drawnCardId}
            style={at(b.x, b.y, Math.max(44, Math.min(b.w, f.step)), b.h)}
            aria-label={describe(card) + (active ? '，可出' : '，不可出')}
            aria-disabled={!active || locked}
            title={describe(card)}
            data-pos={start + i}
            onKeyDown={(e) => keys(e, i)}
            onPointerDown={(e) => {
              if (e.button !== 0 || !e.isPrimary || locked) return;
              const [x, y] = point(e);
              suppress.current = false;
              press.current = {
                pointer: e.pointerId,
                x,
                y,
                id: card.id,
                when: performance.now(),
                source: key,
                moving: false,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => released(e)}
            onLostPointerCapture={(e) => released(e, true)}
            onPointerCancel={(e) => released(e, true)}
            onPointerMove={(e) => {
              const p = press.current;
              if (!p || p.pointer !== e.pointerId || p.source !== key) return;
              const [x, y] = point(e);
              if (!p.moving && Math.hypot(x - p.x, y - p.y) < 9) return;
              p.moving = true;
              drag({ id: p.id, x, y });
            }}
            onFocus={() => focus(card.id)}
            onBlur={() => focus('')}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') focus(card.id);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') focus('');
            }}
            onClick={(e) => {
              if (active && !locked && !(e.detail > 0 && suppress.current))
                choose(card.id);
            }}
          >
            <Paper card={card} />
            {card.id === t.self?.drawnCardId && <i>新摸</i>}
          </button>
        );
      })}
      <button
        className="u8-float u8-shelf"
        style={at(f.w - f.side * 0.5, f.laneY)}
        aria-label={n > f.count ? '下一组手牌' : '当前牌数'}
        disabled={n > f.count && start + f.count >= n}
        onClick={() =>
          n > f.count ? page(start + f.count) : ctx.open('seats')
        }
      >
        {n > f.count ? (
          '›'
        ) : (
          <>
            <b>{n}</b>张
          </>
        )}
      </button>
    </div>
  );
}
