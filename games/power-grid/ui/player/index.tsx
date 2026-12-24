import { createPortal } from 'react-dom';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { getPlant, RESOURCES, RESOURCE_LABELS } from '../../data/catalog';
import { income } from '../../data/economy';
import { GERMANY_REGIONS, getCity } from '../../data/germany';
import type { Action, PowerGridView, Resource } from '../../types';
import { PlantCard, ResourceIcon } from '../components';
import { FUEL_LABELS } from '../labels';
import { IncomeCard } from '../IncomeCard';
import { BoardIcon } from '../BoardIcon';
import { ResourcePurchase } from './ResourcePurchase';
import { ResourceMarket } from '../ResourceMarket';
import { SpendPreview } from './SpendPreview';
import { ConnectionBill } from './ConnectionBill';

type Props = {
  view: PowerGridView;
  actions: readonly Action[];
  locked: boolean;
  choose(action: Action): void;
  city: string | null;
  selectCity(city: string): void;
  submitting?: boolean;
  errorId?: string;
  selectedPlant: number | null;
  selectPlant(plant: number): void;
  dock?: HTMLElement | null;
  artFor?(id: number): CSSProperties;
  regionSelection?: string[];
  selectRegions?(regions: string[]): void;
};

function ActionDock({
  target,
  children,
}: {
  target?: HTMLElement | null;
  children: ReactNode;
}) {
  return target ? createPortal(children, target) : children;
}

function AmountPicker({
  minimum,
  maximum,
  value,
  locked,
  change,
}: {
  minimum: number;
  maximum: number;
  value: number;
  locked: boolean;
  change(value: number): void;
}) {
  const step = (delta: number) =>
    change(
      Math.max(
        minimum,
        Math.min(
          maximum,
          !Number.isFinite(value)
            ? minimum
            : delta > 0
              ? Math.floor(value) + delta
              : Math.ceil(value) + delta,
        ),
      ),
    );
  return (
    <div className="pg-amount-picker">
      <button
        type="button"
        aria-label="减少报价"
        disabled={locked || value <= minimum}
        onClick={() => step(-1)}
      >
        −
      </button>
      <label>
        <input
          aria-label="报价金额"
          inputMode="numeric"
          type="number"
          min={minimum}
          max={maximum}
          disabled={locked}
          step="1"
          value={Number.isFinite(value) ? value : ''}
          onChange={(event) =>
            change(
              event.target.value === ''
                ? Number.NaN
                : Number(event.target.value),
            )
          }
        />
        <span>E</span>
      </label>
      <button
        type="button"
        aria-label="增加报价"
        disabled={locked || value >= maximum}
        onClick={() => step(1)}
      >
        ＋
      </button>
      <button
        type="button"
        aria-label="加价五元"
        disabled={locked || value >= maximum}
        onClick={() => step(5)}
      >
        ＋5
      </button>
    </div>
  );
}

function OfferControls({
  view,
  actions,
  locked,
  choose,
  selectedPlant,
  selectPlant,
  artFor,
  dock,
}: Props) {
  const offers = actions.filter((action) => action.type === 'offer');
  const ids = [...new Set(offers.map((action) => action.plantId))];
  const plantId = ids.includes(selectedPlant ?? -1) ? selectedPlant! : ids[0];
  const available = offers.filter((action) => action.plantId === plantId);
  const minimum = available[0]?.amount ?? 0;
  const maximum = available.at(-1)?.amount ?? minimum;
  const [amount, setAmount] = useState(minimum);
  const value = amount;
  const action = available.find((offer) => offer.amount === value);
  const pass = actions.find((entry) => entry.type === 'pass');
  return (
    <section className="pg-controls">
      <h2>选择电厂竞拍</h2>
      <div className="pg-select-plants">
        {ids.map((id) => (
          <PlantCard
            key={id}
            id={id}
            selected={plantId === id}
            disabled={locked}
            onClick={() => {
              selectPlant(id);
              setAmount(id);
            }}
            {...(artFor ? { art: artFor(id) } : {})}
          />
        ))}
      </div>
      <ActionDock target={dock ?? null}>
        <div className="pg-offer-confirm">
          {plantId != null && (
            <div className="pg-dispatch-title">
              <BoardIcon name="market" />
              {plantId} 号电厂<span>{FUEL_LABELS[getPlant(plantId).fuel]}</span>
            </div>
          )}
          {plantId != null && (
            <>
              <AmountPicker
                locked={locked}
                minimum={minimum}
                maximum={maximum}
                value={value}
                change={setAmount}
              />
              <SpendPreview
                cash={view.self?.cash}
                amount={action?.amount}
                floor={minimum}
                bid
              />
              <button
                className="pg-primary"
                disabled={locked || !action}
                onClick={() => action && choose(action)}
              >
                以 {Number.isFinite(value) ? value : '…'} E 竞拍 {plantId}{' '}
                号电厂
              </button>
            </>
          )}
          {pass && (
            <button disabled={locked} onClick={() => choose(pass)}>
              本轮不买电厂
            </button>
          )}
        </div>
      </ActionDock>
    </section>
  );
}

function BidControls({ view, actions, locked, choose, dock }: Props) {
  const bids = actions.filter((action) => action.type === 'bid');
  const minimum = bids[0]?.amount ?? 0,
    maximum = bids.at(-1)?.amount ?? minimum;
  const [amount, setAmount] = useState(minimum);
  const action = bids.find((entry) => entry.amount === amount);
  const pass = actions.find((entry) => entry.type === 'pass');
  return (
    <ActionDock target={dock ?? null}>
      <section
        className="pg-controls pg-bid-controls"
        aria-label={`竞拍 ${view.auction?.plantId} 号电厂`}
      >
        <div className="pg-dispatch-title">
          <BoardIcon name="market" />
          {view.auction?.plantId} 号电厂<span>报价</span>
        </div>
        {bids.length > 0 && (
          <>
            <AmountPicker
              locked={locked}
              minimum={minimum}
              maximum={maximum}
              value={amount}
              change={setAmount}
            />
            <SpendPreview
              cash={view.self?.cash}
              amount={action?.amount}
              floor={minimum}
              bid
            />
            <button
              className="pg-primary"
              disabled={locked || !action}
              onClick={() => action && choose(action)}
            >
              确认出价 {Number.isFinite(amount) ? amount : '…'} E
            </button>
          </>
        )}
        {pass && (
          <button disabled={locked} onClick={() => choose(pass)}>
            退出本次竞拍
          </button>
        )}
      </section>
    </ActionDock>
  );
}

function RegionControls({
  view,
  actions,
  locked,
  choose,
  regionSelection,
  selectRegions,
  dock,
}: Props) {
  const choices = actions.filter((action) => action.type === 'select-regions');
  const [localSelection, setSelected] = useState<string[]>(
    choices[0]?.regions ?? [],
  );
  const selected = regionSelection ?? localSelection;
  const action = choices.find(
    (choice) =>
      choice.regions.length === selected.length &&
      choice.regions.every((region) => selected.includes(region)),
  );
  return (
    <section className="pg-controls">
      <h2>选定 {view.regionCount} 个相邻区域</h2>
      <div className="pg-region-choices">
        {GERMANY_REGIONS.map((region) => (
          <button
            key={region.id}
            style={{ '--pg-region-color': region.color } as CSSProperties}
            aria-pressed={selected.includes(region.id)}
            disabled={locked}
            onClick={() => {
              const next = selected.includes(region.id)
                ? selected.filter((id) => id !== region.id)
                : [...selected, region.id];
              if (selectRegions) selectRegions(next);
              else setSelected(next);
            }}
          >
            {region.name}
            {selected.includes(region.id) ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <ActionDock target={dock ?? null}>
        <button
          className="pg-primary"
          disabled={locked || !action}
          onClick={() => action && choose(action)}
        >
          确认区域 {selected.length}/{view.regionCount}
        </button>
      </ActionDock>
    </section>
  );
}

function FuelTransfer({
  actions,
  locked,
  choose,
}: Pick<Props, 'actions' | 'locked' | 'choose'>) {
  const transfers = actions.filter((action) => action.type === 'transfer');
  const swaps = actions.filter((action) => action.type === 'swap-resources');
  const [expanded, setExpanded] = useState(false);
  if (!transfers.length && !swaps.length) return null;
  return (
    <div className="pg-transfers">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        调配厂间燃料 {expanded ? '▴' : '▾'}
      </button>
      {expanded && (
        <div className="pg-transfer-list">
          {transfers.map((action) => (
            <button
              key={`${action.fromPlantId}-${action.toPlantId}-${action.resource}`}
              disabled={locked}
              onClick={() => choose(action)}
            >
              <ResourceIcon resource={action.resource} />
              {action.fromPlantId} → {action.toPlantId}
              <span>转移 1</span>
            </button>
          ))}
          {swaps.map((action) => (
            <button
              key={`swap-${action.fromPlantId}-${action.toPlantId}-${action.resource}`}
              disabled={locked}
              onClick={() => choose(action)}
            >
              <ResourceIcon resource={action.resource} />
              {action.fromPlantId} ↔ {action.toPlantId}
              <ResourceIcon resource={action.otherResource} />
              <span>交换各 1</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ResourceControls({
  view,
  actions,
  locked,
  choose,
  artFor,
  dock,
}: Props) {
  const own = view.self && view.players[view.self.seatId];
  const finish = actions.find((action) => action.type === 'finish');
  return (
    <section className="pg-controls">
      <h2>采购燃料</h2>
      <div className="pg-own-plants">
        {own?.plants.map((plant) => (
          <div className="pg-fuel-plant" key={plant.id}>
            <PlantCard
              id={plant.id}
              owned={plant}
              {...(artFor ? { art: artFor(plant.id) } : {})}
            />
            <div className="pg-fuel-purchases">
              {RESOURCES.map((resource) => {
                const canBuy = actions.some(
                  (entry) =>
                    entry.type === 'buy-resource' &&
                    entry.plantId === plant.id &&
                    entry.resource === resource,
                );
                if (!canBuy) return null;
                return (
                  <ResourcePurchase
                    key={resource}
                    cash={view.self?.cash}
                    plantId={plant.id}
                    resource={resource}
                    marketCount={view.resources[resource]}
                    actions={actions}
                    locked={locked}
                    choose={choose}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {finish && (
        <ActionDock target={dock ?? null}>
          <div className="pg-purchase-market">
            <ResourceMarket view={view} compact />
          </div>
          <button
            className="pg-primary"
            disabled={locked}
            onClick={() => choose(finish)}
          >
            完成采购
          </button>
        </ActionDock>
      )}
    </section>
  );
}

function ReplacementControls({ view, actions, locked, choose, artFor }: Props) {
  const discards = actions.filter((action) => action.type === 'discard-plant');
  const salvages = actions.filter((action) => action.type === 'salvage');
  const resources = RESOURCES.filter(
    (resource) => (view.replacement?.salvage[resource] ?? 0) > 0,
  );
  return (
    <section className="pg-controls">
      <h2>{discards.length ? '选择淘汰旧电厂' : '安置剩余燃料'}</h2>
      {discards.length > 0 && (
        <div className="pg-select-plants">
          {discards.map((action) => (
            <div key={action.plantId}>
              <PlantCard
                id={action.plantId}
                {...(artFor ? { art: artFor(action.plantId) } : {})}
              />
              <button disabled={locked} onClick={() => choose(action)}>
                淘汰 {action.plantId} 号
              </button>
            </div>
          ))}
        </div>
      )}
      {resources.map((resource) => {
        const discard = actions.find(
          (action) =>
            action.type === 'discard-salvage' && action.resource === resource,
        );
        return (
          <div className="pg-salvage" data-resource={resource} key={resource}>
            <header>
              <ResourceIcon resource={resource} />
              <strong>
                {RESOURCE_LABELS[resource]}{' '}
                {view.replacement?.salvage[resource]}
              </strong>
            </header>
            <div>
              {salvages
                .filter((action) => action.resource === resource)
                .map((action) => (
                  <button
                    key={action.plantId}
                    disabled={locked}
                    onClick={() => choose(action)}
                  >
                    存入 {action.plantId} 号
                  </button>
                ))}
              {discard && (
                <button
                  className="pg-danger"
                  disabled={locked}
                  onClick={() => choose(discard)}
                >
                  丢弃 1 {RESOURCE_LABELS[resource]}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function BuildControls({
  view,
  actions,
  locked,
  choose,
  city,
  selectCity,
  dock,
  submitting,
  errorId,
}: Props) {
  const [request, setRequest] = useState<{
    city: string;
    error: string | undefined;
  } | null>(null);
  const builds = actions.filter((action) => action.type === 'build');
  const option = view.buildOptions.find((entry) => entry.cityId === city);
  const action = builds.find((entry) => entry.cityId === city);
  const finish = actions.find((entry) => entry.type === 'finish');
  const retry = Boolean(
    errorId && request?.city === city && request?.error !== errorId,
  );
  const legal = new Set(builds.map((b) => b.cityId));
  const grouped = [
    { label: '可建', legal: true },
    { label: '仅查看 · 余额不足', legal: false },
  ].map((group) => ({
    ...group,
    options: view.buildOptions.filter(
      (entry) => legal.has(entry.cityId) === group.legal,
    ),
  }));
  return (
    <ActionDock target={dock ?? null}>
      <section
        className="pg-controls pg-build-controls"
        data-map-selection-preserve
      >
        <div className="pg-build-count" data-legal-count={builds.length}>
          <i aria-hidden="true" />
          可建 {builds.length} 城
        </div>
        <h2>扩建电网</h2>
        <select
          aria-label="可建设城市"
          disabled={locked}
          value={city ?? ''}
          onChange={(event) => selectCity(event.target.value)}
        >
          <option value="">
            {builds.length ? '点图或选择城市' : '没有可建目标'}
          </option>
          {city && !option && (
            <option value={city}>{getCity(city).name}（仅查看）</option>
          )}
          {grouped.map(
            (group) =>
              group.options.length > 0 && (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((entry) => (
                    <option key={entry.cityId} value={entry.cityId}>
                      {getCity(entry.cityId).name} {entry.cost} E
                      {legal.has(entry.cityId) ? '' : '（余额不足）'}
                    </option>
                  ))}
                </optgroup>
              ),
          )}
        </select>
        {!city && builds.length > 0 && builds.length <= 6 && (
          <div className="pg-build-targets" aria-label="当前可建城市">
            {builds.map(({ cityId }) => (
              <button
                type="button"
                disabled={locked}
                key={cityId}
                onClick={() => selectCity(cityId)}
              >
                <span>{getCity(cityId).name}</span>
                <b>
                  {view.buildOptions.find((o) => o.cityId === cityId)?.cost} E
                </b>
              </button>
            ))}
          </div>
        )}
        {city && (
          <div className="pg-build-preview" data-retry={retry || undefined}>
            <div className="pg-build-selection">
              <div className="pg-build-link">
                <ConnectionBill
                  key={city}
                  option={option}
                  city={city}
                  locked={locked}
                />
              </div>
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  setRequest(null);
                  selectCity('');
                }}
              >
                取消选城
              </button>
            </div>
            {option ? (
              <>
                <dl className="pg-build-costs">
                  <div>
                    <dt>城位费</dt>
                    <dd>{option.buildingCost} 电币</dd>
                  </div>
                  <div>
                    <dt>连接费</dt>
                    <dd>{option.connectionCost} 电币</dd>
                  </div>
                </dl>
                <div className="pg-build-total">
                  <strong className="pg-build-price">
                    总价 {option.cost} 电币
                  </strong>
                  <SpendPreview cash={view.self?.cash} amount={option.cost} />
                </div>
                <button
                  className="pg-primary"
                  disabled={locked || !action}
                  onClick={() => {
                    if (!action || locked) return;
                    setRequest({ city, error: errorId });
                    choose(action);
                  }}
                >
                  {submitting && request?.city === city
                    ? '正在保存'
                    : retry
                      ? '重试建设'
                      : '建设'}{' '}
                  {getCity(city).name}
                </button>
              </>
            ) : (
              <span>
                {view.self &&
                view.players[view.self.seatId]?.cities.includes(city)
                  ? '你的公司已在这里建房'
                  : '当前阶段没有空城位'}
              </span>
            )}
          </div>
        )}
        {finish && (
          <button
            className="pg-build-finish"
            disabled={locked}
            onClick={() => choose(finish)}
          >
            完成建设
          </button>
        )}
      </section>
    </ActionDock>
  );
}

function PowerControls({ view, actions, locked, choose, artFor, dock }: Props) {
  const own = view.self && view.players[view.self.seatId];
  const finishes = actions.filter((action) => action.type === 'finish');
  const maximum = Math.max(0, ...finishes.map((action) => action.cities ?? 0));
  const [cities, setCities] = useState(maximum);
  const supply = Math.min(cities, maximum);
  const finish = finishes.find((action) => action.cities === supply);
  return (
    <section className="pg-controls">
      <h2>启动电厂</h2>
      {own && (
        <div className="pg-capacity" aria-label="本次发电">
          <span>
            <BoardIcon name="city" />
            已连接 <b>{own.cities.length}</b> 城
          </span>
          <span>
            <BoardIcon name="supply" />
            可供电 <b>{maximum}</b> 城
          </span>
          <div className="pg-generator-lights" aria-hidden="true">
            {Array.from({ length: own.cities.length }, (_, i) => (
              <i key={i} data-powered={i < maximum} />
            ))}
          </div>
        </div>
      )}
      <div className="pg-own-plants">
        {own?.plants.map((plant) => {
          const runs = actions.filter(
            (action): action is Extract<Action, { type: 'run' }> =>
              action.type === 'run' && action.plantId === plant.id,
          );
          const spec = getPlant(plant.id);
          const runButtons = runs.map((action) => (
            <button
              className="pg-primary"
              key={action.coal}
              data-run-plant={plant.id}
              data-run-coal={action.coal}
              disabled={locked}
              onClick={() => choose(action)}
            >
              {spec.fuel === 'hybrid' ? (
                <span>
                  煤 {action.coal} ＋ 油 {spec.input - action.coal}
                </span>
              ) : (
                <span>启动 {FUEL_LABELS[spec.fuel]}</span>
              )}
              <strong>
                <BoardIcon name="supply" /> {spec.output} 城
              </strong>
            </button>
          ));
          return (
            <div
              className={`pg-run-plant${own.ran.includes(plant.id) ? ' pg-run-plant--done' : ''}`}
              key={plant.id}
            >
              <PlantCard
                id={plant.id}
                owned={plant}
                {...(artFor ? { art: artFor(plant.id) } : {})}
              />
              <div>
                {own.ran.includes(plant.id) ? (
                  <strong className="pg-running">✓ 已发电</strong>
                ) : runs.length ? (
                  spec.fuel === 'hybrid' && runs.length > 1 ? (
                    <details className="pg-run-options">
                      <summary>选择燃料 ▾</summary>
                      {runButtons}
                    </details>
                  ) : (
                    runButtons
                  )
                ) : (
                  <span>燃料不足</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <ActionDock target={dock ?? null}>
        <div className="pg-power-finish">
          <IncomeCard
            view={view}
            seatId={view.self?.seatId}
            selectedCities={supply}
            mobile
          />
          <label>
            供电城市
            <select
              aria-label="选择供电城市数"
              value={supply}
              onChange={(event) => setCities(Number(event.target.value))}
            >
              {finishes.map((action) => (
                <option key={action.cities} value={action.cities}>
                  {action.cities} 城，收入 {income(action.cities ?? 0)} E
                </option>
              ))}
            </select>
          </label>
          <button
            className="pg-primary"
            disabled={locked || !finish}
            onClick={() => finish && choose(finish)}
          >
            供电 {supply} 城，收入 {income(supply)} E
          </button>
        </div>
      </ActionDock>
    </section>
  );
}

export function PlayerControls(props: Props) {
  if (!props.view.self || !props.actions.length) return null;
  const Component =
    props.view.phase === 'regions'
      ? RegionControls
      : props.view.phase === 'offer'
        ? OfferControls
        : props.view.phase === 'auction'
          ? BidControls
          : props.view.phase === 'resources'
            ? ResourceControls
            : props.view.phase === 'building'
              ? BuildControls
              : props.view.phase === 'replace'
                ? ReplacementControls
                : props.view.phase === 'powering'
                  ? PowerControls
                  : null;
  return Component ? (
    <>
      <Component {...props} />
      <FuelTransfer
        actions={props.actions}
        locked={props.locked}
        choose={props.choose}
      />
    </>
  ) : null;
}

export type { Action, PowerGridView, Resource };
