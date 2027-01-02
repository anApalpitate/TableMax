import { TableValue } from '@tablemax/web-host';
import { useLayoutEffect, useRef, useState } from 'react';
import { INCOME, income } from '../data/economy';
import { city, fuelName, resources, type Page, type Seat } from './model';
import { Atlas } from './atlas';
import { Market, FuelMarket } from './market';
import {
  Confirm,
  DepotCards,
  DispatchLine,
  PlantNumber,
  FuelPiece,
  Icon,
  ink,
  Person,
  PlantArt,
  useGrid,
} from './pieces';

export const pages: Record<Page, string> = {
  atlas: '电网',
  plants: '电厂',
  fuel: '燃料',
  business: '公司',
  income: '收益',
  history: '记录',
  depot: '调仓',
};
export function seatStatus(
  seat: Seat,
  grid: ReturnType<typeof useGrid>['grid'],
) {
  const id = seat.id;
  if (grid.phase === 'ended') return grid.winners.includes(id) ? '获胜' : '';
  if (grid.actor === id) return '行动';
  if (['offer', 'auction', 'replace'].includes(grid.phase)) {
    if (grid.auction?.highBidder === id)
      return (
        <>
          出价 <TableValue kind="energy">{grid.auction.amount}</TableValue>
        </>
      );
    if (grid.auction?.passes.includes(id)) return '本次退出';
    if (grid.bought.includes(id)) return '已购';
    if (grid.passed.includes(id)) return '本轮跳过';
  }
  return '';
}
export function League() {
  const { grid, order, open, result } = useGrid();
  return (
    <aside className="kw-league">
      <button className="kw-sign" onClick={() => open('business')}>
        <h2>公司顺位</h2>
        <span>
          {['building', 'resources'].includes(grid.phase)
            ? '逆序行动'
            : grid.phase === 'auction'
              ? '顺时针报价'
              : '顺序行动'}
        </span>
      </button>
      {order.map((s, i) => {
        const p = grid.players[s.id]!;
        const status = seatStatus(s, grid);
        const supply = grid.phase === 'powering';
        return (
          <button
            key={s.id}
            className="kw-company"
            data-company={s.no}
            onClick={() => open('business', s.id)}
            style={ink(s.color)}
            data-active={grid.actor === s.id}
            data-saved={result?.actor === s.id}
          >
            <span>
              <b className="kw-order" title="行动顺位">
                {i + 1}
              </b>
              <Person seat={s} />
            </span>
            <span className="kw-possessions">
              {status && <b className="kw-company-status">{status}</b>}
              <span>
                {p.plants.map((plant) => (
                  <span key={plant.id}>
                    <PlantArt id={plant.id} />
                    <b>{plant.id}</b>
                  </span>
                ))}
              </span>
              <span>
                <Icon name="house" />
                {p.cities.length}
              </span>
              <span>
                <Icon name="bolt" />
                {supply ? p.powered : p.capacity}
              </span>
            </span>
          </button>
        );
      })}
      {order.length <= 3 && (
        <button className="kw-reserves" onClick={() => open('fuel')}>
          <strong>燃料现价</strong>
          {resources.map((r) => (
            <span key={r}>
              <FuelPiece r={r} />
              {fuelName[r]}
              <b>
                {grid.resourcePrices[r] === null
                  ? '售罄'
                  : grid.resourcePrices[r] + ' 币'}
              </b>
              <span>余 {grid.resources[r]}</span>
            </span>
          ))}
        </button>
      )}
      <div className="kw-lines">
        <span>第 2 步 {grid.step2Threshold} 城</span>
        <span>终局 {grid.endThreshold} 城</span>
      </div>
    </aside>
  );
}
function Companies({ start }: { start: string | undefined }) {
  const { grid, order, me } = useGrid();
  const [current, view] = useState(
    start ?? me?.seatId ?? grid.actor ?? order[0]!.id,
  );
  const p = grid.players[current]!;
  return (
    <div className="kw-companies">
      <div className="kw-roster">
        <h2>行动顺位</h2>
        {order.map((s, i) => (
          <button
            key={s.id}
            aria-pressed={s.id === current}
            onClick={() => view(s.id)}
          >
            <b className="kw-order" title="行动顺位">
              {i + 1}
            </b>
            <Person seat={s} />
            <span>{seatStatus(s, grid)}</span>
          </button>
        ))}
        <p>
          采购和建城按<bdi data-table-cue="value">逆序</bdi>进行。加价按座号
          <bdi data-table-cue="turn">顺时针</bdi>进行。
        </p>
      </div>
      <div className="kw-profile kw-paper" key={current}>
        <h2>
          <Person seat={order.find((s) => s.id === current)!} />
        </h2>
        <div className="kw-counts">
          <b>城市 {p.cities.length}</b>
          <b>
            额定产能 <bdi data-table-cue="value">{p.capacity} 城</bdi>
          </b>
          <b>
            {grid.phase === 'ended'
              ? '终局供电'
              : grid.phase === 'powering'
                ? '本轮供电'
                : '上轮供电'}{' '}
            {p.powered} 城
          </b>
          {p.cash !== null &&
            (current === me?.seatId || grid.phase === 'ended') && (
              <b>
                <TableValue kind="energy">{p.cash}</TableValue>
              </b>
            )}
        </div>
        <DepotCards plants={p.plants} />
        <h3>电网</h3>
        <p>{p.cities.length ? p.cities.map(city).join('、') : '尚未建房'}</p>
      </div>
    </div>
  );
}
function Log() {
  const { grid, seat } = useGrid();
  return (
    <div className="kw-log kw-paper">
      <h2>
        <Icon name="history" />
        调度记录 <span>第 {grid.round} 轮</span>
      </h2>
      {grid.history.length ? (
        [...grid.history].reverse().map((entry) => (
          <div data-kind={entry.verb} key={entry.id}>
            {entry.actor ? <Person seat={seat(entry.actor)} /> : <b>电网</b>}
            <span>
              <DispatchLine entry={entry} />
            </span>
          </div>
        ))
      ) : (
        <p className="kw-log-empty">
          选好起始区域后，这里会按时间列出竞拍、采购、建城和供电记录。最新行动排在最前。
        </p>
      )}
    </div>
  );
}
function Tariff() {
  const { grid, me } = useGrid();
  const id = me?.seatId ?? grid.actor;
  const p = id ? grid.players[id] : null;
  const n = p
    ? grid.phase === 'powering' || grid.phase === 'ended'
      ? p.powered
      : p.cities.length
    : null;
  return (
    <div className="kw-tariff kw-paper">
      <h2>供电城数与电币收入</h2>
      <div>
        {INCOME.map((cash, i) => (
          <span key={i} data-current={n !== null && Math.min(20, n) === i}>
            <span>{i === 20 ? '20+' : i} 城</span>
            <b>{cash}</b>
          </span>
        ))}
      </div>
      {n !== null && grid.phase !== 'ended' && (
        <p>
          {grid.phase === 'powering' ? '按当前供电' : '按全部城市满供'}可收{' '}
          <TableValue kind="energy">{income(n)}</TableValue>
        </p>
      )}
      <p>
        建满 {grid.step2Threshold} 城触发第二步。建满 {grid.endThreshold}{' '}
        城触发终局，所有公司建完后按实际供电结算，不再发放收入。
      </p>
    </div>
  );
}
function Transfer() {
  const { grid, me, choices } = useGrid();
  const moves = [...choices('transfer'), ...choices('swap-resources')];
  return (
    <div className="kw-transfers">
      <div>
        <h2>我的仓库</h2>
        <DepotCards plants={grid.players[me!.seatId]!.plants} />
      </div>
      <div>
        <h2>可调燃料</h2>
        {moves.map((a) => (
          <Confirm action={a} key={JSON.stringify(a)} kind="paper">
            {a.fromPlantId}号 {fuelName[a.resource]}×1
            {a.type === 'transfer' ? (
              <>
                <Icon name="right" />
                <PlantNumber n={a.toPlantId} />
              </>
            ) : (
              <>
                <Icon name="depot" />
                {a.toPlantId}号 {fuelName[a.otherResource]}×1
              </>
            )}
          </Confirm>
        ))}
        {!moves.length && <p>暂无可调仓燃料</p>}
      </div>
    </div>
  );
}
export function Ledger({
  page,
  close,
  start,
}: {
  page: Page;
  close: () => void;
  start: string | undefined;
}) {
  const { open, choices, props, owner } = useGrid();
  const root = useRef<HTMLDivElement>(null);
  const move = choices('transfer').length + choices('swap-resources').length;
  useLayoutEffect(() => {
    const previous = document.activeElement;
    root.current
      ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      ?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div
      className="kw-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={root}
        className="kw-book"
        role="dialog"
        aria-label="电网资料"
        aria-modal="true"
        onKeyDown={(e) => {
          if (e.defaultPrevented) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            close();
          }
          if (e.key === 'Tab') {
            const all = root.current!.querySelectorAll<HTMLElement>(
              'button:enabled,input,[tabindex="0"]',
            );
            const first = all[0],
              last = all[all.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <nav>
          {(Object.keys(pages) as Page[])
            .filter((p) => p !== 'depot' || move)
            .map((p) => (
              <button key={p} aria-pressed={p === page} onClick={() => open(p)}>
                <Icon name={p} />
                {pages[p]}
              </button>
            ))}
          <button title="设置" onClick={props.menu}>
            设置
          </button>
          <button
            aria-label="关闭资料"
            data-return={owner}
            title={owner ? '轮到你，返回牌桌' : '关闭资料'}
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </nav>
        {page === 'business' ? (
          <Companies start={start} />
        ) : page === 'history' ? (
          <Log />
        ) : page === 'income' ? (
          <Tariff />
        ) : page === 'atlas' ? (
          <Atlas study />
        ) : page === 'plants' ? (
          <Market readOnly />
        ) : page === 'fuel' ? (
          <FuelMarket study />
        ) : (
          <Transfer />
        )}
      </div>
    </div>
  );
}
