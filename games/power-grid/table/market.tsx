import { useState, useLayoutEffect, useRef } from 'react';
import { accepts, FUEL_LABELS, getPlant, totalStock } from '../data/catalog';
import { resourcePurchaseCost } from '../rules/resource-purchase';
import type { Resource } from '../types';
import {
  fuelName,
  ladder,
  quantityCost,
  quoteBreakdown,
  resources,
} from './model';
import {
  Card,
  Confirm,
  Counter,
  FuelPiece,
  Icon,
  Money,
  Person,
  PlantNumber,
  PlantArt,
  plantLabel,
  StockLine,
  useGrid,
} from './pieces';

function useAskingPrice(initial: number) {
  const [text, edit] = useState(String(initial));
  // Retain the entry, even when it is out of range. Only an explicit
  // increment or decrement may round a draft to a permitted value.
  return {
    amount: /^\d+$/.test(text) ? Number(text) : NaN,
    price: { text, edit },
    bid: (amount: number) => edit(String(amount)),
  };
}

export function Market({ readOnly = false }: { readOnly?: boolean }) {
  const { grid, owner, choices, pending, open } = useGrid();
  const offers = choices('offer');
  const [picked, select] = useState<number | null>(null);
  const { amount, bid, price } = useAskingPrice(0);
  const auction = grid.auction;
  const selling = grid.phase === 'offer' && owner && !readOnly;
  const chosen = auction?.plantId ?? picked;
  const offer = offers.find((a) => a.plantId === chosen && a.amount === amount);
  const pass = choices('pass')[0];
  const row = (ids: number[], future = false) => (
    <div
      className="kw-lots"
      style={{
        gridTemplateColumns:
          'repeat(' + Math.max(1, ids.length) + ', minmax(0,1fr))',
      }}
    >
      {ids.map((id) => {
        const can = offers.some((a) => a.plantId === id);
        return !selling || future ? (
          <span
            key={id}
            className="kw-slot"
            data-highlight={auction?.plantId === id}
          >
            <Card
              id={id}
              mark={auction?.plantId === id ? '竞拍中' : undefined}
            />
          </span>
        ) : (
          <button
            key={id}
            className="kw-slot"
            aria-pressed={picked === id}
            aria-label={'选择 ' + plantLabel(id)}
            data-plant={id}
            disabled={!can || pending}
            onClick={() => {
              select(picked === id ? null : id);
              bid(id);
            }}
          >
            <Card id={id} mark={can ? undefined : '现金不足'} />
          </button>
        );
      })}
    </div>
  );
  return (
    <div className="kw-market">
      <div className="kw-shelves">
        {!!grid.futureMarket.length && (
          <section className="kw-future">
            <div className="kw-sign">
              <h2>下批电厂</h2>
              <span>
                {grid.step3Pending
                  ? '第三步牌已出现'
                  : '牌堆 ' + grid.deckCount + ' 张'}
              </span>
            </div>
            {row(grid.futureMarket, true)}
          </section>
        )}
        <section className="kw-available">
          <div className="kw-sign">
            <h2>{grid.step === 3 ? '第三步市场' : '可拍电厂'}</h2>
            <span>
              {grid.round === 1
                ? '首轮每人须购一厂'
                : '持厂上限 ' + grid.plantLimit + ' 座'}
            </span>
            <button className="kw-quote-link" onClick={() => open('fuel')}>
              <Icon name="fuel" />
              燃料价
            </button>
          </div>
          {grid.actualMarket.length ? (
            row(grid.actualMarket)
          ) : (
            <p>电厂已售罄</p>
          )}
        </section>
      </div>
      {selling && (
        <div className="kw-console">
          {picked ? (
            <>
              <b>
                <PlantNumber n={picked} />
              </b>
              <Counter
                label="起拍价"
                min={picked}
                value={amount}
                max={offers.filter((a) => a.plantId === picked).at(-1)!.amount}
                set={bid}
                price={price}
              />
              <Confirm action={offer}>发起竞拍</Confirm>
            </>
          ) : (
            <strong>选择电厂，按编号或更高价格起拍</strong>
          )}
          {pass && (
            <Confirm kind="metal" action={pass}>
              本轮不买
            </Confirm>
          )}
        </div>
      )}
    </div>
  );
}
export function Auction() {
  const { grid, owner, choices, seat, seats, open } = useGrid();
  const a = grid.auction!;
  const bids = choices('bid');
  const { amount, bid, price } = useAskingPrice(a.amount + 1);
  const action = bids.find((b) => b.amount === amount);
  const leader = seat(a.highBidder);
  return (
    <div className="kw-bidding">
      <div className="kw-podium">
        <Card id={a.plantId} mark="竞拍中" />
        <div className="kw-dial">
          <div className="kw-spot">
            <Person seat={leader} />
            <span>出价</span>
          </div>
          <div className="kw-price">
            <strong>{a.amount}</strong> 电币
          </div>
          <div className="kw-ring" aria-label="按座位顺时针报价">
            {seats.map((s) => (
              <span
                key={s.id}
                data-out={
                  a.passes.includes(s.id) ||
                  grid.bought.includes(s.id) ||
                  grid.passed.includes(s.id)
                }
                data-active={s.id === grid.actor}
                data-winner={s.id === leader.id}
                title={s.name}
                aria-label={
                  s.no +
                  ' 号 ' +
                  s.name +
                  (s.id === leader.id
                    ? '，出价最高'
                    : s.id === grid.actor
                      ? '，轮到报价'
                      : a.passes.includes(s.id) ||
                          grid.bought.includes(s.id) ||
                          grid.passed.includes(s.id)
                        ? '，不再竞价'
                        : '，等待报价')
                }
              >
                <Person seat={s} label={false} />
              </span>
            ))}
          </div>
          <button className="kw-details" onClick={() => open('plants')}>
            查看市场 <Icon name="right" />
          </button>
        </div>
      </div>
      {owner && (
        <div className="kw-console">
          {bids.length ? (
            <>
              <Counter
                label="报价"
                value={amount}
                min={a.amount + 1}
                max={bids.at(-1)!.amount}
                set={bid}
                price={price}
              />
              <Confirm action={action}>出价</Confirm>
            </>
          ) : (
            <span>现金不足，无法加价</span>
          )}
          <Confirm action={choices('pass')[0]} kind="metal">
            放弃这座
          </Confirm>
        </div>
      )}
    </div>
  );
}

export function Replace() {
  const { grid, choices, owner } = useGrid();
  const r = grid.replacement!;
  const plants = grid.players[r.buyer]!.plants;
  const [pick, choose] = useState<number | null>(null);
  const [fuel, setFuel] = useState<Resource | null>(null);
  const discard = choices('discard-plant');
  const reserve = resources.filter((v) => r.salvage[v] > 0);
  const selected = fuel && reserve.includes(fuel) ? fuel : reserve[0]!;
  const isFirst = r.removedPlantId === null;
  const transfer = choices('salvage').filter((a) => a.resource === selected);
  const possible = isFirst ? discard : transfer;
  const can = possible.find((a) => a.plantId === pick);
  const dump = choices('discard-salvage').find((a) => a.resource === selected);
  return (
    <div className="kw-replace">
      <div className="kw-rack">
        <div className="kw-sign">
          <h2>{isFirst ? '拆除一座旧厂' : '安置剩余燃料'}</h2>
          {isFirst ? (
            <span>
              保留新厂 <PlantNumber n={r.newPlantId} />
            </span>
          ) : (
            <span>
              <PlantNumber n={r.removedPlantId!} />
              待处理
            </span>
          )}
        </div>
        {!isFirst && (
          <div className="kw-salvage">
            {reserve.map((v) => (
              <button
                key={v}
                aria-pressed={v === selected}
                disabled={!owner}
                onClick={() => {
                  setFuel(v);
                  choose(null);
                }}
              >
                <FuelPiece r={v} />
                {fuelName[v]} × {r.salvage[v]}
              </button>
            ))}
          </div>
        )}
        <div className="kw-stack">
          {plants.map((p) => (
            <button
              className="kw-slot"
              key={p.id}
              disabled={!possible.some((a) => a.plantId === p.id)}
              aria-label={'选择 ' + plantLabel(p.id)}
              aria-pressed={pick === p.id}
              onClick={() => choose(pick === p.id ? null : p.id)}
            >
              <Card
                id={p.id}
                mark={r.newPlantId === p.id ? '新购' : undefined}
                stock={p.resources}
              />
            </button>
          ))}
        </div>
      </div>
      {owner && (
        <div className="kw-console">
          {isFirst ? (
            <>
              <span>{pick ? '拆下的燃料可另行安置' : '选择要拆除的电厂'}</span>
              <Confirm action={can} kind="red">
                {pick ? '拆除 ' + pick + ' 号厂' : '确认拆厂'}
              </Confirm>
            </>
          ) : (
            <>
              <span>1 份{fuelName[selected]}</span>
              <Confirm action={can}>
                {pick
                  ? '存入 ' + pick + ' 号厂'
                  : transfer.length
                    ? '选择仓库'
                    : '无空仓'}
              </Confirm>
              <Confirm action={dump} kind="red">
                弃回供应
              </Confirm>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function PriceTrack({
  r,
  current,
  select,
  readOnly,
  quantity,
}: {
  r: Resource;
  current: boolean;
  select: () => void;
  readOnly: boolean;
  quantity: number;
}) {
  const { grid } = useGrid();
  const count = grid.resources[r];
  const rungs = ladder(r, count);
  const cost = grid.resourcePrices[r];
  let left = quantity;
  const inside = (
    <>
      <span className="kw-kind">
        <FuelPiece r={r} />
        <span>
          <b>{fuelName[r]}</b>
          <span>余 {count}</span>
        </span>
      </span>
      <span className="kw-bins">
        {rungs.map((slot) => {
          const ordered = Math.min(left, slot.filled);
          left -= ordered;
          return (
            <span
              key={slot.cost}
              data-empty={!slot.filled}
              data-lowest={slot.cost === cost}
              className="kw-bin"
            >
              <b>{slot.cost}</b>
              <span>
                {Array.from({ length: slot.space }, (_, i) => (
                  <i
                    key={i}
                    data-filled={i < slot.filled}
                    data-chosen={i < ordered}
                  />
                ))}
              </span>
            </span>
          );
        })}
      </span>
      <span className="kw-next">
        <b>{cost === null ? '售罄' : cost + ' 币'}</b>
        <span>补 {grid.replenishment[r]}</span>
      </span>
      {readOnly && <span className="kw-reserve">供应 {grid.supply[r]}</span>}
    </>
  );
  return readOnly ? (
    <div className="kw-track" data-fuel={r}>
      {inside}
    </div>
  ) : (
    <button
      className="kw-track"
      onClick={select}
      data-fuel={r}
      aria-pressed={current}
      aria-label={
        fuelName[r] +
        '，余 ' +
        count +
        ' 份，' +
        (cost === null ? '售罄' : '最低 ' + cost + ' 电币')
      }
    >
      {inside}
    </button>
  );
}
export function FuelMarket({ study = false }: { study?: boolean }) {
  const { grid, actor, owner, choices, open, me, result } = useGrid();
  const buying = owner && !study;
  const publicView = !buying;
  const orders = choices('buy-resource');
  const [resource, select] = useState<Resource | null>(null);
  const [plant, choose] = useState<number | null>(null);
  const [qty, set] = useState(1);
  const r = resource ?? orders[0]?.resource ?? 'coal';
  const options = orders.filter((a) => a.resource === r);
  const key = options.some((a) => a.plantId === plant)
    ? plant
    : options[0]?.plantId;
  const trade = options.filter((a) => a.plantId === key);
  const qtyMax = trade.at(-1)?.quantity ?? 1;
  const count = grid.resources[r];
  const sale = trade.find((a) => (a.quantity ?? 1) === qty);
  const cost = resourcePurchaseCost(r, count, qty);
  const prices = cost === null ? [] : quantityCost(r, count, qty);
  const store = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const container = store.current;
    if (!buying || !key || !container) return;
    const selected = container.querySelector<HTMLElement>(
      '[data-storage="' + key + '"]',
    );
    const reveal = () =>
      selected?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const resize = new ResizeObserver(reveal);
    resize.observe(container);
    reveal();
    return () => resize.disconnect();
  }, [key, buying]);
  const plants = actor ? grid.players[actor.id]!.plants : [];
  const eligible = plants.filter((p) => accepts(p.id, r));
  const reason = !count
    ? '售罄'
    : !eligible.length
      ? '无对应电厂'
      : (grid.resourcePrices[r] ?? 0) > (me?.cash ?? 0)
        ? '现金不足'
        : '仓库已满';
  return (
    <div className="kw-fuel-market" data-info={study} data-public={publicView}>
      <div className="kw-loading">
        <div className="kw-tracks">
          <div className="kw-sign">
            <h2>燃料交易所</h2>
            <span>按最低有货价逐份结算</span>
          </div>
          {resources.map((v) => (
            <PriceTrack
              key={v}
              r={v}
              current={r === v}
              readOnly={publicView}
              quantity={buying && r === v && sale ? qty : 0}
              select={() => {
                select(v);
                choose(null);
                set(1);
              }}
            />
          ))}
          {study && (
            <p>补给按当前步的定额显示，实际补入受剩余供应和市场空位限制。</p>
          )}
        </div>
        {!study && (
          <div className="kw-warehouses">
            <div className="kw-sign">
              <h2>{buying ? '送往仓库' : actor && <Person seat={actor} />}</h2>
              <button className="kw-quote-link" onClick={() => open('fuel')}>
                看供应
              </button>
            </div>
            <div ref={store}>
              {plants.map((p) => {
                const active = buying && p.id === key;
                const face = getPlant(p.id);
                const limit = face.input * 2;
                const load = totalStock(p.resources);
                return (
                  <button
                    className="kw-warehouse"
                    data-storage={p.id}
                    data-arrival={
                      result?.live &&
                      result.verb === 'buy-resource' &&
                      result.plantId === p.id
                    }
                    key={p.id}
                    aria-pressed={active}
                    disabled={!options.some((a) => a.plantId === p.id)}
                    aria-label={'送往 ' + p.id + ' 号厂'}
                    onClick={() => {
                      choose(p.id);
                      set(1);
                    }}
                  >
                    <span>
                      <PlantArt id={p.id} />
                      <b>{p.id}</b>
                    </span>
                    <span className="kw-load">
                      <span>
                        {load ? (
                          <StockLine stock={p.resources} />
                        ) : limit ? (
                          FUEL_LABELS[face.fuel] + '×' + face.input
                        ) : (
                          '免燃料'
                        )}
                      </span>
                      {limit > 0 && (
                        <span className="kw-gauge">
                          <span>
                            {Array.from({ length: limit }, (_, n) => (
                              <i
                                key={n}
                                data-loaded={n < load}
                                data-order={
                                  !!(
                                    active &&
                                    sale &&
                                    n >= load &&
                                    n < load + qty
                                  )
                                }
                              />
                            ))}
                          </span>
                          {load}/{limit}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {buying && (
        <div className="kw-console">
          {trade.length ? (
            <>
              <strong>
                {fuelName[r]} → <PlantNumber n={Number(key)} />
              </strong>
              <Counter
                label="份数"
                min={1}
                max={qtyMax}
                value={qty}
                set={set}
              />
              <span className="kw-bill">
                {prices.length > 1 && <span>{quoteBreakdown(prices)}</span>}
                {cost !== null && <Money cost={cost} />}
              </span>
              <Confirm action={sale}>购入 {cost ?? '—'} 币</Confirm>
            </>
          ) : (
            <b>
              {fuelName[r]} {reason}
            </b>
          )}
          <Confirm kind="metal" action={choices('finish')[0]}>
            结束采购
          </Confirm>
        </div>
      )}
    </div>
  );
}
