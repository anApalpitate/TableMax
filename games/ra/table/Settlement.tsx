import { useLayoutEffect, useRef, useState } from 'react';
import { type Props, where } from './Controls';
import {
  type Tile,
  type Table,
  type Seat,
  face,
  eraLabel,
  finalRanks,
  plus,
  title,
  paid,
  ink,
} from './domain';
import { Gallery, Portrait, Player, Disk, Exchange } from './Ledger';
import { ScoreTablet } from './ScoreTablet';

function Shift({
  t,
  p,
  before,
}: {
  t: Table;
  p: Seat;
  before: Tile[] | undefined;
}) {
  const retained = p.held;
  const out = before?.filter((a) => !retained.some((b) => b.id === a.id));
  if (t.game.phase === 'ended')
    return (
      <>
        <h3>终局藏品</h3>
        <Gallery items={retained} />
        <p>同分时比较本席最高的单枚太阳盘。正反面都计，中央盘除外。</p>
      </>
    );
  return (
    <>
      <h3>保留 {retained.length} 枚</h3>
      <Gallery items={retained} none="没有带入下一时代的石板" />
      {out && (
        <>
          <h3>计分后弃置 {out.length} 枚</h3>
          <Gallery items={out} none="没有弃置石板" />
        </>
      )}
      {t.actor && (
        <p>
          新首席为 <Player t={t} id={t.game.actor} />
          ，持有全场玩家中面值最高的 <Disk value={Math.max(...t.actor.disks)} />
          。
        </p>
      )}
    </>
  );
}

function Sequence({ t }: { t: Table }) {
  const ra = t.game.scenes.find((s) => s.kind === 'ra');
  const last = t.last;
  return (
    <>
      {t.settlement && (
        <h3>
          {ra ? '第 ' + t.game.limit + ' 枚拉到达终点' : '最后一枚可用盘用完'}
        </h3>
      )}
      {ra && <p>时代直接结束，本次不再开拍。</p>}
      {last?.winner && (
        <>
          <p>
            最后一拍，
            <Player t={t} id={last.winner} />{' '}
            <Exchange value={paid(last)} received={last.received} />。
          </p>
          <Gallery items={last.tiles?.map(face) ?? []} none="只交换了太阳盘" />
        </>
      )}
      {last && !last.winner && (
        <p>
          最后一拍全过，
          {last.cause === 'invokeFull'
            ? '满行石板弃置'
            : '当时的拍品保留在船上'}
          。
        </p>
      )}
      {t.game.scenes.map((scene, i) => {
        if (scene.kind === 'disaster')
          return (
            <p key={i}>
              <Player t={t} id={scene.seat} /> 遭遇{title(scene.id)}，
              {scene.discarded.length
                ? '弃置' + scene.discarded.map(title).join('、')
                : '没有可弃石板'}
              。
            </p>
          );
        if (scene.kind === 'god')
          return (
            <p key={i}>
              <Player t={t} id={scene.seat} /> 用神明换得{title(scene.id)}。
            </p>
          );
        return null;
      })}
      {t.game.phase === 'ended' ? (
        <p>第三时代结束。总分最高者获胜，同分时比较最高的单枚太阳盘。</p>
      ) : (
        <p>
          未拍出的石板清空，中央盘 {t.game.center}{' '}
          留在原位。各席太阳盘恢复可用，拉进度归零。
        </p>
      )}
    </>
  );
}

export function Handover({
  ctx,
  seat,
  change,
}: {
  ctx: Props;
  seat: Seat;
  change: (seat: string) => void;
}) {
  const { l, t } = ctx;
  const final = t.game.phase === 'ended';
  const [era, viewEra] = useState<number>();
  const latest = t.latest(seat);
  const score = t.history(seat).find((s) => s.epoch === era) ?? latest;
  const before = score === latest ? t.settled(seat) : undefined;
  const ranks = finalRanks(t.game);
  const [tab, flip] = useState<'score' | 'shift' | 'last' | 'seats'>(
    final ? 'seats' : score ? 'score' : 'shift',
  );
  const shown = tab === 'score' && !score ? 'shift' : tab;
  const scroll = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [shown, seat.seat]);
  const label = t.who(seat.seat);
  const size = l.handover;
  const tableLeft = l.gallery ? 0.399 : 0.398;
  const tabs = (
    score ? ['score', 'shift', 'last', 'seats'] : ['shift', 'last', 'seats']
  ) as (typeof tab)[];
  return (
    <>
      <button
        className="sun-anchor sun-result-name"
        style={where(size.x, l.h * (l.gallery ? 0.435 : 0.241), l.w * 0.335)}
        onClick={() => flip('seats')}
      >
        <Portrait t={t} p={seat} />
        <b data-table-hint={label}>{label}</b>
      </button>
      <div
        className="sun-anchor sun-total"
        style={where(size.x, l.h * (l.gallery ? 0.908 : 0.848), l.w * 0.373)}
      >
        {score ? (
          <>
            <b>
              {score.total - score.delta} → {score.total} 分
            </b>
            <span>
              {eraLabel(score.epoch)} {plus(score.delta)}
            </span>
          </>
        ) : (
          <>
            <b>恢复 {seat.disks.length} 枚盘</b>
            <span>
              <Player t={t} id={t.game.actor} /> 先手
            </span>
          </>
        )}
      </div>
      <section
        className="sun-tally"
        data-ranking={shown === 'seats'}
        aria-label={
          final
            ? '整局结算'
            : eraLabel(t.settlement?.epoch ?? t.game.epoch - 1) + '结算'
        }
        style={{
          left: l.w * tableLeft,
          top: l.gallery ? l.h * 0.405 : l.bar + (l.compact ? 1 : 11),
          right: l.w * 0.016,
          bottom: l.compact ? 2 : l.h * 0.026,
        }}
      >
        <nav aria-label="查看交接依据">
          {tabs.map((key) => (
            <button
              key={key}
              onClick={() => flip(key)}
              aria-pressed={key === shown}
            >
              {
                {
                  score: '分项',
                  shift: final ? '藏品' : '去留',
                  last: '收尾',
                  seats: final ? '名次' : '各席',
                }[key]
              }
            </button>
          ))}
        </nav>
        <div ref={scroll} className="sun-pages" tabIndex={0}>
          {shown === 'score' && score && (
            <>
              {final && (
                <nav aria-label="时代计分">
                  {t.history(seat).map((s) => (
                    <button
                      type="button"
                      key={s.epoch}
                      aria-pressed={s.epoch === score.epoch}
                      onClick={() => viewEra(s.epoch)}
                    >
                      {eraLabel(s.epoch)}
                    </button>
                  ))}
                </nav>
              )}
              <ScoreTablet t={t} seat={seat} score={score} before={before} />
            </>
          )}
          {shown === 'shift' && <Shift t={t} p={seat} before={before} />}
          {shown === 'last' && <Sequence t={t} />}
          {shown === 'seats' && (
            <div className="sun-parties">
              {(final
                ? ranks.map((rank) => t.get(rank.seat)!)
                : t.game.players
              ).map((p) => (
                <button
                  key={p.seat}
                  onClick={() => {
                    change(p.seat);
                    viewEra(undefined);
                    flip(t.latest(p) ? 'score' : 'shift');
                  }}
                >
                  <Portrait t={t} p={p} />
                  <strong>{t.who(p.seat)}</strong>
                  <span className="sun-position">
                    {final
                      ? p.seat === t.game.winner
                        ? '获胜'
                        : '第 ' +
                          ranks.find((r) => r.seat === p.seat)?.rank +
                          ' 名'
                      : p === t.actor
                        ? '新首席'
                        : '保留 ' + p.held.length + ' 枚'}
                  </span>
                  {final && ranks.find((r) => r.seat === p.seat)?.tied && (
                    <span
                      className="sun-tie"
                      data-table-hint="同分时，最大的太阳盘决定名次"
                    >
                      最高盘 {ranks.find((r) => r.seat === p.seat)?.highest}
                    </span>
                  )}
                  {t.score(p) !== undefined && <b>{t.score(p)} 分</b>}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export function Acquired({ ctx }: { ctx: Props }) {
  const { l, t, open } = ctx;
  const sale = t.last!;
  const prize = sale.tiles?.map(title).join('、') ?? '';
  const data = [
    {
      x: l.tribute[0]!.x,
      main: (
        <>
          交出 <Disk value={paid(sale)} />
        </>
      ),
      sub: '成为中央盘',
    },
    {
      x: l.trophy.x,
      main: (
        <>
          <Player t={t} id={sale.winner} />
          收下
        </>
      ),
      sub: prize || '仅交换太阳盘',
    },
    {
      x: l.tribute[1]!.x,
      main: (
        <>
          换回 <Disk value={sale.received} spent />
        </>
      ),
      sub: '本时代停用',
    },
  ];
  return (
    <>
      {data.map(({ x, main, sub }, i) => (
        <button
          key={i}
          className="sun-anchor sun-receipt"
          style={where(x, l.receiptY, l.w * (i === 1 ? 0.27 : 0.245))}
          onClick={() =>
            open(
              i === 1
                ? { page: 'seats', seat: sale.winner! }
                : { page: 'history' },
            )
          }
        >
          <b>{main}</b>
          <span>{sub}</span>
        </button>
      ))}
      <button
        className="sun-anchor sun-transactions"
        style={where(l.w * 0.5, l.h * (l.gallery ? 0.91 : 0.861), l.w * 0.951)}
        onClick={() => open({ page: 'history' })}
        aria-label="查看本场拍卖明细"
      >
        {sale.bids.map((item) => (
          <span
            className={item.seat === sale.winner ? 'sun-win' : ''}
            style={{ borderColor: ink(t.tint(item.seat)) }}
            key={item.seat}
          >
            <Portrait t={t} p={t.get(item.seat)!} />
            {l.wide && <strong>{t.who(item.seat)}</strong>}
            <b>{item.disk === null ? '过' : <Disk value={item.disk} />}</b>
          </span>
        ))}
        <em>
          {sale.bids.some((a) => a.disk !== null && a.seat !== sale.winner)
            ? '落败盘不扣'
            : '本场竞价'}
        </em>
      </button>
    </>
  );
}
