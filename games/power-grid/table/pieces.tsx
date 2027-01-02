import { income } from '../data/economy';
import { TableValue } from '@tablemax/web-host';
import {
  createContext,
  useContext,
  useId,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { TableProps } from '@tablemax/web-host';
import { plantImage } from '../../../assets/games/power-grid/catalog';
import fuelAtlas from '../../../assets/games/power-grid/rules/illustrations-v1/fuels-atlas-v1.webp?url';
import { getPlant, FUEL_LABELS, totalStock } from '../data/catalog';
import type {
  Action,
  OwnedPlant,
  Resource,
  Stock,
  PowerGridLog,
} from '../types';
import {
  city,
  resources,
  fuelName,
  type Receipt,
  type Page,
  type Seat,
  type Table,
} from './model';

export const Context = createContext<
  | (Table & {
      props: TableProps;
      pending: boolean;
      send: (action: Action) => void;
      open: (p: Page, company?: string) => void;
      result: Receipt | null;
    })
  | null
>(null);
export function useGrid() {
  return useContext(Context)!;
}
export const ink = (color: string) => ({ '--wire': color }) as CSSProperties;
const icons = {
  atlas: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
  plants: 'M2 21V10l6 3V9l6 4V9l7 4v8z M5 11V3h3v6M6 17h1m4 0h1m4 0h1',
  business:
    'M3 20a6 6 0 0 1 12 0M9 12a4 4 0 1 1 0-8 4 4 0 0 1 0 8 M15 4a4 4 0 1 1 0 8m1 2a6 6 0 0 1 5 6',
  history: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 7h6m-6 4h6m-6 4h4',
  income: 'M3 4v16h18M7 14l5-5 3 2 6-7M15 4h6v6',
  fuel: 'M5 6c0-4 14-4 14 0S5 10 5 6v12c0 4 14 4 14 0V6M4 11c0 3 16 3 16 0M4 16c0 3 16 3 16 0',
  depot: 'M3 7h17l-4-4m5 14H4l4 4M2 12h5m4 0h5m4 0h2',
  plus: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  close: 'M5 5l14 14M19 5L5 19',
  home: 'M4 9V4h5M15 4h5v5m0 6v5h-5M9 20H4v-5M9 9h6v6H9z',
  list: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  check: 'M3 12l6 6L21 5',
  right: 'M3 12h17m-6-6 6 6-6 6',
  house: 'M3 10l9-8 9 8v11H3zm7 11v-7h4v7',
  bolt: 'M14 2L4 14h7l-1 8L20 10h-7z',
  target: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0 M12 2v5m0 10v5M2 12h5m10 0h5',
};
export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      className="kw-ico"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill={name === 'bolt' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}
export function Cog() {
  return (
    <svg viewBox="-28 -28 56 56" className="kw-cog" aria-hidden="true">
      <g fill="currentColor" stroke="currentColor">
        {Array.from({ length: 12 }, (_, n) => (
          <path
            key={n}
            d="M-3-26H3L5-19H-5Z"
            transform={'rotate(' + n * 30 + ')'}
          />
        ))}
        <circle r="21" />
        <circle r="17" fill="#114347" stroke="#fdf7cf" strokeWidth="1.8" />
        <path d="M2-13H10L2-3H9L-8 14L-3 3H-10Z" stroke="none" />
      </g>
    </svg>
  );
}
export function Person({
  seat,
  label = true,
}: {
  seat: Seat;
  label?: boolean;
}) {
  return (
    <span
      className="kw-person"
      data-long={[...seat.name].length > 4}
      style={ink(seat.color)}
      data-table-hint={seat.name}
      aria-label={seat.name}
    >
      <span className="kw-face">
        {seat.avatar && <img src={seat.avatar} alt="" />}
        <b>{seat.no}</b>
      </span>
      {label && <strong data-player-name>{seat.name}</strong>}
    </span>
  );
}
export function FuelPiece({ r }: { r: Resource }) {
  const i = resources.indexOf(r);
  return (
    <i
      className="kw-piece"
      style={{
        backgroundImage: 'url(' + fuelAtlas + ')',
        backgroundPosition:
          (i % 2) * 100 + '% ' + Math.floor(i / 2) * 100 + '%',
      }}
      aria-hidden="true"
    />
  );
}
export function StockLine({ stock }: { stock: Stock }) {
  if (stock.coal && stock.oil)
    return (
      <span className="kw-fuels" data-blend>
        煤×{stock.coal} 油×{stock.oil}
      </span>
    );
  return (
    <span className="kw-fuels">
      {resources.map(
        (r) =>
          stock[r] > 0 && (
            <span key={r}>
              <FuelPiece r={r} />
              {fuelName[r]}×{stock[r]}
            </span>
          ),
      )}
    </span>
  );
}
export function PlantArt({ id }: { id: number }) {
  const art = plantImage(getPlant(id).fuel, id);
  return (
    <span
      className="kw-paint"
      style={{
        backgroundImage: 'url(' + art.url + ')',
        backgroundSize: art.size,
        backgroundPosition: art.position,
      }}
      aria-hidden="true"
    />
  );
}
export function plantLabel(id: number) {
  const p = getPlant(id);
  return (
    id +
    ' 号厂，' +
    FUEL_LABELS[p.fuel] +
    (p.input ? '×' + p.input : '免燃料') +
    '，供 ' +
    p.output +
    ' 城'
  );
}
export function Card({
  id,
  stock,
  mark,
}: {
  id: number;
  stock?: Stock | undefined;
  mark?: string | undefined;
}) {
  const p = getPlant(id);
  const fuel = resources.find((r) => r === p.fuel);
  return (
    <span className="kw-card" data-fuel={p.fuel} title={plantLabel(id)}>
      <span className="kw-art">
        <PlantArt id={id} />
        <b>{id}</b>
        {mark && <em>{mark}</em>}
      </span>
      <span className="kw-spec">
        <span>
          {fuel && <FuelPiece r={fuel} />}{' '}
          {p.fuel === 'hybrid' ? '煤油' : FUEL_LABELS[p.fuel]}
          {p.input > 0 ? '×' + p.input : ''}
        </span>
        <span>
          <Icon name="bolt" />
          {p.output}城
        </span>
      </span>
      {stock && (
        <span className="kw-stock">
          {p.input ? (
            totalStock(stock) ? (
              <StockLine stock={stock} />
            ) : (
              <span>空仓</span>
            )
          ) : (
            <span>免燃料</span>
          )}
          {p.input > 0 && (
            <b>
              {totalStock(stock)}/{2 * p.input}
            </b>
          )}
        </span>
      )}
    </span>
  );
}
export function DepotCards({ plants }: { plants: OwnedPlant[] }) {
  return plants.length ? (
    <div className="kw-stack">
      {plants.map((p) => (
        <Card key={p.id} id={p.id} stock={p.resources} />
      ))}
    </div>
  ) : (
    <p>尚未购厂</p>
  );
}
export function Confirm({
  action,
  children,
  kind = 'go',
  name,
}: {
  action: Action | undefined;
  children: ReactNode;
  kind?: string;
  name?: string;
}) {
  const { pending, send } = useGrid();
  return (
    <button
      className={'kw-key kw-' + kind}
      disabled={pending || !action}
      onClick={() => action && send(action)}
      data-act={action?.type}
      aria-label={name}
    >
      {children}
    </button>
  );
}
export function Counter({
  label,
  value,
  min,
  max,
  set,
  price,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  set: (n: number) => void;
  price?: { text: string; edit: (value: string) => void };
}) {
  const { pending } = useGrid();
  const hint = useId();
  const invalid = !Number.isSafeInteger(value) || value < min || value > max;
  const adjust = (step: number) => {
    const start = Number.isFinite(value) ? Math.trunc(value) + step : min;
    set(Math.max(min, Math.min(max, start)));
  };
  return (
    <>
      <span className="kw-counter" role="group" aria-label={label}>
        <button
          aria-label={label + '减一'}
          disabled={pending || value <= min}
          onClick={() => adjust(-1)}
        >
          <Icon name="minus" />
        </button>
        <input
          aria-label={label}
          inputMode="numeric"
          type="number"
          value={price?.text ?? value}
          aria-invalid={!!price && invalid}
          aria-describedby={price && invalid ? hint : undefined}
          min={min}
          max={max}
          disabled={pending}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) =>
            price
              ? price.edit(e.currentTarget.value)
              : set(
                  Math.min(
                    max,
                    Math.max(0, Math.floor(+e.currentTarget.value)),
                  ),
                )
          }
          onBlur={() => {
            if (!price && value < min) set(min);
          }}
        />
        <button
          aria-label={label + '加一'}
          disabled={pending || value >= max}
          onClick={() => adjust(1)}
        >
          <Icon name="plus" />
        </button>
      </span>
      {price && invalid && (
        <span className="kw-limit" id={hint} role="status">
          填 {min} 到 {max} 的整数
        </span>
      )}
    </>
  );
}
export function Money({ cost }: { cost: number }) {
  const { me } = useGrid();
  return (
    me && (
      <span className="kw-spend">
        {cost > me.cash ? '还差 ' + (cost - me.cash) : '余 ' + (me.cash - cost)}{' '}
        电币
      </span>
    )
  );
}

export function PlantNumber({ n }: { n: number }) {
  return (
    <i className="kw-id" aria-label={n + ' 号电厂'}>
      {n}
    </i>
  );
}
export function DispatchLine({ entry }: { entry: PowerGridLog }) {
  const { plantId, verb, amount } = entry;
  const plant = plantId !== null && <PlantNumber n={plantId} />;
  const cash = <TableValue kind="energy">{amount}</TableValue>;
  switch (verb) {
    case 'offer':
      return (
        <>
          {plant} 起价 {cash}
        </>
      );
    case 'bid':
      return (
        <>
          {plant} 出价 {cash}
        </>
      );
    case 'purchase-plant':
      return (
        <>
          购得 {plant} 支付 {cash}
        </>
      );
    case 'discard-plant':
      return <>拆除 {plant}</>;
    case 'build':
      return (
        <>
          连接 {city(entry.cityId!)} 支付 {cash}
        </>
      );
    case 'supply':
      return (
        <>
          供电 {amount} 城 收入{' '}
          <TableValue kind="energy">+{income(amount!)}</TableValue>
        </>
      );
    case 'run':
      return (
        <>
          {plant} 发电 可供 {amount} 城
        </>
      );
    case 'buy-resource':
      return (
        <>
          {plant} 购入 <FuelPiece r={entry.resource!} />{' '}
          {entry.text.match(/(\d+) 份/)?.[1]} 份 支付 {cash}
        </>
      );
    case 'transfer':
      return (
        <>
          转存 <FuelPiece r={entry.resource!} /> ×1 → {plant}
        </>
      );
    default:
      return <>{entry.text}</>;
  }
}
