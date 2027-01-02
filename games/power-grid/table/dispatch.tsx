import { Lights } from './Current';
import { TableValue } from '@tablemax/web-host';
import { useLayoutEffect, useRef, useState } from 'react';
import { getPlant, totalStock } from '../data/catalog';
import { income } from '../data/economy';
import { recipe, stockText } from './model';
import {
  Card,
  Confirm,
  Counter,
  Icon,
  ink,
  Person,
  PlantNumber,
  PlantArt,
  StockLine,
  useGrid,
} from './pieces';

function Meter({
  count,
  total,
  previous = count,
}: {
  count: number;
  total: number;
  previous?: number;
}) {
  return (
    <span className="kw-city-meter" aria-hidden="true">
      {Array.from({ length: Math.max(1, total) }, (_, n) => (
        <i
          key={n}
          data-lit={n < count}
          data-new={n >= previous && n < count}
          style={{
            animationDelay:
              Math.min(590, 160 + Math.max(0, n - previous) * 75) + 'ms',
          }}
        >
          <Lights lit={n < count} />
        </i>
      ))}
    </span>
  );
}
export function Dispatch() {
  const { actor, grid, owner, choices, open, result } = useGrid();
  const run =
    result?.live && result.verb === 'run' && result.actor === actor?.id
      ? result
      : null;
  const company = grid.players[actor!.id]!;
  const runs = choices('run');
  const end = choices('finish');
  const available = company.powered;
  const [n, allocate] = useState(available);
  const [mixed, chooseMix] = useState<number | null>(null);
  const total = company.cities.length;
  const payout = income(n);
  return (
    <div className="kw-dispatch">
      <div className="kw-generation" inert={mixed !== null}>
        <div className="kw-plant-line">
          {company.plants.map((p) => {
            const used = company.ran.includes(p.id);
            const options = runs.filter((a) => a.plantId === p.id);
            const output = getPlant(p.id).output;
            return (
              <div
                key={p.id}
                data-powered={used}
                data-engine={p.id}
                data-start={run?.plantId === p.id}
                className="kw-generator"
              >
                <Card id={p.id} stock={p.resources} />
                {owner && options.length > 0 ? (
                  <div className="kw-switches">
                    {options.length > 1 ? (
                      <button
                        className="kw-key kw-go"
                        onClick={() => chooseMix(p.id)}
                        aria-label={p.id + ' 号厂选择混燃配方'}
                      >
                        选择配方
                      </button>
                    ) : (
                      <Confirm
                        action={options[0]}
                        name={
                          '运行 ' +
                          p.id +
                          ' 号厂，' +
                          recipe(p.id, options[0]!.coal) +
                          '，产能 ' +
                          output +
                          ' 城'
                        }
                      >
                        <Icon name="bolt" />
                        运行 <PlantNumber n={p.id} />
                      </Confirm>
                    )}
                  </div>
                ) : (
                  <strong>
                    {used
                      ? '已运行 ' + output + ' 城'
                      : owner
                        ? '燃料不足'
                        : '待机'}
                  </strong>
                )}
              </div>
            );
          })}
        </div>
        <div className="kw-meter">
          <div>
            <span>可供电</span>
            <strong>
              {available} / {total}
            </strong>
            <span>城</span>
          </div>
          <Meter
            count={available}
            total={total}
            previous={run?.previousPower ?? available}
          />
          <button className="kw-details" onClick={() => open('income')}>
            最高可收 {income(available)} 币 <Icon name="income" />
          </button>
        </div>
      </div>
      {owner && (
        <div className="kw-console" inert={mixed !== null}>
          <label>供电城数</label>
          <Counter
            label="供电城数"
            min={0}
            max={available}
            value={n}
            set={allocate}
          />
          <strong>
            收入 <TableValue kind="energy">{payout}</TableValue>
          </strong>
          <Confirm action={end.find((a) => a.cities === n)}>结束供电</Confirm>
        </div>
      )}
      {mixed !== null && (
        <div
          className="kw-shade"
          onClick={(e) => {
            if (e.target === e.currentTarget) chooseMix(null);
          }}
        >
          <section
            className="kw-mix kw-paper"
            role="dialog"
            aria-modal="true"
            aria-label="选择混燃配方"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                chooseMix(null);
              }
            }}
          >
            <div className="kw-row">
              <h2>
                <PlantNumber n={mixed} /> 供 {getPlant(mixed).output} 城
              </h2>
              <button
                autoFocus
                aria-label="取消配方"
                onClick={() => chooseMix(null)}
              >
                <Icon name="close" />
              </button>
            </div>
            {runs
              .filter((a) => a.plantId === mixed)
              .map((a) => (
                <Confirm
                  action={a}
                  key={a.coal}
                  name={'运行 ' + mixed + ' 号厂，' + recipe(mixed, a.coal)}
                >
                  {recipe(mixed, a.coal)} 运行
                </Confirm>
              ))}
          </section>
        </div>
      )}
    </div>
  );
}

export function Settlement() {
  const { grid, me, seat, props } = useGrid();
  const [selected, choose] = useState(me?.seatId ?? grid.winners[0]!);
  const item = grid.finalResults.find((r) => r.seatId === selected)!;
  const company = seat(item.seatId);
  const list = useRef<HTMLDivElement>(null);
  const [direction, setDirection] = useState<'down' | 'up' | null>(null);
  useLayoutEffect(() => {
    const pane = list.current!;
    const update = () => {
      const limit = pane.scrollHeight - pane.clientHeight;
      setDirection(
        limit <= 1 ? null : pane.scrollTop < limit - 1 ? 'down' : 'up',
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(pane);
    for (const row of pane.children) observer.observe(row);
    pane.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      pane.removeEventListener('scroll', update);
    };
  }, []);
  const page = () => {
    const pane = list.current!;
    pane.scrollTop =
      direction === 'up'
        ? 0
        : pane.scrollTop + Math.max(44, pane.clientHeight - 60);
  };
  return (
    <div className="kw-final">
      <section className="kw-premium">
        <div className="kw-winners">
          <Icon name="bolt" />
          <div>
            <span>{grid.winners.length > 1 ? '共同获胜' : '电网冠军'}</span>
            <h2>
              {grid.winners.map((id) => (
                <Person key={id} seat={seat(id)} />
              ))}
            </h2>
          </div>
          {direction && (
            <button
              type="button"
              className="kw-rank-turn"
              onClick={page}
              aria-label={direction === 'up' ? '返回排名顶部' : '查看后面名次'}
              data-direction={direction}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 5.5 12 12 19 5.5M5 12.5 12 19 19 12.5" />
              </svg>
            </button>
          )}
        </div>
        <div ref={list} className="kw-leaderboard kw-paper">
          <div>
            <b>公司</b>
            <b>供电</b>
            <b>电币</b>
            <b>城市</b>
          </div>
          {grid.finalResults.map((r) => (
            <button
              key={r.seatId}
              aria-pressed={selected === r.seatId}
              onClick={() => choose(r.seatId)}
            >
              <Person seat={seat(r.seatId)} />
              <b>{r.powered}</b>
              <span>{r.cash}</span>
              <span>{r.cities}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="kw-tally" style={ink(company.color)}>
        <div className="kw-sign">
          <Person seat={company} />
          <b>供电 {item.powered} 城</b>
        </div>
        <Meter total={item.cities} count={item.powered} />
        <div className="kw-proof">
          <strong>最终运行</strong>
          {item.operated.map((run) => (
            <div key={run.plantId}>
              <span>
                <PlantArt id={run.plantId} />
                <b>{run.plantId}</b>
              </span>
              <span>{recipe(run.plantId, run.coal)}</span>
              <b>供 {getPlant(run.plantId).output} 城</b>
            </div>
          ))}
          {!item.operated.length && <span>未运行电厂</span>}
          <p>结算前库存 {stockText(item.availableResources) || '无'}</p>
          <p>
            交回燃料
            {totalStock(item.burned) ? <StockLine stock={item.burned} /> : '无'}
          </p>
          <p>
            供电数<bdi data-table-cue="limit">不能超过已建城市数</bdi>
            。终局不再发收入。
          </p>
        </div>
        {props.replay && (
          <button
            className="kw-key kw-go"
            onClick={props.replay}
            disabled={props.locked}
          >
            回到准备页
          </button>
        )}
      </section>
    </div>
  );
}
