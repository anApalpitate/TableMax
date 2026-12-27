import {
  useScenePreference,
  useSoundVolume,
  type GameClient,
} from '@tablemax/web-host';
import { useRoomTone } from '../src/session/roomTone';
import catalog from './catalog.json';
import { tableProjection } from '../src/session/tableAction';
import './strictSchemas';
import { avatarFor } from '../src/assets/avatars';
import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { createRoot } from 'react-dom/client';
import type { RoomView } from '@tablemax/protocol';
import type { SyncPhase } from '../src/session/reliableRoomSync';
import type { PilotProps } from './contract';
import { connectRoom, type SaveState } from './connection';
import {
  desktop,
  leaveTable,
  message,
  readOwn,
  readPlace,
  seatKey,
  writeOwn,
  type Place,
  type Table,
} from './access';
import { enterScreen, leaveScreen, usePortrait } from './screen';
import { Entrance, Admission, Prepare, Notice } from './welcome';
import { Menu } from './menu';
import { reserveStage, type Preparation } from './stageDriver';
import './pilot.css';

type Entry = { default: ComponentType<PilotProps> };
const studies = import.meta.glob<Entry>('./*/index.tsx');
const tables = import.meta.glob<Entry>('../../../games/*/table/index.tsx');
const scenes = Object.fromEntries([
  ...Object.entries(tables).map(([path, load]) => [
    path.split('/').at(-3),
    lazy(load),
  ]),
  ...Object.entries(studies).map(([path, load]) => [
    path.split('/')[1],
    lazy(load),
  ]),
]);
class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <Notice
        title="游戏画面未能打开"
        text="座位和已经保存的动作都还在，重新载入可回到这桌。"
      />
    ) : (
      this.props.children
    );
  }
}

function Curtain({
  portrait,
  connected,
  retry,
}: {
  portrait: boolean;
  connected: boolean;
  retry: () => void;
}) {
  return (
    <div
      className="pilot-curtain"
      role="alertdialog"
      aria-modal="true"
      aria-label={portrait ? '请横放手机' : '正在重连'}
    >
      <div className="pilot-cover">
        <span
          className={portrait ? 'pilot-rotate' : 'pilot-spinner'}
          aria-hidden="true"
        />
        <strong>{portrait ? '请横放手机' : '正在重新连接'}</strong>
        <span>
          {portrait
            ? '浏览器若不支持自动旋转，关闭竖屏锁定后横放即可。'
            : '已保留你的座位，重新连上后继续。'}
        </span>
        <button
          className="pilot-action"
          onClick={() => {
            if (portrait) void enterScreen(true);
            else retry();
          }}
        >
          {portrait ? '尝试全屏横放' : '重新载入'}
        </button>
        {portrait && !connected && <span>正在恢复连接</span>}
      </div>
    </div>
  );
}

function Sitting({ table, back }: { table: Table; back: (p: Place) => void }) {
  const key = seatKey(table);
  const [token, setToken] = useState(() => (desktop ? '' : readOwn(key)));
  const binding = useRef<ReturnType<typeof connectRoom> | null>(null);
  const [view, update] = useState<RoomView | null>(null);
  const [resync, bump] = useState(0);
  const [phase, setPhase] = useState<SyncPhase>('connecting');
  const [busy, setBusy] = useState<SaveState>('free');
  const [toast, setToast] = useState('');
  const [closed, setClosed] = useState(false);
  const [menu, setMenu] = useState(false);
  const [muted, setMuted] = useState(() => readOwn('muted') === 'yes');
  const [still, setStill] = useState(() =>
    readOwn('motion')
      ? readOwn('motion') === 'reduced'
      : matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [scale, setScale] = useState(() =>
    desktop ? Number(readOwn('scale')) || 1 : 1,
  );
  const portrait = usePortrait();
  const connected = phase === 'ready' || phase === 'degraded';
  const locked = !connected || busy !== 'free';
  const playing = Boolean(
    view && view.status !== 'lobby' && view.self.role !== 'public',
  );
  const [standard] = useScenePreference();
  const [volume] = useSoundVolume();
  const masked = playing && !desktop && portrait;
  const guard = masked || (!connected && playing && phase === 'reconnecting');
  const quiet =
    muted ||
    !volume ||
    !connected ||
    masked ||
    !!view?.paused ||
    !!view?.botError ||
    view?.playMode === 'test';
  useRoomTone(
    catalog[table.game].ambience as NonNullable<
      GameClient['table']
    >['ambience'],
    desktop,
    !!view && view.status === 'playing' && !quiet,
    view?.instanceId,
  );
  const body = useRef<HTMLDivElement>(null);
  const safeArea = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = safeArea.current;
    if (!root || desktop) return;
    function retain(width: number, height: number) {
      if (!root || width < height || height <= 0) return;
      root.style.setProperty('--last-wide', width + 'px');
      root.style.setProperty('--last-short', height + 'px');
    }
    retain(root.clientWidth, root.clientHeight);
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) retain(box.width, box.height);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [playing]);
  const prior = useRef<HTMLElement | null>(null);
  const showMenu = useCallback(() => setMenu(true), []);
  const [preparation, setPreparation] = useState<Preparation>();
  const reservation = useRef<(() => void) | undefined>(undefined);
  const lobby = view?.status === 'lobby';
  useEffect(() => {
    if (standard && lobby && !closed) {
      reservation.current?.();
      reservation.current = reserveStage(table.game, setPreparation);
    }
    if (closed || !standard) reservation.current?.();
  }, [table.game, lobby, closed, standard]);
  useEffect(() => () => reservation.current?.(), []);

  useEffect(() => {
    if (!desktop && !token) return;
    const connection = connectRoom(table, token, {
      apply(next, restoring) {
        if (restoring) bump((n) => n + 1);
        const projection = tableProjection(next);
        update(projection);
      },
      phase: setPhase,
      busy: setBusy,
      status: setToast,
      revoked() {
        if (!desktop) {
          writeOwn(key, '');
          writeOwn('admission.' + key, '');
          setToken('');
        } else setClosed(true);
        setBusy('free');
        update(null);
        setToast(message('invalid-identity'));
        leaveScreen();
      },
      closed() {
        setClosed(true);
        leaveScreen();
      },
    });
    binding.current = connection;
    return () => {
      connection.disconnect();
      binding.current = null;
    };
  }, [key, table, token]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 6500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!playing) setMenu(false);
  }, [playing]);
  useEffect(() => {
    if (
      view?.status === 'lobby' &&
      !desktop &&
      view.self.role === 'player' &&
      !view.seats.find((s) => s.id === view.self.seatId)?.ready
    )
      leaveScreen();
  }, [view]);
  useLayoutEffect(() => {
    const root = body.current;
    if (!root) return;
    if (guard) {
      const target = document.activeElement;
      if (target instanceof HTMLElement && root.contains(target))
        prior.current = target;
      root.inert = true;
      document
        .querySelector<HTMLButtonElement>('.pilot-curtain button')
        ?.focus({ preventScroll: true });
    } else {
      root.inert = false;
      if (prior.current?.isConnected)
        prior.current.focus({ preventScroll: true });
      prior.current = null;
    }
  }, [guard, playing]);
  useEffect(() => {
    if (!playing) return;
    function toggle(event: KeyboardEvent) {
      if (event.key === 'Escape' && !guard && !menu && !event.defaultPrevented)
        setMenu(true);
    }
    window.addEventListener('keydown', toggle);
    return () => window.removeEventListener('keydown', toggle);
  }, [playing, guard, menu]);

  function send(command: unknown) {
    if (!view || locked || guard) return Promise.resolve(false);
    return binding.current?.submit(view, command) ?? Promise.resolve(false);
  }
  function act(action: unknown) {
    if (!view || menu || view.paused) return Promise.resolve(false);
    if (
      view.lifecycleActions.some(
        (a) => JSON.stringify(a) === JSON.stringify(action),
      )
    )
      return send({ type: 'lifecycle', action });
    if (
      view.self.role !== 'player' ||
      !view.decisionId ||
      view.status !== 'playing'
    )
      return Promise.resolve(false);
    return send({ type: 'game', decisionId: view.decisionId, action });
  }
  async function leave() {
    try {
      back(await leaveTable(table));
    } catch (error) {
      setToast((error as Error).message);
    }
  }
  const Scene = scenes[table.game];
  let content: ReactNode;
  if (closed)
    return (
      <Notice
        title="这张桌已收起"
        text={
          desktop
            ? '重新载入，回到选桌页。'
            : '等电脑开好下一桌，再扫码或重新载入。'
        }
      />
    );
  if (!desktop && !token)
    content = <Admission table={table} onAdmit={setToken} />;
  else if (!view)
    content = (
      <Notice
        title={phase === 'reconnecting' ? '正在重新连接' : '正在入席'}
        text="从电脑取回你的座位和最近一次保存。"
        loading={phase !== 'reconnecting'}
      />
    );
  else if (view.status === 'lobby')
    content = (
      <Prepare
        {...{ table, view, send, locked, connected, leave, preparation }}
        fill={(count) =>
          binding.current?.fill(view, count) ?? Promise.resolve(false)
        }
      />
    );
  else if (!Scene)
    content = <Notice title="尚未载入场景" text="请在电脑上重新启动试验桌。" />;
  else
    content = (
      <div
        className="pilot-safe"
        ref={safeArea}
        data-player={!desktop}
        data-curtain={masked}
      >
        <div
          className="pilot-playfield"
          data-scale={scale}
          data-quality={standard ? 'standard' : 'light'}
          data-theme={catalog[table.game].theme}
        >
          <SceneBoundary>
            <Suspense
              fallback={
                <Notice
                  loading
                  title="正在布置桌面"
                  text="已入席，正在取回本局需要的物件。"
                />
              }
            >
              <Scene
                {...(view.status === 'ended' && view.capabilities.control
                  ? { replay: () => void send({ type: 'replay' }) }
                  : {})}
                {...{
                  view,
                  act,
                  avatarFor,
                  resync,
                  locked: locked || guard || menu || view.paused,
                  muted: quiet,
                  light: !standard,
                  reducedMotion: still,
                  finished: view.status === 'ended',
                  menu: showMenu,
                }}
              />
            </Suspense>
          </SceneBoundary>
        </div>
        {(view.paused || view.botError) && !menu && (
          <div className="pilot-pause">
            <strong>
              {view.botError
                ? '电脑席暂时无法继续'
                : view.restored
                  ? '已恢复上次存档'
                  : '已暂停'}
            </strong>
            {view.capabilities.control ? (
              <button
                className="pilot-action"
                disabled={locked}
                onClick={() => void send({ type: 'resume' })}
              >
                继续游戏
              </button>
            ) : (
              <span>等待房主或电脑端继续</span>
            )}
            <button className="pilot-link" onClick={showMenu}>
              桌面菜单
            </button>
          </div>
        )}
        {menu && !guard && (
          <Menu
            {...{ table, view, locked, muted, still, scale, send, leave }}
            close={() => setMenu(false)}
            audio={() => {
              writeOwn('muted', muted ? 'no' : 'yes');
              setMuted(!muted);
            }}
            motion={() => {
              writeOwn('motion', still ? 'full' : 'reduced');
              setStill(!still);
            }}
            zoom={(n) => {
              writeOwn('scale', String(n));
              setScale(n);
            }}
          />
        )}
      </div>
    );

  return (
    <>
      <div
        ref={body}
        data-table={table.game}
        data-revision={view?.revision}
        data-branch={view?.branch}
        data-status={view?.status}
        data-ready={connected && busy === 'free'}
        data-my-turn={Boolean(view?.decisionId && view.actions.length)}
        className={playing ? 'pilot-board' : 'pilot-pages'}
      >
        {content}
      </div>
      {guard && (
        <Curtain
          portrait={masked}
          connected={connected}
          retry={() => location.reload()}
        />
      )}
      {!guard && (toast || busy === 'checking') && (
        <button
          className="pilot-toast"
          role="status"
          onClick={() => setToast('')}
        >
          {busy === 'checking' ? '正在核对这次操作的保存结果…' : toast}
        </button>
      )}
    </>
  );
}
function App() {
  const [place, setPlace] = useState<Place>();
  const [error, fail] = useState('');
  useEffect(() => {
    void readPlace()
      .then(setPlace)
      .catch((e) => fail(e.message));
  }, []);
  if (error) return <Notice title="还没连上试验桌" text={error} />;
  if (!place) return <Notice title="正在连接" loading text="" />;
  return place.table ? (
    <Sitting key={place.table.key} table={place.table} back={setPlace} />
  ) : (
    <Entrance place={place} change={setPlace} />
  );
}

createRoot(document.getElementById('root')!).render(<App />);
