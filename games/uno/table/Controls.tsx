import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  LobbyButton,
  MenuIcon,
  TableValue,
  PlayerMark,
  type TableProps,
} from '@tablemax/web-host';
import { COLORS, type Action, type Card } from '../types';
import { COLOR_LABELS, cardLabel } from '../data/catalog';
import { markerPositions, type Driver, type Drag } from './circuit';
import { fanAngle, type Box } from './layout';
import { Racers } from './Racers';
import { type Position, describe } from './decisions';
import { glyph, paint, seatInk, symbols } from './paint';
import { drawDelay, drawTime, fromHand } from './travel';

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
function impact(t: Position, id: string) {
  const { latest: a, g } = t;
  if (g.phase !== 'playing' || !a) return;
  if (a.verb === 'play' && a.card?.kind === 'reverse' && a.actor === id)
    return '反转';
  if (!a.targets.includes(id)) return;
  if (a.card?.kind === 'skip') return '跳过';
  if (a.drawCount > 0 && a.verb !== 'draw') return '补' + a.drawCount;
  if (g.stage === 'draw-four' || g.stage === 'draw-penalty') return '待定';
  if (a.card?.kind === 'draw-two') return '跳过';
}
function lastCard(d: Driver, id: string) {
  const { g, cue } = d;
  return (
    !!cue &&
    cue.previous.roundNumber === g.roundNumber &&
    g.players[id]?.handCount === 1 &&
    (cue.previous.players[id]?.handCount !== 1 ||
      (g.latest?.actor === id && g.latest.verb === 'declare-uno'))
  );
}
export function Paper({ card }: { card: Card | null }) {
  return (
    <span
      className="u8-paper"
      data-face={card?.color ?? (card ? 'wild' : 'back')}
      style={card?.color ? { backgroundColor: paint[card.color] } : undefined}
    >
      {card ? glyph(card) : '◆'}
    </span>
  );
}
function Discard({ ctx }: { ctx: Controls }) {
  const { g, cue } = ctx.d;
  const under =
    cue &&
    g.roundNumber === cue.previous.roundNumber &&
    g.latest?.verb === 'play' &&
    g.latest.card &&
    cue.previous.topCard;
  return (
    <>
      <Paper card={g.topCard} />
      {under && (
        <span key={ctx.p.view.revision} className="u8-under" aria-hidden="true">
          <Paper card={under} />
        </span>
      )}
    </>
  );
}
export function DriverFlag({ t, id }: { t: Position; id: string }) {
  const n = t.g.seatOrder.indexOf(id);
  const face = t.portrait(id);
  return (
    <span className="u8-driver" data-number={n + 1} style={idStyle(n)}>
      {face && <img src={face} alt="" />}
      {n + 1}
    </span>
  );
}

export function Rider({ t, id }: { t: Position; id: string }) {
  const n = t.g.seatOrder.indexOf(id);
  return (
    <PlayerMark
      name={t.name(id)}
      number={n + 1}
      image={t.portrait(id)}
      tint={seatInk(n)}
    />
  );
}
export function ActionNotice({ t }: { t: Position }) {
  const action = t.latest;
  if (!action) return null;
  const card = action.card;
  // Only format the original public event. Never match text in player nicknames.
  const parts = action.text.split(/(座位\s*\d+|下一位|\d+ 张)/g);
  return (
    <span className="u8-notice" aria-label={t.raw}>
      {parts.map((part, i) => {
        if (part.startsWith('座位')) {
          const seat = t.g.seatOrder[Number(part.slice(2)) - 1];
          if (seat) return <Rider key={i} t={t} id={seat} />;
        }
        if (part === '下一位' && action.targets.length === 1)
          return <Rider key={i} t={t} id={action.targets[0]!} />;
        if (/^\d+ 张$/.test(part))
          return (
            <TableValue key={i} kind="cards">
              {part}
            </TableValue>
          );
        if (card) {
          const label = cardLabel(card.id),
            idx = part.indexOf(label);
          if (idx >= 0 && /(?:打出|开局牌)\s*$/.test(part.slice(0, idx)))
            return (
              <span key={i}>
                {part.slice(0, idx)}
                <i
                  className="u8-played"
                  style={{
                    backgroundColor: card.color ? paint[card.color] : '#1a2337',
                  }}
                  aria-label={label}
                  role="img"
                  title={label}
                >
                  {glyph(card)}
                </i>
                {part.slice(idx + label.length)}
              </span>
            );
        }
        return part;
      })}
    </span>
  );
}
function HandTotal({ n }: { n: number }) {
  return (
    <span
      className="u8-remaining"
      data-low={n < 3}
      aria-label={'剩余' + n + '张'}
    >
      <svg
        viewBox="0 0 26 26"
        width="23"
        height="23"
        aria-hidden="true"
        fill="none"
        stroke="#193544"
        strokeWidth="1.45"
      >
        <rect
          x="4"
          y="6"
          width="13"
          height="17"
          rx="2.5"
          transform="rotate(-16 10 15)"
          fill="#f47c66"
        />
        <rect
          x="9"
          y="3"
          width="13"
          height="18"
          rx="2.5"
          transform="rotate(9 16 12)"
          fill="#fffbdb"
        />
        <path d="m16 7 3 5-4 5-3-5Z" fill="#1fa798" stroke="none" />
      </svg>
      <b>{n}</b>
    </span>
  );
}
function ScoreTotal({ n }: { n: number }) {
  return (
    <span className="u8-total" aria-label={n + '分'}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="#ffd46f"
        stroke="#884409"
        strokeWidth="1.5"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M7 5H2Q2 13 9 13M17 5H22Q22 13 15 13" />
        <path d="M6 3h12c0 7-1 11-6 12-5-1-6-5-6-12ZM10 15h4v4l4 2H6l4-2Z" />
        <path stroke="#fff6cd" d="m9 5 .8 4" />
      </svg>
      <b>{n}</b>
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
  const rivals =
    t.me && g.phase === 'playing'
      ? g.seatOrder.filter((id) => id !== t.me)
      : [];
  const direction = g.direction === 1 ? '顺时针' : '逆时针';
  return (
    <header className="u8-hood" style={{ height: f.bar }}>
      <LobbyButton />
      <button type="button" aria-label="设置" title="设置" onClick={p.menu}>
        <MenuIcon />
      </button>
      {rivals.length ? (
        <div className="u8-rivals" role="group" aria-label="其他人的手牌数">
          {rivals.map((id) => {
            const rival = g.players[id]!;
            const hitLabel = impact(t, id);
            const desc =
              t.name(id) +
              (hitLabel ? '，' + hitLabel : '') +
              '，剩 ' +
              rival.handCount +
              ' 张' +
              (rival.uno ? '，已喊 UNO' : '') +
              (holder === id ? '，行动中' : '');
            return (
              <span
                className="u8-rival"
                key={id}
                role="img"
                aria-label={desc}
                data-table-hint={desc}
                data-impact={hitLabel}
                data-current={holder === id}
                data-last={lastCard(ctx.d, id)}
                data-seat={g.seatOrder.indexOf(id) + 1}
              >
                <DriverFlag t={t} id={id} />
                <HandTotal n={rival.handCount} />
              </span>
            );
          })}
        </div>
      ) : (
        <div className="u8-headline">
          {holder && <DriverFlag t={t} id={holder} />}
          <b data-table-hint={t.status}>
            {g.phase === 'playing' && !t.myTurn && holder ? (
              <>
                {(f.w >= 740 || t.status.length <= 6) && (
                  <bdi data-player-name>{t.name(holder)}</bdi>
                )}
                {t.instruction}
              </>
            ) : (
              t.status
            )}
          </b>
        </div>
      )}
      <span
        className="u8-flow"
        role="img"
        aria-label={direction}
        data-table-hint={direction}
        data-reverse={
          ctx.d.cue && ctx.d.cue.previous.direction !== g.direction
            ? g.direction
            : undefined
        }
      >
        <svg
          viewBox="0 0 32 32"
          width="31"
          height="31"
          aria-hidden="true"
          fill="none"
          stroke="#78e3d7"
          strokeWidth="3.1"
          strokeLinecap="round"
        >
          <g
            transform={
              g.direction === 1 ? undefined : 'translate(32 0) scale(-1 1)'
            }
          >
            <path d="M5 16a11 11 0 0 1 21-5M27 16a11 11 0 0 1-21 5" />
            <path
              d="m19 12 9 2 1-10M13 20l-9-2-1 10"
              fill="#ffe288"
              stroke="none"
            />
          </g>
        </svg>
        <span>{direction}</span>
      </span>
      <button
        type="button"
        className="u8-number"
        aria-label="本局记录"
        title={'第 ' + g.roundNumber + ' 局，查看记录'}
        onClick={() => open('history')}
      >
        <svg
          width="25"
          height="25"
          aria-hidden="true"
          viewBox="0 0 24 24"
          stroke="#653516"
          strokeWidth="1.75"
          fill="#fffbdf"
          strokeLinejoin="round"
        >
          <path d="M5 21V3m0 1 7-2 7 2v11l-7-2-7 2Z" />
          <path
            fill="#372a29"
            stroke="none"
            d="M6 5h4v4H6zm4 4h4v4h-4zm4-4h4v4h-4Z"
          />
        </svg>
        <span>第 {g.roundNumber} 局</span>
      </button>
    </header>
  );
}

function Penalty({ ctx }: { ctx: Controls }) {
  const {
    d: { f, cue },
    t: { cost },
  } = ctx;
  if (!cost) return null;
  const previous = cue?.previous;
  const changed =
    previous &&
    (previous.drawPenalty?.count ?? (previous.drawFour ? 4 : 0)) !== cost;
  return (
    <div
      key={cost}
      className="u8-float u8-levy-burst"
      style={at(f.draw.x, f.draw.y - f.draw.h * 0.08)}
      data-bump={!!changed}
      aria-hidden="true"
    >
      <b>+{cost}</b>
    </div>
  );
}

export function PublicTrack({ ctx }: { ctx: Controls }) {
  const {
    t,
    d: { f, g },
  } = ctx;
  const slots = markerPositions(f);
  return (
    <>
      <Racers f={f} g={g} />
      {g.seatOrder.map((id, i) => {
        const seat = g.players[id]!,
          p = slots[i]!;
        const top = p.dy < -0.15;
        const y = top
          ? Math.max(f.bar + 27, p.y - 0.129 * f.inner)
          : Math.min(f.h - Math.max(29, 0.048 * f.h), p.y + 0.085 * f.inner);
        return (
          <div
            key={id}
            role="group"
            aria-label={
              t.name(id) +
              '，剩 ' +
              seat.handCount +
              ' 张，' +
              seat.score +
              ' 分'
            }
            className="u8-float u8-marker"
            data-table-hint={t.name(id)}
            data-lower={!top}
            data-last={lastCard(ctx.d, id)}
            data-impact={impact(t, id)}
            data-active={id === g.turnSeat}
            style={at(p.x, y)}
          >
            <DriverFlag t={t} id={id} />
            <strong data-player-name>{t.name(id)}</strong>
            <HandTotal n={seat.handCount} />
            <ScoreTotal n={seat.score} />
            {seat.uno ? (
              <b className="u8-shout">UNO!</b>
            ) : g.unoWindow?.seatId === id ? (
              <b className="u8-shout">漏喊</b>
            ) : null}
          </div>
        );
      })}
      <div className="u8-float u8-object" style={hit(f.draw)}>
        <Paper card={null} />
      </div>
      <Penalty ctx={ctx} />
      <div className="u8-float u8-object" style={hit(f.topCard)}>
        <Discard ctx={ctx} />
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
          累计补{' '}
          <bdi data-table-cue="limit">
            <TableValue kind="cards">{t.cost} 张</TableValue>
          </bdi>
        </div>
      )}
      <div
        role="status"
        className="u8-float u8-news"
        style={at(f.w * 0.5, f.h - Math.max(27, f.inner * 0.045))}
      >
        {t.latest ? <ActionNotice t={t} /> : '已经发牌'}
      </div>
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
        <strong>
          累计补{' '}
          <bdi data-table-cue="limit">
            <TableValue kind="cards">{t.cost} 张</TableValue>
          </bdi>
        </strong>
      ) : pass ? (
        <strong>
          只能出<bdi data-table-cue="limit">新摸的牌</bdi>
        </strong>
      ) : (
        <strong>
          {t.myTurn ? (
            t.plays.length ? (
              '选一张打出'
            ) : t.find('draw') ? (
              '请摸一张'
            ) : (
              '等待出牌'
            )
          ) : g.turnSeat ? (
            <>
              等{' '}
              <bdi data-player-name>
                {g.seatOrder.indexOf(g.turnSeat) + 1} 号
              </bdi>
              行动
            </>
          ) : (
            '等待下一局'
          )}
        </strong>
      )}
      {a ? (
        <div className="u8-options">
          <button
            className="u8-orange"
            data-u="accept"
            data-only={t.penaltyOnly && !locked}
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
      ) : null}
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
    wait,
  } = ctx;
  const draw = t.find('draw'),
    shout = t.find('declare-uno'),
    caught = t.find('catch-uno');
  const color = g.activeColor;
  // The reference colour is public. Only a completed challenge can reveal
  // evidence, and only to the challenger.
  const challenge = t.find('challenge-draw-four') && g.drawFour;
  const reminder = challenge ? (
    '上家有' +
    COLOR_LABELS[challenge.previousColor] +
    '牌才违规，质疑错多摸 2 张'
  ) : t.myTurn && t.cost && !t.plays.length ? (
    '补 ' + t.cost + ' 张后跳过本回合'
  ) : caught && g.unoWindow ? (
    <>
      {' '}
      <Rider t={t} id={g.unoWindow.seatId} /> 还没喊 UNO，抓到罚摸 2 张
    </>
  ) : undefined;
  return (
    <>
      <Racers f={f} g={g} />
      <button
        data-only={t.drawOnly && !locked}
        data-u="draw"
        className="u8-float u8-object u8-stack"
        aria-label={'摸一张，牌库 ' + g.drawCount + ' 张'}
        disabled={!draw || locked}
        style={hit(f.draw)}
        onClick={() => submit(draw)}
      >
        <Paper card={null} />
        <span className="u8-draw">
          {draw ? '摸 1 张' : '牌库'}
          {!draw && <b> {g.drawCount}</b>}
        </span>
        {draw && <span className="u8-stock">余 {g.drawCount} 张</span>}
      </button>
      <Penalty ctx={ctx} />
      <div
        role="img"
        className="u8-float u8-object u8-discard"
        style={hit(f.topCard)}
        aria-label={'弃牌 ' + describe(g.topCard)}
      >
        <Discard ctx={ctx} />
      </div>
      {color && (
        <span className="u8-float u8-active" style={at(f.w * 0.673, f.top)}>
          {COLOR_LABELS[color]}
        </span>
      )}
      <Response ctx={ctx} />
      <div className="u8-belt" style={{ bottom: f.tray + 2 }}>
        {t.plays.length > 0 ? (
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
            disabled={locked}
            title="定位到下一张可出的牌"
          >
            可出 {ctx.d.legal.size}
          </button>
        ) : null}
        <div
          role="status"
          className="u8-line"
          data-table-hint={reminder ? t.raw : undefined}
          data-rule={!!reminder}
        >
          {t.me && impact(t, t.me) && (
            <b className="u8-hit">你 · {impact(t, t.me)}</b>
          )}
          {reminder || (t.latest ? <ActionNotice t={t} /> : '已发牌')}
        </div>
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
            {wait > 0 ? (
              (Math.ceil(wait / 100) / 10).toFixed(1) + ' 秒后可抓'
            ) : (
              <>
                抓漏{' '}
                {caught.type === 'catch-uno' && (
                  <Rider t={t} id={caught.target} />
                )}
              </>
            )}
          </button>
        ) : (
          <button
            data-u="sort"
            title="按数字或颜色整理"
            disabled={locked}
            onClick={ctx.sort}
          >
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
        timer: number;
        sorting: boolean;
        owner: HTMLButtonElement;
        source: string;
        moving: boolean;
      }
    | undefined
  >(undefined);
  const suppress = useRef(false);
  const n = ordered.length;
  const reset = useRef(drag);
  useLayoutEffect(() => {
    reset.current = drag;
  });
  useLayoutEffect(() => {
    const cancel = () => {
      const old = press.current;
      if (!old) return;
      press.current = undefined;
      window.clearTimeout(old.timer);
      suppress.current = true;
      if (old.owner.hasPointerCapture(old.pointer))
        old.owner.releasePointerCapture(old.pointer);
      reset.current(null);
    };
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', cancel);
      cancel();
    };
  }, [f.w, f.h, key, locked]);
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
    window.clearTimeout(p.timer);
    const [x, y] = point(e);
    drag(null);
    suppress.current =
      cancel || key !== p.source || p.moving || p.sorting || locked;
    if (cancel || key !== p.source || locked || !p.moving) return;
    if (
      !p.sorting &&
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
      if (p.sorting) arrangeto(p.id, Math.round((x - p.x) / f.step));
      else if (n > f.max)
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
    if (delta && (e.shiftKey || e.altKey)) {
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
      {n > f.count ? (
        <button
          type="button"
          className="u8-float u8-shelf"
          data-step="previous"
          style={at(f.side * 0.5, f.laneY)}
          aria-label="上一组手牌"
          disabled={!start}
          onClick={() => page(start - f.count)}
        >
          ‹
        </button>
      ) : (
        <span className="u8-float u8-shelf" style={at(f.side * 0.5, f.laneY)}>
          <ScoreTotal n={g.players[t.me!]!.score} />
        </span>
      )}
      {cards.map((card, i) => {
        const b = f.cardBox(i),
          active = legal.has(card.id);
        const motion = ctx.d.cue?.travel;
        const receive = motion?.received.indexOf(card.id) ?? -1;
        const was = motion && fromHand(f, motion, card.id);
        const dx = was ? was.x - b.x : 0;
        const action =
          receive >= 0 && receive < 6
            ? 'arrive'
            : Math.abs(dx) > 2
              ? 'close'
              : undefined;
        return (
          <button
            key={card.id}
            className="u8-float u8-held"
            data-card-id={card.id}
            data-u="card"
            data-legal={active}
            data-lifted={ctx.d.focused === card.id}
            data-dragging={ctx.d.held?.id === card.id}
            data-drawn={card.id === t.self?.drawnCardId}
            data-motion={action}
            style={
              {
                ...at(b.x, b.y, Math.max(44, Math.min(b.w, f.step)), b.h),
                '--tilt': -fanAngle(i, cards.length) + 'rad',
                '--from-x': dx + 'px',
                '--delay': drawDelay(receive) + drawTime + 'ms',
              } as CSSProperties
            }
            aria-label={describe(card) + (active ? '，可出' : '，不可出')}
            aria-disabled={!active || locked}
            title={describe(card)}
            data-pos={start + i}
            onKeyDown={(e) => keys(e, i)}
            onPointerDown={(e) => {
              if (e.button !== 0 || !e.isPrimary || locked || press.current)
                return;
              const [x, y] = point(e);
              suppress.current = false;
              press.current = {
                pointer: e.pointerId,
                x,
                y,
                id: card.id,
                owner: e.currentTarget,
                sorting: false,
                timer: window.setTimeout(() => {
                  const active = press.current;
                  if (!active || active.id !== card.id || active.moving) return;
                  active.sorting = true;
                  drag({ id: card.id, x, y });
                }, 320),
                source: key,
                moving: false,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onContextMenu={(e) => e.preventDefault()}
            onPointerUp={(e) => released(e)}
            onLostPointerCapture={(e) => released(e, true)}
            onPointerCancel={(e) => released(e, true)}
            onPointerMove={(e) => {
              const p = press.current;
              if (!p || p.pointer !== e.pointerId || p.source !== key) return;
              const [x, y] = point(e);
              if (!p.moving && Math.hypot(x - p.x, y - p.y) < 9) return;
              window.clearTimeout(p.timer);
              p.moving = true;
              if (p.sorting || n <= f.max || Math.abs(y - p.y) > f.tray * 0.33)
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
            <Paper key={action ? ctx.p.view.revision : 0} card={card} />
            {card.id === t.self?.drawnCardId && <i>新摸</i>}
          </button>
        );
      })}
      {n > f.count ? (
        <button
          type="button"
          className="u8-float u8-shelf"
          data-step="next"
          style={at(f.w - f.side * 0.5, f.laneY)}
          aria-label="下一组手牌"
          disabled={start + f.count >= n}
          onClick={() => page(start + f.count)}
        >
          ›
        </button>
      ) : (
        <span
          className="u8-float u8-shelf"
          style={at(f.w - f.side * 0.5, f.laneY)}
        >
          <HandTotal n={n} />
        </span>
      )}
    </div>
  );
}
