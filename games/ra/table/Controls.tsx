import { tileNames } from '../rules/data';
import { TableValue } from '@tablemax/web-host';
import {
  type CSSProperties,
  type ReactNode,
  type PointerEvent,
  useRef,
} from 'react';
import { LobbyButton, MenuIcon } from '@tablemax/web-host';
import {
  allPass,
  disasterText,
  eligibleLoss,
  eraLabel,
  families,
  glyph,
  ink,
  paid,
  reason,
  title,
  shortRule,
  type Action,
  type Table,
  type Tile,
} from './domain';
import { type Draft, type Layout, type Spot, offer } from './design';
import { type Grasp } from './atelier/riverbank';
import type { Receipt } from './feedback';
import { type Page, Portrait, Player, Disk, Exchange } from './Ledger';

export interface Props {
  t: Table;
  l: Layout;
  version: string;
  draft: Draft;
  set: (d: Draft) => void;
  open: (p: Page) => void;
  send: (a: Action) => void;
  locked: boolean;
  menu: () => void;
  replay: (() => void) | undefined;
  waiting: boolean;
  hold: (p: Grasp | undefined) => void;
  hover: (id: string | undefined) => void;
  receipt: Receipt | undefined;
  pilot: boolean;
}
export const where = (
  x: number,
  y: number,
  w?: number,
  h?: number,
): CSSProperties => ({ left: x, top: y, width: w, height: h });
const area = (p: Spot, f = 1) =>
  where(p.x, p.y, Math.max(44, p.w * f), Math.max(44, p.h * f));

interface HitProps {
  ctx: Props;
  id: string;
  label: string;
  action?: boolean;
  disabled?: boolean;
  pressed?: boolean;
  run: () => void;
  drop?: ((x: number, y: number) => void) | undefined;
  style: CSSProperties;
  children?: ReactNode;
  className?: string;
}
/** Transparent buttons follow projected solids. The same gesture can be
 * performed with Enter or Space. One pointer owns a drag from start to end. */
export function Hit({
  ctx,
  id,
  label,
  action,
  disabled,
  pressed,
  run,
  drop,
  style,
  children,
  className = '',
}: HitProps) {
  const held = useRef<
    | { pointer: number; x: number; y: number; version: string; drag: boolean }
    | undefined
  >(undefined);
  const block = useRef(false);
  const off = !!disabled || !!(action && ctx.locked);
  function local(e: PointerEvent<HTMLButtonElement>) {
    const bound = e.currentTarget
      .closest('.sun-board')!
      .getBoundingClientRect();
    return [
      ((e.clientX - bound.x) * ctx.l.w) / bound.width,
      ((e.clientY - bound.y) * ctx.l.h) / bound.height,
    ] as [number, number];
  }
  function end(e: PointerEvent<HTMLButtonElement>, cancel = false) {
    const p = held.current;
    if (!p || p.pointer !== e.pointerId) return;
    held.current = undefined;
    if (p.drag) ctx.hold(undefined);
    block.current = cancel || off || p.version !== ctx.version || p.drag;
    if (!cancel && !off && p.version === ctx.version && p.drag) {
      drop?.(...local(e));
    }
  }
  return (
    <button
      type="button"
      data-object={id}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      disabled={off}
      className={'sun-hit ' + className}
      style={style}
      onKeyDown={(e) => {
        if (e.repeat && (e.key === 'Enter' || e.key === ' '))
          e.preventDefault();
      }}
      onFocus={() => ctx.hover(id)}
      onBlur={() => ctx.hover(undefined)}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') ctx.hover(id);
      }}
      onPointerLeave={() => ctx.hover(undefined)}
      onPointerDown={(e) => {
        if (off || !e.isPrimary || e.button !== 0) return;
        block.current = false;
        held.current = {
          pointer: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          version: ctx.version,
          drag: false,
        };
        if (drop) e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const p = held.current;
        if (
          !drop ||
          !p ||
          p.pointer !== e.pointerId ||
          p.version !== ctx.version ||
          off
        )
          return;
        if (!p.drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
        p.drag = true;
        ctx.hold({ id, point: local(e) });
      }}
      onPointerUp={(e) => end(e)}
      onPointerCancel={(e) => end(e, true)}
      onLostPointerCapture={(e) => end(e, true)}
      onClick={(e) => {
        if (off || (e.detail > 0 && block.current)) return;
        run();
      }}
    >
      {children}
    </button>
  );
}

function Who({ t, prefix = '' }: { t: Table; prefix?: string }) {
  const actor = t.actor;
  return actor ? (
    <>
      <Portrait t={t} p={actor} />
      <span title={t.who(actor.seat)}>
        {prefix}
        <bdi data-player-name>{t.name(actor.seat)}</bdi>
      </span>
    </>
  ) : null;
}
export function Header({ ctx }: { ctx: Props }) {
  const { l, t, menu, draft, open } = ctx;
  const g = t.game;
  const final = g.phase === 'ended';
  const note = final
    ? '整局结算'
    : l.mode === 'sale'
      ? '首拍成交'
      : l.mode === 'handover'
        ? eraLabel(t.settlement?.epoch ?? g.epoch - 1) + '结算'
        : g.phase === 'disaster'
          ? '处理' + glyph(g.pending!.tile)
          : g.phase === 'godChain'
            ? '继续兑换'
            : t.force
              ? '必须出价'
              : t.auction
                ? '出价'
                : t.turn
                  ? '的回合'
                  : '行动';
  const self = t.me ?? t.actor ?? g.players[0]!;
  const priority = t.sequence(draft?.kind === 'bid' ? draft.value : undefined);
  return (
    <header className="sun-crown" style={{ height: l.bar }}>
      <div className="sun-tools">
        <LobbyButton />
        <button aria-label="设置" title="设置" onClick={menu}>
          <MenuIcon />
        </button>
      </div>
      {t.finished || g.phase === 'settlement' ? (
        <span className="sun-end">{note}</span>
      ) : (
        <div
          className={
            'sun-cycle' + (g.raDrawn === g.limit - 1 ? ' sun-last' : '')
          }
        >
          <button
            className="sun-progress"
            onClick={() => open({ page: 'recent' })}
            title="查看本机记录"
            aria-label={
              '第 ' +
              g.epoch +
              ' 时代，太阳神 ' +
              g.raDrawn +
              ' / ' +
              g.limit +
              '，查看本机记录'
            }
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <path
                fill="#ffd881"
                stroke="#633211"
                d="M6 3h14v15l-3 3H5l2-3V5z"
              />
              <path stroke="#ffdc8c" d="M7 9H3V5a2 2 0 0 1 4 0v12" />
              <path stroke="#87430d" d="M10 8h7m-7 4h5" />
              <path
                stroke="#ebac43"
                fill="#a86024"
                d="M17 20a3 3 0 0 1-2-4H3v2a3 3 0 0 0 3 3h11z"
              />
            </svg>
            <span>{eraLabel(g.epoch, l.compact)}</span>
          </button>
          {l.wide && (
            <span className="sun-track" aria-hidden="true">
              {Array.from({ length: g.limit }, (_, i) => (
                <i key={i} className={i < g.raDrawn ? 'raised' : ''} />
              ))}
            </span>
          )}
          <b>
            拉轨 {g.raDrawn}/{g.limit}
          </b>
        </div>
      )}
      {g.phase === 'settlement' ? (
        !l.compact && (
          <span className="sun-later">
            {g.raDrawn === g.limit ? '拉轨到达终点' : '太阳盘已用完'}
          </span>
        )
      ) : (
        <div className="sun-now" aria-live="polite">
          <strong>
            {final ? (
              <>
                <Portrait t={t} p={t.get(g.winner) ?? self} />
                <span data-player-name data-table-hint={t.who(g.winner)}>
                  {l.compact && [...t.who(g.winner)].length > 4
                    ? ''
                    : t.who(g.winner)}
                </span>
                <b>获胜</b>
              </>
            ) : t.finished ? (
              <>
                <b>
                  {l.mode === 'sale'
                    ? '下一手'
                    : l.compact
                      ? '新首席'
                      : '第二时代首席'}
                </b>
                <Who t={t} />
              </>
            ) : (
              <>
                <Who t={t} />
                <b>{note}</b>
              </>
            )}
          </strong>
          <span>
            {t.finished ? (
              final ? (
                l.compact ? (
                  ''
                ) : (
                  '点名次查看分项'
                )
              ) : (
                '试玩结束'
              )
            ) : typeof priority === 'string' ? (
              priority
            ) : (
              <>
                {priority.label}
                <Player t={t} id={priority.id} />
              </>
            )}
          </span>
        </div>
      )}
      <button
        className="sun-overview"
        aria-label="各席藏品"
        onClick={() => open({ page: 'seats', seat: self.seat })}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="m2 6 10-4 10 4v3H2z M3 10h3v8H3z M10 10h4v8h-4z M18 10h3v8h-3z M1 19h22v3H1z"
            fill="currentColor"
          />
        </svg>
        {(!t.finished || !l.compact) && (
          <span>
            {t.me && t.score(t.me) !== undefined
              ? t.score(t.me) + ' 分'
              : '藏品'}
          </span>
        )}
      </button>
      {!t.finished &&
        g.phase === 'settlement' &&
        (t.nextEpoch ? (
          <button
            type="button"
            className="sun-again"
            disabled={ctx.locked}
            onClick={() => t.nextEpoch && ctx.send(t.nextEpoch)}
          >
            进入{eraLabel(g.epoch + 1)}
          </button>
        ) : (
          <span className="sun-later">
            {l.compact ? '等房主继续' : '等待房主或管理员继续'}
          </span>
        ))}
      {t.finished &&
        (ctx.replay ? (
          <button
            className="sun-again"
            disabled={ctx.waiting}
            onClick={ctx.replay}
          >
            回准备页
          </button>
        ) : (
          <span className="sun-later">等房主再开</span>
        ))}
    </header>
  );
}

function Boat({ ctx }: { ctx: Props }) {
  const { t, l, draft, set, open } = ctx;
  const gift = l.mode === 'gift';
  const cargo = l.tiles.filter((v) => v.item !== null);
  const only = cargo.length === 1 ? cargo[0] : undefined;
  const adjacent = only
    ? l.tiles[only.slot + (only.slot <= 3 ? 2 : -2)]!
    : undefined;
  return (
    <>
      {only?.item && adjacent && (
        <button
          className="sun-anchor sun-inscription"
          aria-label={'查看' + glyph(only.item) + '的规则'}
          onClick={() => open({ page: 'goods', item: only.item! })}
          style={where(adjacent.x, adjacent.y, l.scale * 2.995)}
        >
          <b>{glyph(only.item)}</b>
          <span>{shortRule(only.item)}</span>
        </button>
      )}
      {l.tiles.map((p) => {
        if (!p.item) return null;
        const item = p.item;
        const target = t.swaps.find((a) => a.slot === p.slot);
        const selected = draft?.kind === 'god' && draft.slot === p.slot;
        const take = !!target && (gift || l.mode === 'turn');
        return (
          <Hit
            ctx={ctx}
            id={'tile-' + p.slot}
            key={item.id}
            label={take ? '用神明换' + glyph(item) : glyph(item)}
            style={area(p, 0.973)}
            action={take}
            pressed={selected}
            run={() =>
              take
                ? set(
                    selected ? { kind: 'god' } : { kind: 'god', slot: p.slot },
                  )
                : open({ page: 'goods', item })
            }
            className={selected ? 'sun-chosen' : ''}
          >
            {item.kind === 'disaster' && (
              <span className="sun-danger" aria-hidden="true">
                {tileNames[item.face]}
              </span>
            )}
          </Hit>
        );
      })}
    </>
  );
}

function dropNear(p: Spot, x: number, y: number) {
  return Math.abs(p.x - x) < p.w * 0.69 && Math.abs(p.y - y) < p.h * 0.83;
}
function BidTray({ ctx }: { ctx: Props }) {
  const { t, l, draft, set, send, open } = ctx;
  const pass = t.simple('pass');
  const choose = offer(t, draft);
  const [left, right] = l.hands;
  const width = Math.min(l.w * 0.207, l.h * 0.43);
  return (
    <>
      {l.coins.map((p, i) => {
        const v = t.disks(t.me!)[i]!;
        const spent = i >= t.me!.disks.length;
        const bid = t.bids.find((a) => a.disk === v);
        const selected = choose?.type === 'bid' && choose.disk === v;
        const description = spent
          ? '已停用'
          : !bid && t.auction && t.lead
            ? '须高于 ' + t.lead.disk
            : '可用';
        const label = bid ? '出价 ' + v : '太阳盘 ' + v + '，' + description;
        return (
          <Hit
            key={v}
            ctx={ctx}
            action={!!bid}
            id={'disk-' + v}
            label={label}
            style={area(p, 1.06)}
            disabled={!bid}
            pressed={selected}
            run={() =>
              bid
                ? set(selected ? null : { kind: 'bid', value: v })
                : open({ page: 'seats', seat: t.viewer! })
            }
            drop={
              bid
                ? (x, y) => {
                    if (
                      dropNear(l.center, x, y) ||
                      (y < l.base - p.h * 0.28 &&
                        x > l.w * 0.1 &&
                        x < l.w * 0.9)
                    )
                      set({ kind: 'bid', value: v });
                  }
                : undefined
            }
          >
            {spent && <span className="sun-spent">停</span>}
          </Hit>
        );
      })}
      {choose?.type === 'bid' ? (
        <>
          <Hit
            ctx={ctx}
            id="return"
            label="放回太阳盘"
            style={where(...left, width)}
            run={() => set(null)}
            className="sun-button"
          >
            放回
          </Hit>
          <Hit
            ctx={ctx}
            id="confirm-bid"
            label={'确认出价 ' + choose.disk}
            style={where(...right, width)}
            run={() => send(choose)}
            action
            className="sun-button sun-commit"
          >
            出价 <Disk value={choose.disk} />
          </Hit>
        </>
      ) : (
        <>
          {pass ? (
            <Hit
              ctx={ctx}
              id="pass"
              label="跳过"
              style={where(...left, width)}
              run={() => send(pass)}
              action
              className="sun-button"
            >
              跳过
            </Hit>
          ) : (
            <strong
              className="sun-anchor sun-tell"
              style={where(...left, width)}
            >
              你发起，须出盘
            </strong>
          )}
          <span className="sun-anchor sun-tell" style={where(...right, width)}>
            {t.lead ? '须高于 ' + t.lead.disk : '选择太阳盘'}
          </span>
        </>
      )}
    </>
  );
}

function CoinRack({ ctx }: { ctx: Props }) {
  const { t, l } = ctx;
  const p = t.me!;
  const min = l.coins[0]!,
    max = l.coins.at(-1)!;
  const x = (min.x + max.x) * 0.5;
  return (
    <span
      className="sun-anchor sun-caption"
      aria-label={
        '我的太阳盘 ' +
        t.disks(p).join('、') +
        '，可用 ' +
        p.disks.length +
        ' 盘'
      }
      style={where(x, Math.min(l.base + min.h * 0.66, l.h - 14))}
    >
      {p.disks.length ? '可用 ' + p.disks.length + ' 盘' : '本时代已用完'}
      {p.spent > 0 && p.disks.length > 0 ? '　停用 ' + p.spent : ''}
    </span>
  );
}
function Draw({ ctx }: { ctx: Props }) {
  const { l, t, send, set } = ctx;
  const first = l.tiles.find((p) => !p.item);
  const draw = t.simple('draw'),
    call = t.simple('invokeRa');
  const label = (p: Spot, txt: string) => (
    <span
      className="sun-anchor sun-button sun-commit sun-label"
      style={where(p.x, l.h - Math.max(26, l.h * 0.049))}
    >
      {txt}
    </span>
  );
  const size = (p: Spot) => {
    const top = Math.max(p.y - p.h * 0.73, l.middle + l.h * 0.073);
    return where(
      p.x,
      (top + l.h - 3) * 0.5,
      Math.max(67, p.w * 1.09),
      l.h - top - 3,
    );
  };
  return (
    <>
      <CoinRack ctx={ctx} />
      {l.hasGod && (
        <>
          <Hit
            ctx={ctx}
            id="god"
            action
            label="使用神明"
            style={size(l.god)}
            run={() => set({ kind: 'god' })}
            drop={(x, y) => {
              const zone = l.tiles.find(
                (p) =>
                  dropNear(p, x, y) && t.swaps.some((a) => a.slot === p.slot),
              );
              if (zone) set({ kind: 'god', slot: zone.slot });
            }}
          />
          {label(l.god, '神明')}
        </>
      )}
      {call && (
        <>
          <Hit
            ctx={ctx}
            id="invoke"
            action
            label="喊拉"
            style={size(l.call)}
            run={() => send(call)}
          />
          {label(l.call, '喊拉')}
        </>
      )}
      {draw ? (
        <>
          <Hit
            ctx={ctx}
            id="draw"
            action
            label="抽石板"
            style={size(l.bag)}
            run={() => send(draw)}
            drop={(x, y) => {
              if (first && dropNear(first, x, y)) send(draw);
            }}
          />
          {label(l.bag, '抽石板')}
        </>
      ) : (
        <span className="sun-anchor sun-tell" style={where(l.bag.x, l.bag.y)}>
          拍卖行已满
        </span>
      )}
    </>
  );
}

function GodExchange({ ctx }: { ctx: Props }) {
  const { l, t, draft, set, send } = ctx;
  const finish = t.simple('finishGod');
  const choice = offer(t, draft);
  const selected = draft?.kind === 'god' && draft.slot !== undefined;
  const width = Math.min(l.w * 0.192, l.h * 0.42);
  return (
    <>
      <Hit
        ctx={ctx}
        id="cancel-swap"
        label={finish && !selected ? '结束神明行动' : '取消兑换'}
        className="sun-button"
        style={where(...l.hands[0], width)}
        run={() => {
          if (!selected && finish) send(finish);
          else set(null);
        }}
      >
        {!selected && finish ? '结束' : '取消'}
      </Hit>
      <Hit
        ctx={ctx}
        id="god"
        label="拖动神明至拍品"
        style={area(l.shrine)}
        run={() => set({ kind: 'god' })}
        drop={(x, y) => {
          const p = l.tiles.find(
            (o) => dropNear(o, x, y) && t.swaps.some((a) => a.slot === o.slot),
          );
          if (p) set({ kind: 'god', slot: p.slot });
        }}
      />
      <strong
        className="sun-anchor sun-tell"
        style={where(l.w * 0.563, l.base, l.w * 0.404)}
      >
        {choice?.type === 'spendGod'
          ? '用 1 枚神明换' + title(choice.tileId)
          : '选择一枚非神明拍品'}
      </strong>
      <Hit
        ctx={ctx}
        id="confirm-swap"
        action
        label="确认兑换"
        disabled={!choice}
        style={where(...l.hands[1], width)}
        className="sun-button sun-commit"
        run={() => {
          if (choice) send(choice);
        }}
      >
        兑换
      </Hit>
    </>
  );
}

function Loss({ ctx }: { ctx: Props }) {
  const { l, t, draft, set, send } = ctx;
  const selected = draft?.kind === 'loss' ? draft.faces : [];
  const choice = offer(t, draft);
  const undo = () => set({ kind: 'loss', faces: selected.slice(0, -1) });
  return (
    <>
      {l.losses.map(({ spot, item, pieces }) => {
        const repeat = selected.filter((f) => f === item.face).length;
        const can =
          selected.length < 2 && eligibleLoss(t.losses, selected, item.face);
        return (
          <Hit
            key={item.face}
            id={'loss-' + item.face}
            ctx={ctx}
            label={'选择弃置' + glyph(item) + '，共 ' + pieces.length + ' 枚'}
            style={area(spot, 1.02)}
            disabled={!can && !repeat}
            pressed={repeat > 0}
            run={() =>
              set({
                kind: 'loss',
                faces: can
                  ? [...selected, item.face]
                  : selected.filter(
                      (_, i) => i !== selected.lastIndexOf(item.face),
                    ),
              })
            }
          >
            {pieces.length > 1 && (
              <span className="sun-count">
                {repeat ? '已选 ' + repeat : '×' + pieces.length}
              </span>
            )}
          </Hit>
        );
      })}
      <Hit
        ctx={ctx}
        id="loss-undo"
        label="撤回一枚"
        className="sun-button"
        style={where(l.w * 0.144, l.base, l.w * 0.235)}
        disabled={!selected.length}
        run={undo}
      >
        撤回一枚
      </Hit>
      {selected.length === 0 && (
        <span className="sun-anchor sun-tell" style={where(l.w * 0.5, l.base)}>
          选两枚弃置
        </span>
      )}
      <Hit
        ctx={ctx}
        id="confirm-loss"
        action
        label="确认弃置"
        style={where(l.w * 0.856, l.base, l.w * 0.235)}
        disabled={!choice}
        className="sun-button sun-commit"
        run={() => {
          if (choice) send(choice);
        }}
      >
        弃置 {selected.length}/2
      </Hit>
    </>
  );
}

function Note({
  ctx,
  side,
  onClick,
  children,
}: {
  ctx: Props;
  side: number;
  onClick?: () => void;
  children: ReactNode;
}) {
  const { l } = ctx;
  const pos = l.gallery
    ? where(l.w * (0.5 + side * 0.228), l.base, l.w * 0.214)
    : where(
        l.w * (0.5 + side * 0.288),
        l.middle,
        l.w * (l.compact ? 0.327 : 0.263),
      );
  return onClick ? (
    <button className="sun-note sun-anchor" style={pos} onClick={onClick}>
      {children}
    </button>
  ) : (
    <div className="sun-note sun-anchor" style={pos}>
      {children}
    </div>
  );
}
function StageNotes({ ctx }: { ctx: Props }) {
  const { l, t, draft, open } = ctx;
  const current = t.game;
  const sale = t.last;
  const auction = t.auction;
  const disasters = current.scenes.filter((c) => c.kind === 'disaster');
  const lost = disasters.flatMap((c) => c.discarded).length;
  const disaster = disasters[0];
  const risk = current.lot.filter(
    (item): item is Tile => item?.kind === 'disaster',
  );
  const selected =
    draft?.kind === 'god' && draft.slot !== undefined
      ? current.lot[draft.slot]
      : undefined;
  if (l.mode === 'loss') {
    const detail = current.disasterDecision!;
    return (
      <>
        <Note ctx={ctx} side={-1}>
          <b>{disasterText(current.pending!.tile)}</b>
          {detail.total && (
            <span>
              第 {detail.step} / {detail.total} 次
            </span>
          )}
        </Note>
        <Note ctx={ctx} side={1}>
          {detail.next ? (
            <>
              <b>接着处理</b>
              <span>{glyph(detail.next)}</span>
            </>
          ) : (
            <>
              <b>已选择 {draft?.kind === 'loss' ? draft.faces.length : 0} 枚</b>
              <span>新拍得的也可弃</span>
            </>
          )}
        </Note>
      </>
    );
  }
  if (auction)
    return (
      <>
        <Note ctx={ctx} side={-1}>
          <b>
            {t.lead ? (
              <>
                <Player t={t} id={t.lead.seat} /> 出价{' '}
                <Disk value={t.lead.disk} />
              </>
            ) : (
              '尚未出价'
            )}
          </b>
          <span>
            <Player t={t} id={auction.caller} />
            {reason(auction.cause)}
          </span>
        </Note>
        <Note ctx={ctx} side={1}>
          <b>
            {draft?.kind === 'bid' ? (
              <>
                若拍下{' '}
                <Exchange value={draft.value} received={current.center} />
              </>
            ) : (
              <>
                拍下换回 <Disk value={current.center} spent />
              </>
            )}
          </b>
          <span>{current.epoch === 3 ? '换回后停用' : '下个时代可用'}</span>
        </Note>
      </>
    );
  if (l.mode === 'gift')
    return (
      <>
        <Note ctx={ctx} side={-1}>
          <b>剩余 {t.me!.held.filter((a) => a.kind === 'god').length} 枚神明</b>
          <span>未用每枚 2 分</span>
        </Note>
        {selected ? (
          <Note
            ctx={ctx}
            side={1}
            onClick={() => open({ page: 'goods', item: selected })}
          >
            <b>{glyph(selected)}</b>
            <span>{shortRule(selected)}</span>
          </Note>
        ) : (
          <Note ctx={ctx} side={1}>
            <b>不可换神明</b>
            <span>无需太阳盘</span>
          </Note>
        )}
      </>
    );
  return (
    <>
      {current.raDrawn === current.limit - 1 &&
      !current.pending &&
      t.simple('draw') ? (
        <Note ctx={ctx} side={-1}>
          <b>再抽到太阳神</b>
          <span>
            直接结算，<bdi data-table-cue="limit">不开拍</bdi>
          </span>
        </Note>
      ) : disaster ? (
        <Note ctx={ctx} side={-1}>
          <b>
            <Player t={t} id={disaster.seat} /> {title(disaster.id)}
            {disasters.length > 1 ? '等' : ''}
          </b>
          <span>
            {lost ? (
              <>
                弃置 <TableValue kind="stone">{lost}</TableValue>
              </>
            ) : (
              '无石板可弃'
            )}
          </span>
        </Note>
      ) : sale ? (
        <Note ctx={ctx} side={-1}>
          <b>
            {sale.winner ? (
              <>
                <Player t={t} id={sale.winner} />{' '}
                <Exchange value={paid(sale)} received={sale.received} />
              </>
            ) : (
              '全席跳过'
            )}
          </b>
          <span>
            {sale.winner ? (
              <>
                {sale.tiles?.length ? (
                  <>
                    拍得{' '}
                    <TableValue kind="stone">{sale.tiles.length}</TableValue> ·
                    留存{' '}
                    <TableValue kind="stone">
                      {t
                        .get(sale.winner)
                        ?.held.filter((tile) => sale.tiles?.includes(tile.id))
                        .length ?? 0}
                    </TableValue>
                  </>
                ) : (
                  '仅换盘'
                )}
              </>
            ) : (
              allPass(sale.cause)
            )}
          </span>
        </Note>
      ) : (
        <Note ctx={ctx} side={-1}>
          <b>
            {current.pending
              ? glyph(current.pending.tile)
              : '拍品 ' + current.lot.filter(Boolean).length + ' / 8'}
          </b>
          <span>
            {risk.length ? (
              <>
                含 <bdi data-table-cue="limit">{risk.length} 枚灾难</bdi>
              </>
            ) : (
              <>
                中央盘 <Disk value={current.center} />
              </>
            )}
          </span>
        </Note>
      )}
      <Note ctx={ctx} side={1}>
        <b>
          {current.pending ? (
            <>
              <Player t={t} id={current.pending.owner} /> 处理灾难
            </>
          ) : current.lot.every(Boolean) ? (
            '满行喊拉'
          ) : (
            '主动喊拉'
          )}
        </b>
        <span>
          {current.pending ? (
            disasterText(current.pending.tile)
          ) : current.lot.every(Boolean) ? (
            '全跳过，清空拍品'
          ) : t.turn ? (
            <>
              别人全过，你<bdi data-table-cue="limit">须出盘</bdi>
            </>
          ) : (
            '别人全过，喊拉者出盘'
          )}
        </span>
      </Note>
    </>
  );
}

export function Audience({ ctx }: { ctx: Props }) {
  const { t, l, open } = ctx;
  return (
    <>
      {l.seats.map((p) => {
        const owner = p.owner;
        const active = owner === t.actor;
        const bid = t.announced(owner);
        const text = bid
          ? bid.disk === null
            ? '已过'
            : '出 ' + bid.disk
          : active
            ? l.mode === 'sale'
              ? '下一手'
              : l.mode === 'handover'
                ? '新首席'
                : '行动中'
            : owner.held.length + ' 枚';
        const d = p.center.w;
        return (
          <button
            key={owner.seat}
            data-table-hint={t.who(owner.seat)}
            aria-label={'查看' + t.who(owner.seat) + '的藏品'}
            className={'sun-anchor sun-patron' + (active ? ' present' : '')}
            style={{
              ...where(p.center.x, p.center.y, d, d),
              borderColor: ink(t.tint(owner.seat)),
            }}
            onClick={() => open({ page: 'seats', seat: owner.seat })}
          >
            <span
              data-long={[...t.who(owner.seat)].length > 4}
              data-narrow={d < 162}
            >
              <Portrait t={t} p={owner} />
              <b data-player-name>{t.who(owner.seat)}</b>
              <em>{text}</em>
            </span>
          </button>
        );
      })}
    </>
  );
}
export function Controls({ ctx }: { ctx: Props }) {
  const { l, t, receipt } = ctx;
  const summary = t.game.pending ? (
    '等待弃置'
  ) : t.auction ? (
    l.mode === 'show' ? (
      '旧中央盘'
    ) : t.lead ? (
      <>
        最高出价 <Disk value={t.lead.disk} />
      </>
    ) : (
      '等待出价'
    )
  ) : receipt?.tile ? (
    <>
      <Player t={t} id={receipt.source} />
      抽出{glyph(receipt.tile)}
    </>
  ) : (
    '拍品 ' + t.game.lot.filter(Boolean).length + ' 枚'
  );
  return (
    <>
      {l.treasury && (
        <>
          {l.stores.map(({ kind, cards, spot }) => (
            <div
              className="sun-anchor sun-store"
              style={where(
                spot.x,
                spot.y + spot.w * 0.29,
                Math.min(l.w * 0.115, l.h * 0.237),
                spot.w * 1.66,
              )}
              key={kind}
            >
              <span>
                {families[kind]} {cards.length}
              </span>
            </div>
          ))}
        </>
      )}
      {l.mode !== 'loss' && <Boat ctx={ctx} />}
      <StageNotes ctx={ctx} />
      {l.mode === 'bid' && <BidTray ctx={ctx} />}
      {l.mode === 'turn' && <Draw ctx={ctx} />}
      {l.mode === 'gift' && <GodExchange ctx={ctx} />}
      {l.mode === 'loss' && <Loss ctx={ctx} />}
      {l.mode === 'watch' && (
        <>
          <CoinRack ctx={ctx} />
          <div
            className="sun-anchor sun-tell sun-wait"
            style={where(l.w * 0.739, l.base, l.w * 0.44)}
          >
            <strong>
              <Who t={t} />
            </strong>
            <span>{summary}</span>
          </div>
        </>
      )}
      {l.mode === 'show' && (
        <div
          className="sun-anchor sun-tell sun-display"
          style={where(l.w * 0.5, l.h * 0.936)}
        >
          {summary}
        </div>
      )}
    </>
  );
}
