import { Connection } from './Current';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as Pointer,
} from 'react';
import {
  classicMapTerrain,
  mapTerrain,
} from '../../../assets/games/power-grid/catalog';
import { CITIES, REGIONS } from '../data/germany';
import { income } from '../data/economy';
import { city, routeLegs } from './model';
import { Confirm, Icon, ink, Money, Person, useGrid } from './pieces';
import {
  bound,
  clamp,
  closestCity,
  fit,
  network,
  regionColors,
  regionPin,
  town,
  toWorld,
  zoom,
  type Camera,
  type Point,
  type Size,
} from './geography';
import { paint, discardGround, regionOutline } from './paint';

function useTerrain() {
  const [images, setImages] = useState<HTMLImageElement[]>([]);
  useEffect(() => {
    let active = true;
    const next = [mapTerrain, classicMapTerrain].map((url) => {
      const img = new Image();
      img.onload = () => {
        if (active) setImages([...next]);
      };
      img.src = url;
      return img;
    });
    return () => {
      active = false;
    };
  }, []);
  return images;
}
const middle = ({ width, height }: Size) => ({ x: width / 2, y: height / 2 });
const separation = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Point, b: Point) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
export function Atlas({ study = false }: { study?: boolean }) {
  const {
    grid,
    choices,
    owner,
    actor,
    me,
    seat,
    open,
    result,
    pending,
    props,
  } = useGrid();
  const choosing = grid.phase === 'regions' && !study;
  const building = grid.phase === 'building' && !study && owner;
  const [area, setArea] = useState<string[]>([]);
  const [selection, select] = useState<string | null>(null);
  const [comparison, compare] = useState<string | null>(null);
  const [leg, focus] = useState<number | null>(null);
  const [hover, pointAt] = useState<string | null>(null);
  const [index, showIndex] = useState(false);
  const [showLine, showLines] = useState(false);
  const [manual, pan] = useState<Camera | null>(null);
  const [size, resize] = useState<Size>({ width: 1, height: 1 });
  const canvas = useRef<HTMLCanvasElement>(null);
  const painted = useRef('');
  const [epoch, refresh] = useState(0);
  const labels = useRef<ReturnType<typeof paint>>([]);
  const hit = (p: Point) =>
    labels.current.find(
      (b) => Math.abs(b.x - p.x) <= b.w && Math.abs(b.y - p.y) <= b.h,
    )?.id ?? closestCity(map, p, camera, size);
  const pointers = useRef(new Map<number, Point>());
  const dragging = useRef(false);
  const terrain = useTerrain();
  const map = useMemo(() => network(grid), [grid]);
  const player = me?.seatId ?? grid.actor;
  const company = player ? grid.players[player]! : null;
  const color = me ? seat(me.seatId).color : '#006477';
  const regions = choosing ? area : grid.regions;
  const selected = selection && map.index[selection]?.active ? selection : null;
  const target = selected ? map.index[selected] : null;
  const quote = grid.buildOptions.find((b) => b.cityId === selected);
  const other =
    building &&
    quote &&
    grid.buildOptions.find(
      (b) => b.cityId === comparison && b.cityId !== selected,
    );
  const action = choices('build').find((c) => c.cityId === selected);
  const edges = routeLegs(quote?.path ?? []);
  const match = choices('select-regions').find(
    (a) =>
      a.regions.length === area.length &&
      a.regions.every((r) => area.includes(r)),
  );
  const path = quote?.path ?? [];
  const own = company?.cities ?? [];
  const notable =
    grid.latest?.verb === 'build' &&
    grid.latest.cityId &&
    grid.latest.actor === grid.actor
      ? town(grid.latest.cityId)
      : null;
  const activeCities = map.cities.filter((c) => c.active);
  const home = fit(activeCities, size, Math.min(47, size.height * 0.12));
  const auto = () => {
    if (choosing) return fit(map.cities, size, 15);
    if (target) {
      if (leg !== null && edges[leg])
        return fit(
          [town(edges[leg]!.from), town(edges[leg]!.to)],
          size,
          49,
          2.6,
        );
      if (other && !showLine)
        return fit(
          [...path.map(town), target, town(other.cityId)],
          size,
          Math.min(72, size.height * 0.22),
          1.95,
        );
      if (path.length > 1)
        return fit(
          path.map(town),
          size,
          Math.min(72, size.height * 0.22),
          1.95,
        );
      return bound({ ...target, scale: Math.max(home.scale, 1.35) }, size);
    }
    if (notable && !study)
      return bound({ ...notable, scale: Math.max(home.scale, 1.06) }, size);
    if (building && own.length)
      return fit(own.map(town), size, Math.min(112, size.height * 0.25), 1.12);
    return home;
  };
  const camera = manual && !choosing ? bound(manual, size) : auto();
  const choose = (id: string | null) => {
    if (!id) compare(null);
    else if (building && quote && id !== selected) compare(quote.cityId);
    select(id);
    pan(null);
    focus(null);
    showIndex(false);
    pointAt(null);
    showLines(false);
  };
  const toggle = (id: string) => {
    if (!owner || pending) return;
    setArea((list) =>
      list.includes(id)
        ? list.filter((a) => a !== id)
        : list.length < grid.regionCount
          ? [...list, id]
          : list,
    );
  };
  const shift = (factor: number, at = middle(size)) =>
    pan(zoom(camera, size, at, factor));
  useLayoutEffect(() => {
    const node = canvas.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      if (width && height) resize({ width, height });
    });
    observer.observe(node);
    const invalidate = () => {
      painted.current = '';
      refresh((n) => n + 1);
    };
    node.addEventListener('contextrestored', invalidate);
    document.fonts?.addEventListener('loadingdone', invalidate);
    return () => {
      observer.disconnect();
      node.removeEventListener('contextrestored', invalidate);
      document.fonts?.removeEventListener('loadingdone', invalidate);
      const ctx = node.getContext('2d');
      if (ctx) discardGround(ctx);
      painted.current = '';
    };
  }, []);
  useLayoutEffect(() => {
    const c = canvas.current!.getContext('2d');
    if (!c || size.width <= 1 || c.isContextLost?.()) return;
    // New room projections can contain exactly the same public geography.
    // Invalidate both drawing and hit regions together on camera/ownership changes.
    const signature = JSON.stringify([
      epoch,
      window.devicePixelRatio,
      props.light,
      size.width,
      size.height,
      camera.x,
      camera.y,
      camera.scale,
      terrain.map((image) => [
        image.currentSrc,
        image.naturalWidth,
        image.naturalHeight,
      ]),
      grid.regions,
      grid.seatOrder.map((id) => [id, grid.players[id]!.cities]),
      grid.step,
      color,
      regions,
      choosing,
      selected,
      path,
      leg,
      hover,
    ]);
    if (painted.current === signature) return;
    labels.current = paint(c, {
      light: props.light,
      map,
      terrain,
      camera,
      size,
      color,
      step: grid.step,
      regions,
      choosing,
      selected,
      path,
      focus: leg,
      hover,
    });
    painted.current = signature;
  });
  const local = (e: { clientX: number; clientY: number }) => {
    const rect = canvas.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.x) * size.width) / rect.width,
      y: ((e.clientY - rect.y) * size.height) / rect.height,
    };
  };
  const wheel = useRef<(e: WheelEvent) => void>(() => {});
  useLayoutEffect(() => {
    wheel.current = (e) => {
      if (choosing) return;
      e.preventDefault();
      const q = local(e);
      const factor = Math.exp(
        clamp(-e.deltaY * (e.deltaMode ? 16 : 1) * 0.002, -0.5, 0.5),
      );
      pan((old) => zoom(old ?? camera, size, q, factor));
    };
  });
  useEffect(() => {
    const node = canvas.current!;
    const onWheel = (e: WheelEvent) => wheel.current(e);
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, []);
  const press = (e: Pointer) => {
    if (e.button !== 0 || pointers.current.size >= 2) return;
    if (!pointers.current.size) dragging.current = false;
    else dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
  };
  const drag = (e: Pointer) => {
    const pts = pointers.current;
    const from = pts.get(e.pointerId),
      to = local(e);
    if (!from) {
      if (e.pointerType === 'mouse' && !choosing) pointAt(hit(to));
      return;
    }
    if (!dragging.current && separation(from, to) < 5) return;
    dragging.current = true;
    pointAt(null);
    const other = [...pts.values()].find((p) => p !== from);
    pts.set(e.pointerId, to);
    if (choosing) return;
    pan((last) => {
      const before = last ?? camera;
      const now = other
        ? zoom(
            before,
            size,
            midpoint(other, from),
            separation(other, to) / Math.max(1, separation(other, from)),
          )
        : before;
      const n = (other ? 2 : 1) * now.scale;
      return bound(
        {
          ...now,
          x: now.x + (from.x - to.x) / n,
          y: now.y + (from.y - to.y) / n,
        },
        size,
      );
    });
  };
  const release = (e: Pointer) => {
    if (!pointers.current.delete(e.pointerId) || dragging.current || pending)
      return;
    const place = local(e);
    if (choosing) {
      const world = toWorld(place, camera, size);

      const ctx = canvas.current!.getContext('2d')!;
      ctx.save();
      ctx.resetTransform();
      const region = REGIONS.find((r) =>
        ctx.isPointInPath(regionOutline(r.path), world.y, 1200 - world.x),
      );
      ctx.restore();
      if (region) toggle(region.id);
      return;
    }
    const id = hit(place);
    choose(id === selected ? null : id);
  };

  const opened = target?.owners.length ?? 0;
  const title = choosing ? '选择相邻区域' : building ? '选址建房' : '德国电网';
  return (
    <div
      className={'kw-atlas' + (choosing ? ' kw-selecting' : '')}
      style={ink(color)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && (index || selected)) {
          e.preventDefault();
          if (index) showIndex(false);
          else choose(null);
        }
      }}
    >
      <div className="kw-geography" inert={index}>
        <canvas
          ref={canvas}
          aria-label={title + '。方向键平移，加减键缩放，城市册可按名称选城。'}
          tabIndex={choosing ? -1 : 0}
          onPointerDown={press}
          onPointerMove={drag}
          onPointerUp={release}
          onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
          onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
          onPointerLeave={() => pointAt(null)}
          onDoubleClick={(e) => {
            if (!choosing && !selected) shift(1.6, local(e));
          }}
          onKeyDown={(e) => {
            if (e.key === '+' || e.key === '=') shift(1.35);
            else if (e.key === '-') shift(0.75);
            else if (e.key === 'Home') pan(home);
            else if (e.key.startsWith('Arrow')) {
              const dist = 70 / camera.scale;
              pan(
                bound(
                  {
                    ...camera,
                    x:
                      camera.x +
                      (e.key === 'ArrowLeft'
                        ? -dist
                        : e.key === 'ArrowRight'
                          ? dist
                          : 0),
                    y:
                      camera.y +
                      (e.key === 'ArrowUp'
                        ? -dist
                        : e.key === 'ArrowDown'
                          ? dist
                          : 0),
                  },
                  size,
                ),
              );
            } else return;
            e.preventDefault();
          }}
        />
        {choosing ? (
          REGIONS.map((r) => {
            const pt = regionPin(r.id, camera, size);
            const on = area.includes(r.id);
            return (
              <button
                key={r.id}
                className="kw-region"
                style={{ ...ink(regionColors[r.id]!), left: pt.x, top: pt.y }}
                aria-pressed={on}
                disabled={
                  !owner || pending || (!on && area.length >= grid.regionCount)
                }
                onClick={() => toggle(r.id)}
                aria-label={r.name}
              >
                <b>{on ? <Icon name="check" /> : null}</b>
                {r.name}
              </button>
            );
          })
        ) : (
          <>
            <nav className="kw-zoom">
              <button
                aria-label="城市册"
                title="按地区查城市与费用"
                onClick={() => showIndex(true)}
              >
                <Icon name="list" />
              </button>
              <button
                aria-label="地图放大"
                title="放大"
                onClick={() => shift(1.45)}
              >
                <Icon name="plus" />
              </button>
              <button
                aria-label="地图缩小"
                title="缩小"
                onClick={() => shift(0.69)}
              >
                <Icon name="minus" />
              </button>
              <button
                aria-label="全图"
                title="显示全图"
                onClick={() => pan(home)}
              >
                <Icon name="home" />
              </button>
              <button
                aria-label="返回目标"
                title="返回目标"
                onClick={() => {
                  pan(null);
                  focus(null);
                }}
              >
                <Icon name="target" />
              </button>
            </nav>
            {!study &&
              result?.live &&
              result.verb === 'build' &&
              result.actor &&
              !manual &&
              !selected &&
              !index && (
                <Connection
                  key={result.id}
                  receipt={result}
                  size={size}
                  camera={camera}
                  color={seat(result.actor).color}
                  number={seat(result.actor).no}
                />
              )}
          </>
        )}
      </div>
      {choosing ? (
        <div className="kw-map-foot">
          <strong>
            {owner
              ? '选择相邻区域'
              : actor && (
                  <>
                    <Person seat={actor} /> 选区
                  </>
                )}
          </strong>
          <span>
            <bdi data-table-cue="value">
              {owner ? area.length + ' / ' : ''}
              {grid.regionCount} 区
            </bdi>
          </span>
          {owner && area.length === grid.regionCount && !match && (
            <b>区域需连通</b>
          )}
          <span className="kw-extra">每区 7 城</span>
          {owner && <Confirm action={match}>确定区域</Confirm>}
        </div>
      ) : target ? (
        <aside className="kw-invoice kw-paper" inert={index}>
          <div className="kw-row">
            <h2>{target.name}</h2>
            <button aria-label="取消选址" onClick={() => choose(null)}>
              <Icon name="close" />
            </button>
          </div>
          <div key={selected} className="kw-lineitems">
            {other && (
              <button
                className="kw-compare"
                onClick={() => choose(other.cityId)}
                aria-label={
                  '切换到' + city(other.cityId) + '，' + other.cost + '电币'
                }
              >
                <span>
                  ↔ {city(other.cityId)} · {other.cost} 电币
                </span>
                <span>
                  地皮 {other.buildingCost} ＋ 线路 {other.connectionCost}
                </span>
              </button>
            )}
            <div className="kw-berths">
              {Array.from({ length: 3 }, (_, n) => (
                <span
                  key={n}
                  data-occupied={!!target.owners[n]}
                  style={target.owners[n] ? ink(target.owners[n]!.color) : {}}
                  title={
                    target.owners[n]
                      ? seat(target.owners[n]!.id).name
                      : undefined
                  }
                >
                  {target.owners[n] ? (
                    <Person seat={seat(target.owners[n]!.id)} label={false} />
                  ) : n < grid.step ? (
                    10 + n * 5 + ' 币'
                  ) : (
                    '未开'
                  )}
                </span>
              ))}
            </div>
            {target.owners.length > 0 && (
              <p>
                {target.owners.map((p) => (
                  <Person key={p.id} seat={seat(p.id)} label={false} />
                ))}
                已建
              </p>
            )}
            {quote ? (
              <>
                {edges.length > 0 ? (
                  <button
                    className="kw-route"
                    aria-expanded={showLine}
                    onClick={() => showLines(!showLine)}
                  >
                    <span>{city(path[0]!)} 出发</span>
                    <span>
                      {edges.length} 段 {showLine ? '▲' : '▼'}
                    </span>
                  </button>
                ) : (
                  <p>首城免连接费</p>
                )}
                <div className="kw-legs" data-open={showLine}>
                  {edges.map((e, i) => (
                    <button
                      key={e.to}
                      onClick={() => {
                        focus(leg === i ? null : i);
                        pan(null);
                      }}
                      aria-pressed={leg === i}
                    >
                      <span>
                        {city(e.from)} → {city(e.to)}
                      </span>
                      <b>{e.cost}</b>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p>
                {own.includes(target.id)
                  ? '已在此城建房'
                  : opened >= grid.step
                    ? '本步城位已满'
                    : '暂无报价'}
              </p>
            )}
            <div className="kw-links">
              <b>邻城线路</b>
              {map.edges
                .filter(
                  (e) =>
                    (e.from === target.id || e.to === target.id) &&
                    e.a.active &&
                    e.b.active,
                )
                .map((e) => {
                  const id = e.from === target.id ? e.to : e.from;
                  return (
                    <button key={id} onClick={() => choose(id)}>
                      {city(id)} <b>{e.cost}</b>
                    </button>
                  );
                })}
            </div>
          </div>
          {quote && (
            <div className="kw-pay">
              <span>
                地皮 {quote.buildingCost} ＋ 线路 {quote.connectionCost}
              </span>
              {me ? (
                <Money cost={quote.cost} />
              ) : (
                <b>{actor && <Person seat={actor} />} 的报价</b>
              )}
              {building ? (
                <Confirm action={action}>
                  {action ? '确认建设' : '现金不足'} {quote.cost}
                </Confirm>
              ) : (
                <strong>合计 {quote.cost} 电币</strong>
              )}
            </div>
          )}
        </aside>
      ) : (
        <div className="kw-map-foot" inert={index}>
          <strong>
            {building ? (
              '点城市选址'
            ) : player ? (
              <>
                {' '}
                <Person seat={seat(player)} /> 的线路
              </>
            ) : (
              '电网全图'
            )}
          </strong>
          <span>{own.length} 城</span>
          {company && (
            <button className="kw-extra" onClick={() => open('income')}>
              满供 {income(own.length)} 电币
            </button>
          )}
          <span>终局 {grid.endThreshold} 城</span>
          {building && (
            <Confirm kind="metal" action={choices('finish')[0]}>
              结束建设
            </Confirm>
          )}
        </div>
      )}
      {index && (
        <section
          className="kw-index kw-paper"
          role="dialog"
          aria-modal="true"
          aria-label="城市册"
        >
          <div className="kw-row">
            <h2>城市册</h2>
            <span>已占 / 开放</span>
            <button
              aria-label="关闭城市册"
              autoFocus
              onClick={() => showIndex(false)}
            >
              <Icon name="close" />
            </button>
          </div>
          <div>
            {REGIONS.filter(
              (r) => !regions.length || regions.includes(r.id),
            ).map((r) => (
              <section key={r.id}>
                <h3 style={ink(regionColors[r.id]!)}>{r.name}</h3>
                <div>
                  {CITIES.filter((c) => c.region === r.id).map((c) => {
                    const option = grid.buildOptions.find(
                      (b) => b.cityId === c.id,
                    );
                    const count = map.index[c.id]!.owners.length;
                    return (
                      <button
                        key={c.id}
                        onClick={() => choose(c.id)}
                        aria-pressed={selected === c.id}
                        data-city={c.id}
                      >
                        <b>{c.name}</b>
                        <span>
                          {count}/{grid.step}
                        </span>
                        <span>
                          {option
                            ? option.cost + ' 电币'
                            : own.includes(c.id)
                              ? '己方'
                              : '查看'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
