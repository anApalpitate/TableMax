import { PlayerMark, TableValue } from '@tablemax/web-host';
import { useLayoutEffect, useRef, useState } from 'react';
import { holdingsBreakdown, scoreDelta } from '../rules/scoring';
import {
  face,
  glyph,
  stacks,
  fate,
  type Seat,
  type Tile,
  type Table,
  type Sale,
  reason,
  eraLabel,
  paid,
  ink,
  plus,
} from './domain';
import { art } from './assets';
import { tileCategory, tileNames } from '../rules/data';
import { TileExplanation } from './TileNotes';
import type { RecordLine } from './chronicle';
import { ScoreTablet } from './ScoreTablet';

export type Page =
  | { page: 'goods'; item: Tile }
  | { page: 'seats'; seat: string }
  | { page: 'history' }
  | { page: 'recent' }
  | { page: 'auction' };

export function Portrait({ t, p }: { t: Table; p: Seat }) {
  return (
    <PlayerMark
      className="sun-person"
      name={t.who(p.seat)}
      image={t.portrait(p.seat)}
      number={t.num(p.seat)}
      tint={ink(t.tint(p.seat))}
    />
  );
}
export function Player({
  t,
  id,
}: {
  t: Table;
  id?: string | null | undefined;
}) {
  const p = t.get(id);
  return p ? <Portrait t={t} p={p} /> : null;
}
export function Disk({
  value,
  spent = false,
}: {
  value: number | null;
  spent?: boolean;
}) {
  return value === null ? null : (
    <i
      className="sun-token"
      data-spent={spent}
      role="img"
      aria-label={(spent ? '停用盘 ' : '太阳盘 ') + value}
    >
      {value}
    </i>
  );
}
export function Exchange({
  value,
  received,
}: {
  value: number | null;
  received: number | null;
}) {
  return (
    <>
      <i className="sun-trade">
        <Disk value={value} /> <span aria-label="换回">→</span>{' '}
        <Disk value={received} spent />
      </i>
    </>
  );
}
export function Gallery({
  items,
  none = '暂无石板',
}: {
  items: Tile[];
  none?: string;
}) {
  return items.length ? (
    <div className="sun-stacks">
      {stacks(items).map((group) => (
        <div key={group.item.face}>
          <img src={art(group.item.face)} alt="" />
          <b>{tileNames[group.item.face]}</b>
          {tileCategory(group.item) !== tileNames[group.item.face] && (
            <small data-family={group.item.kind}>
              {tileCategory(group.item)}
            </small>
          )}
          <span>×{group.pieces.length}</span>
        </div>
      ))}
    </div>
  ) : (
    <span className="sun-empty">{none}</span>
  );
}
export function Coins({ t, p }: { t: Table; p: Seat }) {
  const spent = t.spent(p);
  return (
    <div className="sun-wallet">
      <span>可用</span>
      {p.disks.length ? (
        p.disks.map((value) => <b key={value}>{value}</b>)
      ) : (
        <strong>无</strong>
      )}
      {spent.length > 0 && (
        <>
          <span>停用</span>
          {spent.map((value, i) => (
            <b className="sun-back" key={i}>
              {value ?? '◆'}
            </b>
          ))}
        </>
      )}
    </div>
  );
}
export function Account({ t, p }: { t: Table; p: Seat }) {
  const score = t.score(p),
    latest = t.latest(p);
  const [epoch, select] = useState<number>();
  const saved = t.history(p);
  const detail = saved.find((s) => s.epoch === epoch) ?? latest;
  const estimate =
    p === t.me &&
    p.private &&
    !t.game.pending &&
    !t.finished &&
    t.game.phase !== 'settlement'
      ? scoreDelta(
          p.private.score,
          holdingsBreakdown(
            p.held.map((item) => item.id),
            t.game.players.map((s) => s.held.map((item) => item.id)),
            t.game.epoch,
          ),
        )
      : undefined;
  return (
    <section className="sun-account">
      <h3>
        <Portrait t={t} p={p} />
        <bdi data-player-name>{t.who(p.seat)}</bdi>
        {p === t.me && <small>我</small>}
        {score !== undefined && <b>{score} 分</b>}
        {p === t.actor && <em>{t.finished ? '下一手' : '行动中'}</em>}
      </h3>
      <Coins t={t} p={p} />
      <Gallery items={p.held} />
      {estimate !== undefined && (
        <p className="sun-estimate">
          按当前石板估算{' '}
          <b data-table-cue={estimate < 0 ? 'limit' : 'value'}>
            {plus(estimate)} 分
          </b>
          {t.game.epoch === 3 && <span> 太阳盘另计</span>}
        </p>
      )}
      {detail && (
        <details className="sun-scorebook">
          <summary>
            <span>{eraLabel(detail.epoch)}结算</span>
            <b>{plus(detail.delta)} 分</b>
          </summary>
          {saved.length > 1 && (
            <nav aria-label="历次结算">
              {saved.map((s) => (
                <button
                  type="button"
                  key={s.epoch}
                  aria-pressed={s.epoch === detail.epoch}
                  onClick={() => select(s.epoch)}
                >
                  {eraLabel(s.epoch)}
                </button>
              ))}
            </nav>
          )}
          <ScoreTablet
            t={t}
            score={detail}
            seat={p}
            before={detail === latest ? t.settled(p) : undefined}
          />
        </details>
      )}
    </section>
  );
}
function Bidding({
  t,
  sale,
}: {
  t: Table;
  sale: Sale | NonNullable<Table['auction']>;
}) {
  const bids = sale.bids;
  return (
    <>
      <h3>
        <Portrait t={t} p={t.get(sale.caller)!} />
        <bdi data-player-name>{t.who(sale.caller)}</bdi> {reason(sale.cause)}
      </h3>
      <div className="sun-bids">
        {bids.map((b) => (
          <div key={b.seat}>
            <Portrait t={t} p={t.get(b.seat)!} />
            <bdi data-player-name>{t.who(b.seat)}</bdi>
            <b>
              {b.disk === null ? (
                '跳过'
              ) : (
                <>
                  出价 <Disk value={b.disk} />
                </>
              )}
            </b>
          </div>
        ))}
      </div>
    </>
  );
}
function History({ t, sale }: { t: Table; sale: Sale }) {
  const lot = (sale.tiles ?? []).map(face);
  const held = new Set(t.get(sale.winner)?.held.map((tile) => tile.id));
  const kept = lot.filter((tile) => held.has(tile.id));
  const risks = lot.filter((tile) => tile.kind === 'disaster');
  const gone = lot.filter(
    (tile) => tile.kind !== 'disaster' && !held.has(tile.id),
  );
  return (
    <>
      {sale.winner ? (
        <>
          <h3>
            <Portrait t={t} p={t.get(sale.winner)!} />
            <bdi data-player-name>{t.who(sale.winner)}</bdi> 拍得
          </h3>
          <div className="sun-exchange" aria-label="成交换盘明细">
            <div>
              <b>{paid(sale)}</b>
              <span>出价盘留在中央</span>
            </div>
            <span aria-hidden="true">⇄</span>
            <div>
              <b>{sale.received}</b>
              <span>换回的盘本时代停用</span>
            </div>
          </div>
          {lot.length ? (
            <div className="sun-inventory">
              <h3>
                拍得 {lot.length} 枚 · 当前仍持有 {kept.length} 枚
              </h3>
              <Gallery items={kept} none="本批暂无留存" />
              {!!risks.length && (
                <>
                  <h3>随拍灾难</h3>
                  <Gallery items={risks} />
                </>
              )}
              {!!gone.length && (
                <>
                  <h3>已离开收藏</h3>
                  <Gallery items={gone} />
                </>
              )}
              {t.game.pending?.owner === sale.winner && (
                <p>灾难待处理，收藏还会变化</p>
              )}
            </div>
          ) : (
            <span className="sun-empty">仅交换太阳盘</span>
          )}
        </>
      ) : (
        <>
          <h3>
            {sale.cause === 'invokeFull' ? '全过，整行弃置' : '全过，整行保留'}
          </h3>
          <Gallery items={sale.tiles?.map(face) ?? []} none="无拍品" />
        </>
      )}
      <Bidding t={t} sale={sale} />
    </>
  );
}

export function Ledger({
  t,
  page,
  close,
  open,
  activity,
}: {
  t: Table;
  page: Page;
  close: () => void;
  open: (item: Page) => void;
  activity: RecordLine[];
}) {
  const pane = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel =
    t.get(page.page === 'seats' ? page.seat : t.viewer) ??
    t.actor ??
    t.game.players[0]!;
  const title = {
    seats: '各席藏品',
    history: '上场拍卖',
    auction: '本场竞价',
    recent: '尼罗河纪事',
    goods: page.page === 'goods' ? glyph(page.item) : '',
  }[page.page];
  useLayoutEffect(() => {
    const prior = document.activeElement;
    button.current?.focus({ preventScroll: true });
    return () => {
      if (prior instanceof HTMLElement && prior.isConnected)
        prior.focus({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => {
    if (pane.current) pane.current.scrollTop = 0;
  }, [page]);
  return (
    <div
      className="sun-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          close();
        }
        if (event.key === 'Tab') {
          const all = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button:not([disabled]), summary, [tabindex="0"]',
            ),
          ).filter((element) => element.getClientRects().length > 0);
          const first = all[0],
            last = all.at(-1);
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }
      }}
    >
      <div
        className="sun-paper"
        data-page={page.page}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header>
          <h2>{page.page === 'goods' ? '石板详解' : title}</h2>{' '}
          {t.turn && !t.finished && (
            <strong className="sun-your-turn" role="status">
              轮到你
            </strong>
          )}
          <div>
            {page.page !== 'seats' && (
              <button onClick={() => open({ page: 'seats', seat: panel.seat })}>
                藏品
              </button>
            )}
            {page.page !== 'recent' && (
              <button onClick={() => open({ page: 'recent' })}>记录</button>
            )}
            {t.last && page.page !== 'history' && (
              <button onClick={() => open({ page: 'history' })}>
                上场拍卖
              </button>
            )}
            {t.auction && page.page !== 'auction' && (
              <button onClick={() => open({ page: 'auction' })}>
                本场竞价
              </button>
            )}
            <button
              ref={button}
              aria-label="关闭"
              className="sun-close"
              onClick={close}
            >
              ×
            </button>
          </div>
        </header>
        <div ref={pane} className="sun-pages">
          {page.page === 'goods' && (
            <div className="sun-rule" data-family={page.item.kind}>
              <img src={art(page.item.face)} alt="" />
              <div className="sun-explanation">
                <h3>
                  {tileNames[page.item.face]}
                  {tileCategory(page.item) !== tileNames[page.item.face] && (
                    <small>{tileCategory(page.item)}</small>
                  )}
                </h3>
                <div className="sun-timing">
                  {page.item.kind === 'ra'
                    ? '抽到时处理'
                    : page.item.kind === 'disaster'
                      ? '取得时处理，不计分'
                      : (page.item.kind === 'monument'
                          ? '第三时代计分'
                          : '每个时代计分') +
                        '，' +
                        fate(page.item)}
                </div>
                <TileExplanation item={page.item} />
              </div>
            </div>
          )}
          {page.page === 'seats' && (
            <>
              <nav aria-label="查看席位">
                {t.game.players.map((p) => (
                  <button
                    key={p.seat}
                    aria-pressed={p === panel}
                    aria-label={t.num(p.seat) + ' 席 ' + t.who(p.seat)}
                    onClick={() => open({ page: 'seats', seat: p.seat })}
                  >
                    <Portrait t={t} p={p} />
                    <span data-player-name>{t.name(p.seat)}</span>
                  </button>
                ))}
              </nav>
              <Account key={panel.seat} t={t} p={panel} />
            </>
          )}
          {page.page === 'history' && t.last && <History t={t} sale={t.last} />}
          {page.page === 'recent' && (
            <>
              <div className="sun-digest">
                <h3>
                  {eraLabel(t.game.epoch)} · 拍品{' '}
                  {t.game.lot.filter(Boolean).length} / 8
                </h3>
                <span>中央盘 {t.game.center}</span>
                {t.last && (
                  <div className="sun-last-sale">
                    <b>上场</b>
                    {t.last.winner ? (
                      <span>
                        <Portrait t={t} p={t.get(t.last.winner)!} />{' '}
                        <Exchange
                          value={paid(t.last)}
                          received={t.last.received}
                        />
                        {t.last.tiles?.length ? (
                          <>
                            {' '}
                            拍得{' '}
                            <TableValue kind="stone">
                              {t.last.tiles.length}
                            </TableValue>
                          </>
                        ) : (
                          ''
                        )}
                      </span>
                    ) : (
                      <span>
                        {t.last.cause === 'invokeFull'
                          ? '全员跳过，清空拍品'
                          : '全员跳过，拍品保留'}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <p className="sun-record-note">
                {activity.length
                  ? '入桌后记录 · 最新在前'
                  : '入桌后还没有公开行动。'}
              </p>
              {activity.map((event, index) => (
                <div className="sun-entry" key={index} data-gap={event.gap}>
                  <div>
                    {event.seat && (
                      <>
                        <Portrait t={t} p={t.get(event.seat)!} />
                        <b data-player-name>{t.who(event.seat)}</b>
                      </>
                    )}
                    <span>
                      {event.trade ? (
                        <>
                          <Exchange {...event.trade} />{' '}
                          {event.tiles.length ? (
                            <TableValue kind="stone">
                              {event.tiles.length}
                            </TableValue>
                          ) : (
                            '仅换盘'
                          )}
                        </>
                      ) : event.bid !== undefined ? (
                        <>
                          出价 <Disk value={event.bid} />
                        </>
                      ) : (
                        event.label
                      )}
                    </span>
                  </div>
                  {event.tiles.length > 0 && <Gallery items={event.tiles} />}
                </div>
              ))}
            </>
          )}
          {page.page === 'auction' &&
            (t.auction ? (
              <>
                <Bidding t={t} sale={t.auction} />
                <h3>
                  {t.actor && <Portrait t={t} p={t.actor} />}轮到{' '}
                  <bdi data-player-name>{t.who(t.game.actor)}</bdi> 出价
                </h3>
                {t.game.players.map((p) => (
                  <Account key={p.seat} t={t} p={p} />
                ))}
              </>
            ) : (
              t.last && <History t={t} sale={t.last} />
            ))}
        </div>
      </div>
    </div>
  );
}
