import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from 'react';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  GERMANY_EDGES,
  GERMANY_REGIONS,
} from '../data/germany';
import type { Phase } from '../types';
import { OverlayPanel } from '@tablemax/web-host';
import {
  MAP_FRAME,
  MIN_MAP_ZOOM,
  NO_INSETS,
  initialCamera,
  cameraScale,
  mapProjection,
  clampCamera,
  focusCamera,
  constructionCamera,
  panCamera,
  surfacePoint,
  pinchCamera,
  zoomCamera,
  safeMapRect,
  focusVisible,
  wheelZoomTarget,
  type MapCamera,
  type MapSurface,
} from './map-camera';
import {
  MAP_CITIES,
  POSITIONS,
  layoutHouses,
  mapLabels,
  onPreview,
  visibleRect,
} from './map-layout';
import { GridOverview } from './GridOverview';
import './map-polish.css';
import { classicMapTerrain } from '../../../assets/games/power-grid/catalog';

// The classic board rotates; decorative terrain extends beyond its unchanged coordinates.
const MAP_WIDTH = MAP_FRAME.width;
const MAP_HEIGHT = MAP_FRAME.height;
const TERRAIN_ROTATION = `translate(${BOARD_HEIGHT} 0) rotate(90)`;
type MapView = 'board' | 'clear';
type MapRole = 'host' | 'public' | 'player';
const VIEW_EVENT = 'tablemax-power-grid-map-view';
const volatileViews = new Map<string, MapView>();

function viewKey(role: MapRole) {
  // Browser storage already separates devices; resizing must not change a preference.
  return `tablemax.power-grid.map-view.${role}`;
}
function savedView(role: MapRole): MapView {
  if (typeof window === 'undefined') return 'board';
  const key = viewKey(role);
  try {
    const suffixes =
      role === 'player' ? ['phone', 'desktop'] : ['desktop', 'phone'];
    for (const candidate of [
      key,
      ...suffixes.map((suffix) => `${key}.${suffix}`),
    ]) {
      const value = window.localStorage.getItem(candidate);
      if (value === 'board' || value === 'clear') return value;
    }
  } catch {
    /* The view also works when browser storage is unavailable. */
  }
  return volatileViews.get(key) ?? 'board';
}
function subscribeView(update: () => void) {
  window.addEventListener('storage', update);
  window.addEventListener(VIEW_EVENT, update);
  return () => {
    window.removeEventListener('storage', update);
    window.removeEventListener(VIEW_EVENT, update);
  };
}
export interface MapNetwork {
  seatId: string;
  cities: readonly string[];
  color: string;
  name: string;
  seatNumber?: number;
}
function SeatSymbol({ seatNumber }: { seatNumber: number }) {
  switch (seatNumber) {
    case 1:
      return <circle r="2.8" />;
    case 2:
      return <path d="M0-3.5 3.5 0 0 3.5-3.5 0Z" />;
    case 3:
      return <rect x="-3" y="-3" width="6" height="6" />;
    case 4:
      return <path d="M0-3.8 3.8 3H-3.8Z" />;
    case 5:
      return <path d="M-1-4H1V-1H4V1H1V4H-1V1H-4V-1H-1Z" />;
    default:
      return (
        <path
          d="M-3-3 3 3M3-3-3 3"
          fill="none"
          stroke="#fffce6"
          strokeWidth="2"
        />
      );
  }
}
export function House({
  color,
  x = 0,
  y = 0,
  seatNumber,
  current = false,
}: {
  color: string;
  x?: number;
  y?: number;
  seatNumber?: number;
  current?: boolean;
}) {
  return (
    <g
      transform={`translate(${x} ${y})`}
      className={current ? 'pg-map-house--current' : undefined}
    >
      <path d="M-10 3 1-7 13 3 13 14 9 16H-9Z" fill="#261c13" opacity=".3" />
      <path
        d="M-11 0 0-10 8-11 13 0 13 11 8 14H-10Z"
        fill={color}
        stroke="#2b271c"
        strokeWidth="1.4"
      />
      <path d="M-10 1-2-8 8 1V13H-10Z" fill={color} />
      <path d="M8 1 13-1V11L8 14Z" fill="#230e00" opacity=".35" />
      <path
        d="M-11 1-2-9 4-12 14-2 8 2-2-7-11 3Z"
        fill={color}
        stroke="#25241c"
        strokeLinejoin="round"
        strokeWidth="1.25"
      />
      <path d="M-2-9 4-12 13-2 8 0Z" fill="#ffedb8" opacity=".45" />
      <path
        d="M-9 1-2-6 6 1M-8 3V11"
        stroke="white"
        opacity=".45"
        strokeWidth="1.2"
        fill="none"
      />
      {current && (
        <path
          d="M-11 16H11"
          stroke="#173844"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )}
      {seatNumber ? (
        <g
          transform="translate(-1 5) scale(1.08)"
          fill="#fffdf0"
          stroke="#17221d"
          strokeWidth=".6"
        >
          <SeatSymbol seatNumber={seatNumber} />
        </g>
      ) : (
        <path d="M-5 1H-1V5H-5Z" fill="#fff9cf" />
      )}
    </g>
  );
}
export function GermanyMap({
  regions,
  networks,
  selected,
  select,
  available = [],
  preview = [],
  planning = false,
  frozen = false,
  terrain,
  phase,
  step = 1,
  actor = null,
  role = 'public',
  previewRegions = false,
  viewport,
  onViewportChange,
  focus,
  contextKey = '',
  animateFocus = true,
  avoidDrawers = false,
  selectionRequest = 0,
  selectionColor = '#167b85',
  zoomInFooter = false,
  onFocusOccluded,
}: {
  regions: readonly string[];
  networks: readonly MapNetwork[];
  selected: string | null;
  select(city: string): void;
  available?: readonly string[];
  preview?: readonly string[];
  planning?: boolean;
  frozen?: boolean;
  terrain?: string;
  phase?: Phase;
  step?: 1 | 2 | 3;
  actor?: string | null;
  role?: MapRole;
  previewRegions?: boolean;
  zoomInFooter?: boolean;
  viewport?: MapCamera;
  onViewportChange?(value: MapCamera): void;
  focus?: {
    key: string;
    cities?: readonly string[];
    regions?: readonly string[];
  };
  contextKey?: string;
  animateFocus?: boolean;
  avoidDrawers?: boolean;
  selectionRequest?: number;
  selectionColor?: string;
  onFocusOccluded?(): void;
}) {
  const definitionId = useId().replace(/:/g, '');
  const paperId = `${definitionId}-paper`;
  const terrainBlendId = `${definitionId}-terrain-blend`;
  const terrainEdgeId = `${definitionId}-terrain-edge`;
  const mapView = useSyncExternalStore(
    subscribeView,
    () => savedView(role),
    () => 'board' as MapView,
  );
  const changeView = (value: MapView) => {
    const key = viewKey(role);
    volatileViews.set(key, value);
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* Local-only preference. */
    }
    window.dispatchEvent(new Event(VIEW_EVENT));
  };
  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{
    camera: MapCamera;
    startX: number;
    startY: number;
    distance: number;
    midpoint: { x: number; y: number };
    moved: boolean;
    houseCity: string | null;
  } | null>(null);
  const [localCamera, setLocalCamera] = useState(initialCamera);
  const [surface, setSurface] = useState<MapSurface>({
    width: 0,
    height: 0,
    insets: NO_INSETS,
  });
  const [moving, setMoving] = useState(false);
  const [inspect, setInspect] = useState<'city' | 'overview' | null>(null);
  const camera = viewport ?? localCamera;
  const setCamera = onViewportChange ?? setLocalCamera;
  const wheelFrame = useRef<number | null>(null);
  const cancelWheel = () => {
    if (wheelFrame.current === null) return;
    cancelAnimationFrame(wheelFrame.current);
    wheelFrame.current = null;
  };
  const liveCamera = useRef({ camera, surface, setCamera });
  useEffect(() => {
    liveCamera.current = { camera, surface, setCamera };
  }, [camera, surface, setCamera]);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let targetZoom: number | null = null;
    let anchor = { x: 0, y: 0 },
      previousTime = 0;
    const tick = (time: number) => {
      const live = liveCamera.current;
      const difference = targetZoom! - live.camera.zoom;
      const reduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      const fraction = reduced
        ? 1
        : 1 - Math.exp(-Math.min(32, time - previousTime || 16) / 45);
      const value =
        Math.abs(difference) < 0.0005
          ? targetZoom!
          : live.camera.zoom + difference * fraction;
      const next = zoomCamera(live.camera, live.surface, value, anchor);
      liveCamera.current = { ...live, camera: next };
      live.setCamera(next);
      previousTime = time;
      if (Math.abs(targetZoom! - value) > 0.0005)
        wheelFrame.current = requestAnimationFrame(tick);
      else {
        wheelFrame.current = null;
        targetZoom = null;
      }
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const live = liveCamera.current,
        rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      setMoving(false);
      const position = surfacePoint(live.surface, rect, {
        x: event.clientX,
        y: event.clientY,
      });
      if (!position) return;
      anchor = position;
      if (wheelFrame.current === null) targetZoom = live.camera.zoom;
      targetZoom = wheelZoomTarget(
        targetZoom ?? live.camera.zoom,
        event.deltaY,
        event.deltaMode,
        rect.height,
      );
      if (wheelFrame.current === null) {
        previousTime = 0;
        wheelFrame.current = requestAnimationFrame(tick);
      }
    };
    const activePointers = pointers.current;
    const cancel = () => {
      cancelWheel();
      activePointers.clear();
      drag.current = null;
    };
    element.addEventListener('wheel', wheel, { passive: false });
    document.addEventListener('visibilitychange', cancel);
    window.addEventListener('pagehide', cancel);
    return () => {
      element.removeEventListener('wheel', wheel);
      document.removeEventListener('visibilitychange', cancel);
      window.removeEventListener('pagehide', cancel);
      cancel();
    };
  }, []);
  const scale = camera.zoom;
  const focusMemory = useRef('');
  const contextMemory = useRef(contextKey);
  const selectionMemory = useRef(selectionRequest);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const board = avoidDrawers ? element.closest('[data-map-table]') : null;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const width = element.clientWidth,
        height = element.clientHeight;
      const sx = rect.width ? width / rect.width : 1,
        sy = rect.height ? height / rect.height : 1;
      const insets = {
        ...NO_INSETS,
        ...(avoidDrawers ? { left: 52, right: 52 } : {}),
      };
      board
        ?.querySelectorAll<HTMLElement>('[data-map-obstacle]')
        .forEach((drawer) => {
          if (drawer.hidden || drawer.dataset.drawerOpen === 'false') return;
          const parent = board!.getBoundingClientRect();
          const left =
            (parent.left - rect.left) * sx +
            board!.clientLeft +
            drawer.offsetLeft;
          const top =
            (parent.top - rect.top) * sy + board!.clientTop + drawer.offsetTop;
          const edge = drawer.dataset.mapObstacle as keyof typeof insets;
          if (edge === 'left')
            insets.left = Math.max(
              0,
              left +
                (Number(drawer.dataset.mapObstacleWidth) ||
                  drawer.offsetWidth) +
                12,
            );
          if (edge === 'right') insets.right = Math.max(0, width - left + 12);
          if (edge === 'bottom') insets.bottom = Math.max(0, height - top + 12);
        });
      setSurface((previous) =>
        previous.width === width &&
        previous.height === height &&
        JSON.stringify(previous.insets) === JSON.stringify(insets)
          ? previous
          : { width, height, insets },
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    board
      ?.querySelectorAll('[data-map-obstacle]')
      .forEach((drawer) => observer.observe(drawer));
    const mutation = new MutationObserver(measure);
    if (board)
      mutation.observe(board, {
        subtree: true,
        attributes: true,
        attributeFilter: [
          'hidden',
          'data-drawer-open',
          'data-map-obstacle-width',
        ],
      });
    return () => {
      observer.disconnect();
      mutation.disconnect();
    };
  }, [avoidDrawers]);
  const focusKey = focus?.key ?? '';
  const focusCities = focus?.cities?.join(',') ?? '';
  const routeOrigin = preview.length > 1 ? preview[0] : undefined;
  const legalCities = planning && !selected ? available.join(',') : '';
  const focusRegions = focus?.regions?.join(',') ?? '';
  useEffect(() => {
    if (!surface.width || !surface.height) return;
    const memory = `${contextKey}:${focusKey}:${legalCities}:${surface.width}:${surface.height}:${JSON.stringify(surface.insets)}:${camera.follow}:${selectionRequest}`;
    if (focusMemory.current === memory) return;
    const newContext = contextMemory.current !== contextKey;
    const first = !focusMemory.current || newContext;
    const clearedSelection =
      selectionMemory.current !== selectionRequest && selected === null;
    const explicitSelection =
      selectionMemory.current !== selectionRequest &&
      selected !== null &&
      POSITIONS[selected] !== undefined;
    const points = explicitSelection
      ? [POSITIONS[selected!]!]
      : focusCities
        ? focusCities
            .split(',')
            .map((id) => POSITIONS[id])
            .filter(
              (point): point is NonNullable<typeof point> =>
                point !== undefined,
            )
        : focusRegions
          ? MAP_CITIES.filter((city) =>
              focusRegions.split(',').includes(city.region),
            )
          : [];
    const targets = legalCities
      ? legalCities
          .split(',')
          .map((id) => POSITIONS[id]!)
          .filter(Boolean)
      : [];
    const focusDraft =
      planning && selected && (explicitSelection || camera.follow);
    const next =
      !clearedSelection && focusDraft
        ? constructionCamera(
            camera,
            surface,
            [POSITIONS[selected]!],
            true,
            routeOrigin ? POSITIONS[routeOrigin] : undefined,
          )
        : !clearedSelection && camera.follow && targets.length
          ? constructionCamera(camera, surface, targets, false)
          : !clearedSelection &&
              (camera.follow || explicitSelection) &&
              points.length
            ? focusCamera(camera, surface, points)
            : clampCamera(camera, surface);
    const request = requestAnimationFrame(() => {
      contextMemory.current = contextKey;
      focusMemory.current = memory;
      selectionMemory.current = selectionRequest;
      if (
        !clearedSelection &&
        (camera.follow || explicitSelection) &&
        points.length === 1 &&
        !focusVisible(next, surface, points[0]!)
      )
        onFocusOccluded?.();
      setMoving(
        !first &&
          !planning &&
          animateFocus &&
          camera.follow &&
          points.length > 0,
      );
      if (
        next.center.x !== camera.center.x ||
        next.center.y !== camera.center.y ||
        next.zoom !== camera.zoom
      )
        setCamera(next);
    });
    return () => cancelAnimationFrame(request);
  }, [
    contextKey,
    focusKey,
    focusCities,
    focusRegions,
    legalCities,
    routeOrigin,
    planning,
    surface,
    camera,
    setCamera,
    animateFocus,
    selected,
    selectionRequest,
    onFocusOccluded,
  ]);
  const displayScale = Math.max(0.01, cameraScale(surface, scale));
  const frameBounds = mapProjection(
    surface,
    camera.center,
    displayScale,
  )?.bounds;
  const pickCity = (id: string, toggle = false) => {
    if (frozen) return;
    setMoving(false);
    if (toggle && id === selected && id) {
      select('');
      return;
    }
    if (!planning && POSITIONS[id] && surface.width && surface.height)
      setCamera(focusCamera(camera, surface, [POSITIONS[id]!]));
    select(id);
  };
  const typeSize = Math.max(
    16,
    Math.min(25, Math.min(surface.width / 118, surface.height / 68)),
  );
  const labelSize = typeSize / displayScale;
  const routeLabelSize =
    (typeSize + 2.5 * Math.log2(Math.max(1, camera.zoom))) / displayScale;
  const safe = safeMapRect(surface);
  const labelBounds = visibleRect(surface, camera.center, displayScale, safe);
  const houses = layoutHouses(networks, regions, displayScale);
  const building = phase === undefined || phase === 'building';
  const labels = mapLabels({
    selected,
    regions,
    available,
    preview,
    displayScale,
    clear: mapView === 'clear',
    building,
    houseBounds: houses.bounds,
    visible: labelBounds,
    routeFontSize: routeLabelSize,
    cityFontSize: typeSize,
    regionMode: phase === 'regions',
    obstacles: avoidDrawers
      ? [
          {
            x: labelBounds.x,
            y: labelBounds.y,
            width: 193 / displayScale,
            height: 65 / displayScale,
          },
          ...(surface.insets.bottom
            ? []
            : [
                {
                  x: labelBounds.x + labelBounds.width * 0.28,
                  y: labelBounds.y,
                  width: labelBounds.width * 0.44,
                  height: 64 / displayScale,
                },
              ]),
          {
            x: labelBounds.x,
            y: labelBounds.y + labelBounds.height - 66 / displayScale,
            width: 304 / displayScale,
            height: 66 / displayScale,
          },
          {
            x: labelBounds.x + labelBounds.width - 225 / displayScale,
            y: labelBounds.y + labelBounds.height - 62 / displayScale,
            width: 225 / displayScale,
            height: 62 / displayScale,
          },
        ]
      : [],
  });
  const occupantsFor = (cityId: string) =>
    networks.filter((network) => network.cities.includes(cityId));
  const zoom = (value: number) => {
    cancelWheel();
    setMoving(false);
    setCamera(zoomCamera(camera, surface, value));
  };
  const pointerDown = (event: PointerEvent<SVGSVGElement>) => {
    cancelWheel();
    if (pointers.current.size >= 2 || event.button !== 0) return;
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    event.currentTarget.setPointerCapture(event.pointerId);
    const points = [...pointers.current.values()];
    drag.current = {
      camera,
      startX: event.clientX,
      startY: event.clientY,
      midpoint:
        points.length === 2
          ? {
              x: (points[0]!.x + points[1]!.x) / 2,
              y: (points[0]!.y + points[1]!.y) / 2,
            }
          : { x: event.clientX, y: event.clientY },
      distance:
        points.length === 2
          ? Math.hypot(points[0]!.x - points[1]!.x, points[0]!.y - points[1]!.y)
          : 0,
      moved: points.length > 1,
      houseCity:
        event.target instanceof Element
          ? (event.target
              .closest(
                '.pg-map-house-marker,.pg-map-city-label,.pg-map-city-frame,.pg-map-base',
              )
              ?.closest('[data-city]')
              ?.getAttribute('data-city') ?? null)
          : null,
    };
    setMoving(false);
  };
  const pointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(event.pointerId) || !drag.current) return;
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const points = [...pointers.current.values()],
      state = drag.current;
    const rect = frame.current!.getBoundingClientRect();
    const start = surfacePoint(surface, rect, state.midpoint);
    if (!start) return;
    if (points.length === 2) {
      const midpoint = surfacePoint(surface, rect, {
        x: (points[0]!.x + points[1]!.x) / 2,
        y: (points[0]!.y + points[1]!.y) / 2,
      });
      if (!midpoint || !state.distance) return;
      const distance = Math.hypot(
        points[0]!.x - points[1]!.x,
        points[0]!.y - points[1]!.y,
      );
      setCamera(
        pinchCamera(
          state.camera,
          surface,
          start,
          midpoint,
          distance / state.distance,
        ),
      );
      state.moved = true;
    } else {
      const at = surfacePoint(surface, rect, points[0]!);
      if (!at) return;
      if (
        Math.hypot(event.clientX - state.startX, event.clientY - state.startY) >
        5
      )
        state.moved = true;
      if (state.moved)
        setCamera(
          panCamera(state.camera, surface, at.x - start.x, at.y - start.y),
        );
    }
  };
  const pointerUp = (event: PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    const moved =
      !drag.current ||
      drag.current.moved ||
      pointers.current.size > 1 ||
      Math.hypot(
        event.clientX - drag.current.startX,
        event.clientY - drag.current.startY,
      ) > 5;
    pointers.current.delete(event.pointerId);
    if (pointers.current.size) {
      const point = [...pointers.current.values()][0]!;
      drag.current = {
        camera,
        startX: point.x,
        startY: point.y,
        distance: 0,
        midpoint: point,
        moved: true,
        houseCity: null,
      };
      return;
    }
    if (!moved && !frozen && event.type === 'pointerup') {
      const houseCity = drag.current?.houseCity;
      if (houseCity && regions.includes(POSITIONS[houseCity]!.region)) {
        pickCity(houseCity, true);
        if (pointers.current.size === 0) drag.current = null;
        return;
      }
      const transform = event.currentTarget.getScreenCTM();
      if (transform) {
        const point = event.currentTarget.createSVGPoint();
        point.x = event.clientX;
        point.y = event.clientY;
        const position = point.matrixTransform(transform.inverse());
        const candidates = MAP_CITIES.filter((city) =>
          regions.includes(city.region),
        )
          .map((city) => ({
            city,
            distance: Math.hypot(position.x - city.x, position.y - city.y),
          }))
          .sort((a, b) => a.distance - b.distance);
        if (
          candidates[0] &&
          candidates[0].distance <= Math.max(35, 22 / displayScale)
        )
          pickCity(candidates[0].city.id, true);
        else select('');
      }
    }
    if (pointers.current.size === 0) drag.current = null;
  };
  const selectedCity = selected ? POSITIONS[selected] : null;
  const selectedOccupants = selectedCity ? occupantsFor(selectedCity.id) : [];
  const cityInfo = selectedCity && (
    <div className="pg-map-city-information" data-map-selection-preserve>
      <div className="pg-city-slots" aria-label="城市位置费用图例">
        <strong>城位费 E</strong>
        <div className="pg-city-slot-values">
          {[10, 15, 20].map((price, index) => {
            const occupied = selectedOccupants.length > index,
              locked = index >= step;
            const state = occupied ? '已占' : locked ? '未开放' : '可用';
            return (
              <span
                key={price}
                className={`${occupied ? 'occupied' : ''} ${locked ? 'pg-map-slot--locked' : ''}`}
                title={`第${index + 1}个位置，${price}电币，${state}`}
              >
                <b>
                  {price}
                  {locked && (
                    <svg
                      className="pg-map-lock"
                      viewBox="0 0 16 16"
                      aria-hidden="true"
                    >
                      <path d="M5 7V5a3 3 0 0 1 6 0v2M3 7h10v7H3Z" />
                    </svg>
                  )}
                </b>
                <span className="pg-map-slot-state">{state}</span>
              </span>
            );
          })}
        </div>
      </div>
      <div className="pg-map-occupancy" aria-label="当前城市公开占用">
        <strong>已建 {selectedOccupants.length} 家</strong>
        {selectedOccupants.map((network) => (
          <span
            className={`pg-map-occupant ${actor === network.seatId ? 'pg-map-occupant--current' : ''}`}
            key={network.seatId}
            title={`${network.seatNumber ?? networks.indexOf(network) + 1}号 ${network.name}${actor === network.seatId ? '，当前行动公司' : ''}`}
          >
            <span
              className="pg-map-seat"
              style={{
                backgroundColor: network.color,
                color: network.color === '#f5c92b' ? '#26332a' : '#fff',
              }}
            >
              {network.seatNumber ?? networks.indexOf(network) + 1}
            </span>
            <svg
              className="pg-map-seat-symbol"
              viewBox="-5 -5 10 10"
              aria-hidden="true"
            >
              <SeatSymbol
                seatNumber={network.seatNumber ?? networks.indexOf(network) + 1}
              />
            </svg>
            <span className="pg-map-occupant-name">{network.name}</span>
          </span>
        ))}
      </div>
    </div>
  );
  const linkPrices = selectedCity && (
    <dl className="pg-adjacent">
      {GERMANY_EDGES.flatMap(({ from, to, cost }) => {
        const other = from === selected ? to : to === selected ? from : null;
        if (!other || !regions.includes(POSITIONS[other]!.region)) return [];
        return [
          <div key={other} data-connection={other}>
            <dt>{POSITIONS[other]!.name}</dt>
            <dd>{cost} E</dd>
          </div>,
        ];
      })}
    </dl>
  );
  const overviewButton = (
    <button
      type="button"
      className="pg-overview-trigger"
      aria-label="查看电网全图"
      aria-haspopup="dialog"
      onClick={() => setInspect('overview')}
    >
      全图
    </button>
  );
  const switchView = (
    <div className="pg-map-view-switch" role="group" aria-label="地图视图">
      <button
        type="button"
        aria-pressed={mapView === 'board'}
        onClick={() => changeView('board')}
      >
        棋盘
      </button>
      <button
        type="button"
        aria-pressed={mapView === 'clear'}
        onClick={() => changeView('clear')}
      >
        清晰
      </button>
      {!zoomInFooter && overviewButton}
    </div>
  );
  const detailsButton = selectedCity && (
    <button
      type="button"
      className="pg-map-detail-trigger"
      title="城位与相邻线路费用"
      aria-label={selectedCity.name + '城市详情'}
      aria-haspopup="dialog"
      onClick={() => setInspect('city')}
    >
      城位
    </button>
  );
  const zoomControls = (
    <div className="pg-map-zoom" aria-label="地图缩放">
      {zoomInFooter && switchView}
      {planning && detailsButton
        ? detailsButton
        : zoomInFooter && overviewButton}
      <button
        type="button"
        aria-label="放大地图"
        disabled={scale >= 4}
        onClick={() => zoom(scale + 0.4)}
      >
        ＋
      </button>
      <button
        type="button"
        aria-label="缩小地图"
        disabled={scale <= MIN_MAP_ZOOM}
        onClick={() => zoom(scale - 0.4)}
      >
        −
      </button>
      <button
        type="button"
        onClick={() => {
          cancelWheel();
          setMoving(false);
          setCamera(
            clampCamera({ ...initialCamera(), follow: false }, surface),
          );
        }}
      >
        复位
      </button>
      {!camera.follow && (
        <button
          type="button"
          aria-label="恢复跟随"
          onClick={() => setCamera({ ...camera, follow: true })}
        >
          跟随
        </button>
      )}
    </div>
  );
  return (
    <section
      className="pg-map-panel pg-map-polished"
      aria-label="德国电网地图"
      data-map-view={mapView}
      data-map-plan={planning}
      data-map-phase={phase ?? 'building'}
      data-map-follow={camera.follow}
      data-map-zoom={scale}
      data-map-center={`${camera.center.x},${camera.center.y}`}
      style={
        {
          '--pg-selection-color': selectionColor,
          '--pg-map-left-inset': `${surface.insets.left}px`,
          '--pg-map-right-inset': `${surface.insets.right}px`,
          '--pg-map-bottom-inset': `${surface.insets.bottom}px`,
        } as React.CSSProperties
      }
    >
      <div className="pg-map-frame" ref={frame}>
        <svg
          className="pg-map"
          role="group"
          aria-label="德国地图，42座城市和连接费用"
          viewBox={`${MAP_FRAME.x} ${MAP_FRAME.y} ${MAP_FRAME.width} ${MAP_FRAME.height}`}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={pointerUp}
          onLostPointerCapture={pointerUp}
          style={{
            width: MAP_FRAME.width * displayScale,
            height: MAP_FRAME.height * displayScale,
            transformOrigin: '0 0',
            transform: `translate(${frameBounds?.x ?? 0}px,${frameBounds?.y ?? 0}px)`,
            transition:
              moving && animateFocus ? 'transform 320ms ease-out' : 'none',
          }}
        >
          <defs>
            <linearGradient id={terrainEdgeId}>
              <stop stopColor="#000" />
              <stop offset="1" stopColor="#000" stopOpacity="0" />
            </linearGradient>
            <mask
              id={terrainBlendId}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="1200"
              height="900"
            >
              <rect width="1200" height="900" fill="#fff" />
              <rect width="36" height="900" fill={`url(#${terrainEdgeId})`} />
              <rect
                width="36"
                height="900"
                fill={`url(#${terrainEdgeId})`}
                transform="translate(1200 900) rotate(180)"
              />
              <rect
                width="36"
                height="1200"
                fill={`url(#${terrainEdgeId})`}
                transform="translate(1200 0) rotate(90)"
              />
              <rect
                width="36"
                height="1200"
                fill={`url(#${terrainEdgeId})`}
                transform="translate(0 900) rotate(-90)"
              />
            </mask>
            <pattern
              id={paperId}
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <rect width="12" height="12" fill="#e6d6aa" />
              <path d="M0 6H12M6 0V12" stroke="#9e8657" strokeOpacity=".05" />
            </pattern>
            <linearGradient id={definitionId + '-base'} x2="0" y2="1">
              <stop stopColor="#fffef1" />
              <stop offset=".5" stopColor="#f6e8c2" />
              <stop offset="1" stopColor="#ceb78a" />
            </linearGradient>
            <linearGradient id={definitionId + '-sky'} x2=".4" y2="1">
              <stop stopColor="#fff5c2" stopOpacity=".16" />
              <stop offset=".6" stopColor="#fff6d4" stopOpacity="0" />
              <stop offset="1" stopColor="#172f33" stopOpacity=".15" />
            </linearGradient>
          </defs>
          <rect
            x={MAP_FRAME.x}
            y={MAP_FRAME.y}
            width={MAP_WIDTH}
            height={MAP_HEIGHT}
            rx="28"
            fill={mapView === 'board' ? `url(#${paperId})` : '#edf0e3'}
          />
          {mapView === 'board' && terrain && (
            <image
              className="pg-map-terrain"
              href={terrain}
              x={MAP_FRAME.x}
              y={MAP_FRAME.y}
              width={MAP_WIDTH}
              height={MAP_HEIGHT}
              preserveAspectRatio="none"
            />
          )}
          {mapView === 'board' && terrain && (
            <g mask={`url(#${terrainBlendId})`}>
              <image
                className="pg-map-terrain pg-map-terrain-core"
                href={classicMapTerrain}
                width={BOARD_WIDTH}
                height={BOARD_HEIGHT}
                preserveAspectRatio="none"
                transform={TERRAIN_ROTATION}
              />
            </g>
          )}
          {(mapView === 'clear' || !terrain) &&
            GERMANY_REGIONS.map((region) => (
              <path
                key={region.id}
                data-region={region.id}
                data-region-selected={regions.includes(region.id)}
                d={region.path}
                fill={region.color}
                fillOpacity={regions.includes(region.id) ? '.55' : '.14'}
                stroke="#596955"
                strokeOpacity={phase === 'regions' ? '.9' : '.48'}
                strokeWidth={phase === 'regions' ? 5 : 2.5}
                transform={TERRAIN_ROTATION}
              />
            ))}
          {mapView === 'board' && terrain && building && (
            <rect
              x={MAP_FRAME.x}
              y={MAP_FRAME.y}
              width={MAP_WIDTH}
              height={MAP_HEIGHT}
              fill="#fffcec"
              fillOpacity=".12"
            />
          )}
          {mapView === 'board' &&
            terrain &&
            phase === 'regions' &&
            GERMANY_REGIONS.map((region) => (
              <path
                key={region.id}
                d={region.path}
                data-region={region.id}
                data-region-selected={regions.includes(region.id)}
                fill={regions.includes(region.id) ? region.color : '#fffef5'}
                fillOpacity={regions.includes(region.id) ? '.16' : '.78'}
                stroke={regions.includes(region.id) ? '#234d3a' : '#fffdf2'}
                strokeOpacity=".95"
                strokeWidth={regions.includes(region.id) ? '8' : '3'}
                transform={TERRAIN_ROTATION}
              />
            ))}
          {mapView === 'board' && terrain && (
            <>
              <rect
                x={MAP_FRAME.x}
                y={MAP_FRAME.y}
                width={MAP_WIDTH}
                height={MAP_HEIGHT}
                fill={'url(#' + definitionId + '-sky)'}
                pointerEvents="none"
              />
              {phase !== 'regions' &&
                GERMANY_REGIONS.filter((r) => !regions.includes(r.id)).map(
                  (r) => (
                    <path
                      key={r.id}
                      d={r.path}
                      transform={TERRAIN_ROTATION}
                      fill="#f3efe3"
                      fillOpacity=".55"
                      stroke="#554d41"
                      strokeDasharray="5 6"
                      strokeOpacity=".38"
                      strokeWidth="2"
                    />
                  ),
                )}
            </>
          )}
          <g className="pg-map-routes">
            {GERMANY_EDGES.map((edge) => {
              const a = POSITIONS[edge.from]!,
                b = POSITIONS[edge.to]!;
              const active =
                  regions.includes(a.region) && regions.includes(b.region),
                paid = onPreview(preview, a.id, b.id);
              const d = 'M' + a.x + ' ' + a.y + 'L' + b.x + ' ' + b.y;
              return (
                <g
                  key={`${edge.from}-${edge.to}`}
                  opacity={active ? 1 : 0.12}
                  data-charge={paid || undefined}
                  data-rate={edge.cost}
                  data-map-edge={`${edge.from}:${edge.to}`}
                >
                  <path
                    d={d}
                    stroke={paid ? '#2b2118' : '#453427'}
                    strokeWidth={paid ? 11 : building ? 6 : 4}
                    fill="none"
                    strokeLinecap="round"
                  />
                  <path
                    d={d}
                    stroke={paid ? '#fff4c4' : building ? '#fbe3a0' : '#f2d697'}
                    strokeWidth={paid ? 8 : building ? 3.4 : 2.2}
                    strokeLinecap="round"
                    fill="none"
                  />
                  {paid && (
                    <path
                      d={d}
                      stroke={selectionColor}
                      strokeWidth="4.5"
                      strokeDasharray="9 5"
                      fill="none"
                    />
                  )}
                </g>
              );
            })}
            {GERMANY_EDGES.map((edge, index) => {
              const label = labels.routes.get(index);
              const selectedEdge = onPreview(preview, edge.from, edge.to);
              const adjacent = selected === edge.from || selected === edge.to;
              return (
                label && (
                  <g
                    key={`${edge.from}-${edge.to}`}
                    data-tariff={edge.from + ':' + edge.to}
                    data-adjacent={adjacent || undefined}
                    className={`pg-map-route-label ${selectedEdge ? 'pg-map-route-label--selected' : ''}`}
                  >
                    <line
                      x1={label.anchorX}
                      y1={label.anchorY}
                      x2={label.x + label.width / 2}
                      y2={label.y + label.height / 2}
                      stroke={selectedEdge ? '#5c3414' : '#51482f'}
                      strokeWidth={(selectedEdge ? 2 : 1) / displayScale}
                    />
                    <rect
                      x={label.x}
                      y={label.y}
                      width={label.width}
                      height={label.height}
                      rx={label.height * 0.48}
                      fill={
                        selectedEdge
                          ? '#ffd553'
                          : adjacent
                            ? '#fff9dc'
                            : '#fffdf2'
                      }
                      stroke={
                        selectedEdge
                          ? '#342715'
                          : adjacent
                            ? '#66441f'
                            : '#765935'
                      }
                      strokeWidth={(selectedEdge ? 2 : 1) / displayScale}
                    />
                    <text
                      x={label.x + label.width / 2}
                      y={label.y + label.height / 2}
                      fontSize={routeLabelSize}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#282d22"
                      fontWeight="700"
                    >
                      {edge.cost}
                    </text>
                  </g>
                )
              );
            })}
          </g>
          {MAP_CITIES.map((city) => {
            const occupants = occupantsFor(city.id),
              active = regions.includes(city.region),
              isSelected = selected === city.id,
              enabled = available.includes(city.id);
            const slim = !isSelected && !enabled && occupants.length < 2;
            const label = labels.cities.get(city.id);
            return (
              <g
                key={city.id}
                data-city={city.id}
                data-buildable={enabled || undefined}
                data-occupied={occupants.length}
                role="button"
                tabIndex={active ? 0 : -1}
                aria-label={`${city.name} ${city.nameDe}，${enabled ? '可建，' : ''}${occupants.length}家已建设${occupants.length ? `：${occupants.map((network) => `${network.seatNumber ?? networks.indexOf(network) + 1}号 ${network.name}`).join('、')}` : ''}`}
                aria-pressed={isSelected}
                className={`pg-map-city ${isSelected ? 'pg-map-city--selected' : ''}`}
                onKeyDown={(event) => {
                  if (active && (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault();
                    if (!event.repeat) pickCity(city.id, true);
                  }
                }}
                transform={`translate(${city.x},${city.y})`}
                opacity={active ? 1 : 0.24}
              >
                <title>
                  {city.name} {city.nameDe}
                </title>
                <circle
                  r={Math.max(35, 22 / displayScale)}
                  fill="transparent"
                  pointerEvents="none"
                />
                <g
                  className="pg-map-base"
                  transform={slim ? 'scale(.82 1)' : undefined}
                >
                  <rect
                    x="-29"
                    y="-10"
                    width="59"
                    height="27"
                    rx="7"
                    fill="#422d1c"
                    opacity=".48"
                  />
                  <rect
                    x="-29"
                    y="-12"
                    width="58"
                    height="27"
                    rx="6"
                    fill="#896942"
                    stroke="#4b3525"
                    strokeWidth="1.25"
                  />
                </g>
                <rect
                  className="pg-map-city-frame"
                  x={slim ? -24 : -29}
                  y="-14"
                  width={slim ? 48 : 58}
                  height="26"
                  rx="6"
                  fill={
                    isSelected
                      ? '#fff5ca'
                      : enabled
                        ? '#124a46'
                        : 'url(#' + definitionId + '-base)'
                  }
                  stroke={
                    isSelected
                      ? selectionColor
                      : enabled
                        ? '#f6bd3e'
                        : '#513b26'
                  }
                  strokeWidth={isSelected ? 4 : enabled ? 3 : 1.65}
                />
                <g
                  className="pg-map-base"
                  transform={slim ? 'scale(.82 1)' : undefined}
                >
                  <path
                    d="M-23-11H23"
                    stroke="#fffae1"
                    opacity=".8"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M-10-10V9M10-10V9"
                    stroke={enabled ? '#d8e8b3' : '#826644'}
                    strokeOpacity=".56"
                    strokeWidth="1.1"
                  />
                  <path
                    d="M-23-1H-17M-3-1H3M17-1H23"
                    stroke={enabled ? '#fbd456' : '#8e7952'}
                    strokeLinecap="round"
                    opacity=".66"
                    strokeWidth="3"
                  />
                  {enabled && !isSelected && (
                    <path
                      d="M-25-9H-16M25-9H16M-25 7H-16M25 7H16"
                      stroke="#ffda63"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  )}
                  {isSelected && (
                    <path
                      d="M-7-26H7L0-17Z"
                      fill={selectionColor}
                      stroke="#fffeea"
                      strokeLinejoin="round"
                      strokeWidth="1.5"
                    />
                  )}
                </g>
                {occupants.length > 1 &&
                  (() => {
                    const positions = houses.layouts.get(city.id)!;
                    const left =
                      Math.min(...positions.map((point) => point.x)) -
                      12 * houses.houseScale;
                    const top =
                      Math.min(...positions.map((point) => point.y)) -
                      11 * houses.houseScale;
                    const right =
                      Math.max(...positions.map((point) => point.x)) +
                      12 * houses.houseScale;
                    const bottom =
                      Math.max(...positions.map((point) => point.y)) +
                      14 * houses.houseScale;
                    return (
                      <rect
                        className="pg-map-house-group"
                        x={left}
                        y={top}
                        width={right - left}
                        height={bottom - top}
                        rx={3 / displayScale}
                        fill="#fffbea"
                        fillOpacity=".85"
                        stroke="#7e7b60"
                        strokeWidth={1 / displayScale}
                      />
                    );
                  })()}
                {occupants.map((network, index) => (
                  <g
                    key={network.seatId}
                    className="pg-map-house-marker"
                    transform={`translate(${houses.layouts.get(city.id)?.[index]?.x ?? 0} ${houses.layouts.get(city.id)?.[index]?.y ?? 0}) scale(${houses.houseScale})`}
                    data-house-seat={network.seatNumber}
                    data-owner={network.seatId}
                  >
                    <title>
                      {network.seatNumber ?? networks.indexOf(network) + 1}号{' '}
                      {network.name}
                      {actor === network.seatId ? '，当前行动公司' : ''}
                    </title>
                    <g className="pg-piece">
                      <House
                        color={network.color}
                        seatNumber={
                          network.seatNumber ?? networks.indexOf(network) + 1
                        }
                        current={active && actor === network.seatId}
                      />
                    </g>
                  </g>
                ))}
                {label && (
                  <g className="pg-map-city-label">
                    <line
                      x1="0"
                      y1="0"
                      pointerEvents="none"
                      opacity={
                        isSelected || preview.includes(city.id) ? '.9' : '.35'
                      }
                      x2={label.x + label.width / 2 - city.x}
                      y2={label.y + label.height / 2 - city.y}
                      stroke="#705730"
                      strokeWidth={
                        (preview.includes(city.id) ? 1.6 : 1) / displayScale
                      }
                    />
                    <rect
                      x={label.x - city.x}
                      y={label.y - city.y}
                      width={label.width}
                      height={label.height}
                      rx={labelSize * 0.2}
                      fill={isSelected || enabled ? '#123f40' : '#fffbed'}
                      fillOpacity=".97"
                      stroke={
                        isSelected
                          ? selectionColor
                          : enabled
                            ? '#ffc446'
                            : '#94764b'
                      }
                      strokeWidth={
                        (isSelected || enabled ? 2 : 1) / displayScale
                      }
                    />
                    <text
                      className="pg-map-city-name"
                      x={label.x + label.width / 2 - city.x}
                      y={label.y + label.height / 2 - city.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={labelSize}
                      fill={
                        isSelected ? '#fffced' : enabled ? '#ffe588' : '#24332e'
                      }
                      fontWeight="700"
                    >
                      {city.name}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {phase === 'regions' &&
            GERMANY_REGIONS.map((region) => {
              const regionLabel = labels.regions.get(region.id);
              if (!regionLabel) return null;
              const x = regionLabel.x + regionLabel.width / 2,
                y = regionLabel.y + regionLabel.height / 2;
              const width = (region.name.length + 1) * labelSize;
              return (
                <g
                  key={region.id}
                  className="pg-map-region-label"
                  pointerEvents="none"
                >
                  <rect
                    x={x - width / 2}
                    y={y - labelSize}
                    width={width}
                    height={labelSize * 1.8}
                    rx={labelSize * 0.2}
                    fill="#fffef5"
                    stroke={regions.includes(region.id) ? '#234d3a' : '#999b88'}
                    strokeWidth={1.5 / displayScale}
                  />
                  <text
                    x={x}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={labelSize}
                    fill="#243b2b"
                    fontWeight="700"
                  >
                    {region.name}
                  </text>
                </g>
              );
            })}
        </svg>
        {!zoomInFooter && switchView}
        {!zoomInFooter && zoomControls}
      </div>
      {zoomInFooter && zoomControls}
      {previewRegions && (
        <p className="pg-region-preview" data-region-preview>
          <strong>候选区域</strong>
          <span className="pg-region-preview-state">未确认</span>
          <span>
            {GERMANY_REGIONS.filter((region) => regions.includes(region.id))
              .map((region) => region.name)
              .join('、') || '尚未选择'}
          </span>
        </p>
      )}
      {!planning && (
        <div className="pg-city-picker">
          {role === 'host' && (
            <select
              aria-label="选择城市"
              value={selected ?? ''}
              onChange={(event) => pickCity(event.target.value)}
            >
              <option value="">定位城市</option>
              {MAP_CITIES.filter((city) => regions.includes(city.region)).map(
                (city) => (
                  <option key={city.id} value={city.id}>
                    {city.name} {city.nameDe}
                  </option>
                ),
              )}
            </select>
          )}
          {selectedCity &&
            (role === 'player' ? (
              <>
                {cityInfo}
                {linkPrices}
              </>
            ) : (
              detailsButton
            ))}
        </div>
      )}
      {(inspect === 'overview' || (inspect === 'city' && selectedCity)) && (
        <OverlayPanel
          className="pg-map-overview-panel"
          title={
            inspect === 'city' && selectedCity
              ? selectedCity.name + '城市详情'
              : '电网全图'
          }
          close={() => setInspect(null)}
        >
          <GridOverview
            regions={regions}
            networks={networks}
            selected={selected}
            windowRect={labelBounds}
            move={(point) => {
              cancelWheel();
              setMoving(false);
              setCamera(
                focusCamera({ ...camera, follow: false }, surface, [point]),
              );
              setInspect(null);
            }}
          />
          {inspect === 'city' && (
            <div className="pg-screen pg-panel">
              <section
                className="pg-map-panel pg-map-polished pg-map-details"
                data-map-selection-preserve
              >
                {cityInfo}
                <h3>相邻线路费用</h3>
                {linkPrices}
              </section>
            </div>
          )}
        </OverlayPanel>
      )}
    </section>
  );
}
