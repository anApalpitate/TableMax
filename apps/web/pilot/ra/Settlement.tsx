import { useLayoutEffect, useRef, useState } from 'react';
import { type Props, where } from './Controls';
import {
  type Tile,
  type Table,
  type Score,
  type Seat,
  face,
  plus,
  title,
  paid,
  ink,
} from './domain';
import { Gallery, Portrait } from './Ledger';
import { art } from './assets';

type Part = 'pharaoh' | 'god' | 'gold' | 'river' | 'civilization';
const parts: Part[] = ['pharaoh', 'god', 'gold', 'river', 'civilization'];
const names: Record<Part, string> = {
  pharaoh: '法老',
  god: '神明',
  gold: '黄金',
  river: '河流',
  civilization: '文明',
};
const glyphs: Record<Part, string> = {
  pharaoh: 'pharaoh',
  god: 'god',
  gold: 'gold',
  river: 'flood',
  civilization: 'writing',
};

function evidence(items: Tile[], t: Table) {
  const count = (kind: Tile['kind']) =>
    items.filter((a) => a.kind === kind).length;
  const gods = count('god'),
    gold = count('gold'),
    flood = count('flood'),
    nile = count('nile'),
    pharaoh = count('pharaoh');
  const civ = new Set(
    items.filter((a) => a.kind === 'civilization').map((a) => a.face),
  ).size;
  const ranks =
    t.settlement?.holdings.map(
      (h) => h.ids.filter((id) => face(id).kind === 'pharaoh').length,
    ) ?? [];
  const best = Math.max(...ranks),
    worst = Math.min(...ranks);
  const rank =
    best === worst
      ? '全席相同'
      : pharaoh === best
        ? '最多'
        : pharaoh === worst
          ? '最少'
          : '居中';
  return {
    pharaoh: pharaoh + ' 枚，' + rank,
    god: gods + ' 枚未用',
    gold: gold + ' 枚',
    river: flood
      ? '洪水 ' + flood + '，尼罗河 ' + nile
      : '无洪水，尼罗河 ' + nile,
    civilization: civ + ' 种',
  };
}

function Total({
  t,
  score,
  before,
}: {
  t: Table;
  score: Score;
  before: Tile[] | undefined;
}) {
  const basis = before ? evidence(before, t) : undefined;
  const capped =
    Object.values(score.parts).reduce((a, b) => a + b, 0) !== score.delta;
  return (
    <>
      <div className="sun-lines">
        {parts.map((k) => (
          <div key={k}>
            <img src={art(glyphs[k])} alt="" />
            <strong>{names[k]}</strong>
            <span>{basis?.[k] ?? '—'}</span>
            <b
              className={
                score.parts[k] > 0 ? 'gain' : score.parts[k] < 0 ? 'cost' : ''
              }
            >
              {plus(score.parts[k])}
            </b>
          </div>
        ))}
      </div>
      {capped && <p>累计分最低为 0，本次实际变化 {plus(score.delta)} 分。</p>}
      <p>纪念物和太阳盘在第三时代计分。</p>
    </>
  );
}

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
      <p>
        新首席为 {t.who(t.game.actor)}，持有全场玩家中面值最高的{' '}
        {Math.max(...t.actor!.disks)} 号盘。
      </p>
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
            最后一拍，{t.who(last.winner)} 交出 {paid(last)}，换回{' '}
            {last.received}。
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
              {t.who(scene.seat)} 遭遇{title(scene.id)}，
              {scene.discarded.length
                ? '弃置' + scene.discarded.map(title).join('、')
                : '没有可弃石板'}
              。
            </p>
          );
        if (scene.kind === 'god')
          return (
            <p key={i}>
              {t.who(scene.seat)} 用神明换得{title(scene.id)}。
            </p>
          );
        return null;
      })}
      <p>
        未拍出的石板清空，中央盘 {t.game.center}{' '}
        留在原位。各席太阳盘恢复可用，拉进度归零。
      </p>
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
  const score = t.latest(seat),
    before = t.settled(seat);
  const [tab, flip] = useState<'score' | 'shift' | 'last' | 'seats'>(
    score ? 'score' : 'shift',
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
        <b>{label}</b>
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
            <span>本时代 {plus(score.delta)}</span>
          </>
        ) : (
          <>
            <b>恢复 {seat.disks.length} 枚盘</b>
            <span>{t.name(t.game.actor)} 先手</span>
          </>
        )}
      </div>
      <section
        className="sun-tally"
        aria-label="第一时代结算"
        style={{
          left: l.w * tableLeft,
          top: l.gallery ? l.h * 0.405 : l.bar + 11,
          right: l.w * 0.016,
          bottom: l.h * 0.026,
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
                { score: '分项', shift: '去留', last: '收尾', seats: '各席' }[
                  key
                ]
              }
            </button>
          ))}
        </nav>
        <div ref={scroll} className="sun-pages" tabIndex={0}>
          {shown === 'score' && score && (
            <Total t={t} score={score} before={before} />
          )}
          {shown === 'shift' && <Shift t={t} p={seat} before={before} />}
          {shown === 'last' && <Sequence t={t} />}
          {shown === 'seats' && (
            <div className="sun-parties">
              {t.game.players.map((p) => (
                <button
                  key={p.seat}
                  onClick={() => {
                    change(p.seat);
                    flip(t.latest(p) ? 'score' : 'shift');
                  }}
                >
                  <Portrait t={t} p={p} />
                  <strong>{t.who(p.seat)}</strong>
                  <span>
                    {p === t.actor ? '新首席' : '保留 ' + p.held.length + ' 枚'}
                  </span>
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
    { x: l.tribute[0]!.x, main: '交出 ' + paid(sale), sub: '成为中央盘' },
    {
      x: l.trophy.x,
      main: t.name(sale.winner) + '收下',
      sub: prize || '仅交换太阳盘',
    },
    { x: l.tribute[1]!.x, main: '换回 ' + sale.received, sub: '本时代停用' },
  ];
  return (
    <>
      {data.map(({ x, main, sub }, i) => (
        <button
          key={main}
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
            <b>{item.disk === null ? '过' : '出 ' + item.disk}</b>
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
