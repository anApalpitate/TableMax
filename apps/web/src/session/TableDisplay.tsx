import {
  Activity,
  Component,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  useScenePreference,
  useSoundPreference,
  useSoundVolume,
  type GameClient,
} from '@tablemax/web-host';
import type { RoomView } from '@tablemax/protocol';
import { TableHomeContext } from '@tablemax/web-host/platform';
import { ScreenLink } from '../components/ScreenLink';
import { avatarFor } from '../assets/avatars';
import { PlayModeControl } from '../components/PlayModeControl';
import { SessionFeedback } from '../components/SessionFeedback';
import { useRoomTone } from './roomTone';
import { TableMenu } from '../components/TableMenu';
import { useAudioOutput } from './useAudioOutput';
import { tableProjection } from './tableAction';
import type { RoomSession } from './useRoomSession';
import './table-display.css';

type Table = NonNullable<GameClient['table']>;
type DisplayProps = {
  session: RoomSession;
  client: GameClient;
  view: RoomView;
  table: Table;
};

function useDisplayState() {
  const [display, setDisplay] = useState(() => ({
    obscured: document.documentElement.hasAttribute('data-table-obscured'),
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    generation: 0,
  }));
  useLayoutEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;
    const update = () => {
      const obscured = root.hasAttribute('data-table-obscured');
      setDisplay((old) => ({
        obscured,
        reduced: media.matches,
        generation: old.generation + Number(old.obscured && !obscured),
      }));
    };
    const observer = new MutationObserver(update);
    observer.observe(root, { attributeFilter: ['data-table-obscured'] });
    media.addEventListener('change', update);
    update();
    return () => {
      observer.disconnect();
      media.removeEventListener('change', update);
    };
  }, []);
  return display;
}

export function TableDisplay({ view, client, table, session }: DisplayProps) {
  const [standard] = useScenePreference();
  const [Scene, setScene] = useState(() => lazy(table.scene));
  const projection = useMemo(() => tableProjection(view), [view]);
  const [menu, showMenu] = useState(false);
  const [sound] = useSoundPreference();
  const [volume] = useSoundVolume();
  const output = useAudioOutput();
  const { obscured, reduced, generation: rotations } = useDisplayState();
  const paused = view.paused || Boolean(view.botError);
  const locked = session.locked || menu || obscured || paused;
  const finished = view.status === 'ended';
  const silent =
    view.playMode === 'test' || !session.connected || paused || obscured;
  useRoomTone(
    table.ambience,
    session.isHost,
    !silent && !!output && sound && !finished,
    view.instanceId,
  );
  const ref = view.game?.releaseRef;
  const blocked = useRef(true);
  const lastFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    // The parent frame can try to restore focus while Activity is still
    // hidden. Wait for the field to be visible again without stealing focus
    // from a live menu or returning to a removed decision.
    const target = lastFocus.current;
    if (obscured || !target) return;
    const frame = requestAnimationFrame(() => {
      if (
        document.activeElement === document.body &&
        target.isConnected &&
        !target.closest('[inert]') &&
        !target.matches(':disabled') &&
        target.getClientRects().length
      )
        target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [obscured]);
  useLayoutEffect(() => {
    blocked.current = locked;
    return () => {
      blocked.current = true;
    };
  }, [locked]);
  useEffect(() => {
    if (menu || obscured) return;
    const open = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !document.querySelector('dialog[open]')
      )
        showMenu(true);
    };
    window.addEventListener('keydown', open);
    return () => window.removeEventListener('keydown', open);
  }, [menu, obscured]);

  const openMenu = () => showMenu(true);
  const home = (
    <ScreenLink
      href={'/' + session.role}
      aria-label="返回大厅"
      className="tm-home"
    >
      <svg
        viewBox="0 0 28 28"
        width="29"
        height="29"
        aria-hidden="true"
        stroke="#563323"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.65"
      >
        <path fill="#fff0c1" d="M5 12v12h18V12L14 4Z" />
        <path fill="#db6141" d="M1.5 12 14 2l12.5 10-2.5 3L14 7 4 15z" />
        <path fill="#3caaa0" d="M11 24v-6a3 3 0 016 0v6" />
        <path d="M3 24h22" />
      </svg>
    </ScreenLink>
  );
  return (
    <main
      className="spatial-table"
      data-table-active
      data-quality={standard ? 'standard' : 'light'}
      data-theme={table.theme}
      data-player-table={session.role === 'player' ? 'landscape' : undefined}
      data-table-game={view.game?.id}
      data-play-mode={view.playMode}
    >
      <TableHomeContext.Provider value={paused ? null : home}>
        <Activity mode={obscured ? 'hidden' : 'visible'}>
          <TableBoundary
            home={home}
            scene={Scene}
            retry={() => setScene(() => lazy(table.scene))}
            menu={openMenu}
          >
            <Suspense
              fallback={
                <div className="table-notice" role="status">
                  {home} 正在布置桌面…
                </div>
              }
            >
              <div
                className="table-playfield"
                data-quality={standard ? 'standard' : 'light'}
                inert={paused || menu}
                onFocusCapture={(event) => {
                  lastFocus.current = event.target;
                }}
              >
                <Scene
                  key={view.branch}
                  view={projection}
                  locked={locked}
                  act={(action) =>
                    blocked.current
                      ? Promise.resolve(false)
                      : session.tableAction(action)
                  }
                  muted={silent || !output || !sound || volume === 0}
                  reducedMotion={silent || reduced}
                  light={!standard}
                  resourceUrl={
                    ref
                      ? (id) =>
                          '/game-packages/' +
                          ref +
                          '/resources/' +
                          id.split('/').map(encodeURIComponent).join('/')
                      : undefined
                  }
                  resync={session.resync + rotations}
                  finished={finished}
                  avatarFor={avatarFor}
                  menu={openMenu}
                  {...(finished && session.canControl
                    ? {
                        replay: () => {
                          if (!blocked.current)
                            session.command({ type: 'replay' });
                        },
                      }
                    : {})}
                />
              </div>
            </Suspense>
          </TableBoundary>
        </Activity>
      </TableHomeContext.Provider>
      {!table.hideSaveReceipt && (
        <SessionFeedback session={session} mode="toolbar-save" />
      )}
      {!menu && (
        <div className="table-feedback">
          <SessionFeedback session={session} mode="messages" />
        </div>
      )}
      {paused && !menu && (
        <div className="table-notice">
          {home}
          <strong role="status">
            {view.botError || (view.restored ? '已恢复上次存档' : '游戏已暂停')}
          </strong>
          {session.canControl ? (
            <button
              type="button"
              disabled={session.locked}
              onClick={() => session.command({ type: 'resume' })}
            >
              继续游戏
            </button>
          ) : (
            <span>等待房主继续</span>
          )}
          <button type="button" className="secondary" onClick={openMenu}>
            游戏菜单
          </button>
        </div>
      )}
      {menu && (
        <TableMenu
          session={session}
          client={client}
          table={table}
          close={() => showMenu(false)}
        />
      )}
      <PlayModeControl session={session} />
    </main>
  );
}

class TableBoundary extends Component<
  {
    children: ReactNode;
    home: ReactNode;
    scene: unknown;
    menu(): void;
    retry(): void;
  },
  { failed: boolean; scene: unknown }
> {
  state = { failed: false, scene: this.props.scene };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  static getDerivedStateFromProps(
    props: { scene: unknown },
    state: { scene: unknown },
  ) {
    return state.scene === props.scene
      ? null
      : { failed: false, scene: props.scene };
  }
  render() {
    return this.state.failed ? (
      <div className="table-notice">
        {this.props.home}
        <strong role="alert">立体桌面暂时不可用</strong>
        <button type="button" onClick={this.props.retry}>
          重新加载
        </button>
        <button type="button" className="secondary" onClick={this.props.menu}>
          游戏菜单
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
