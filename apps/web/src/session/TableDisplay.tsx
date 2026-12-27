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
import { avatarFor } from '../assets/avatars';
import { PlayModeControl } from '../components/PlayModeControl';
import { SessionFeedback } from '../components/SessionFeedback';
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

// Loading a hidden Activity still imports and renders its children. Only keep
// screens the user has actually visited, with effects stopped while hidden.
function Visited({
  visible,
  children,
}: {
  visible: boolean;
  children: ReactNode;
}) {
  const [visited, setVisited] = useState(visible);
  if (!visited && visible) setVisited(true);
  return visited || visible ? (
    <Activity mode={visible ? 'visible' : 'hidden'}>{children}</Activity>
  ) : null;
}

export function TableDisplay({
  children,
  ...props
}: DisplayProps & { children: ReactNode }) {
  const [preferred] = useScenePreference();
  const [mode, setMode] = useState({ spatial: preferred, generation: 0 });
  // Changing preferences inside a native settings dialog must leave that
  // dialog and its focus owner mounted until the user dismisses it.
  useLayoutEffect(() => {
    if (mode.spatial === preferred) return;
    const update = () => {
      if (!document.querySelector('dialog[open]'))
        setMode({ spatial: preferred, generation: mode.generation + 1 });
    };
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['open'],
      subtree: true,
      childList: true,
    });
    update();
    return () => observer.disconnect();
  }, [preferred, mode]);
  return (
    <>
      <Visited visible={mode.spatial}>
        <SpatialTable
          {...props}
          visible={mode.spatial}
          generation={mode.generation}
        />
      </Visited>
      <Visited visible={!mode.spatial}>{children}</Visited>
    </>
  );
}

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

function SpatialTable({
  view,
  client,
  table,
  session,
  generation,
  visible,
}: DisplayProps & { generation: number; visible: boolean }) {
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
  return (
    <main
      className="spatial-table"
      data-table-active={visible || undefined}
      data-player-table={session.role === 'player' ? 'landscape' : undefined}
      data-table-game={view.game?.id}
      data-play-mode={view.playMode}
    >
      <Activity mode={obscured ? 'hidden' : 'visible'}>
        <TableBoundary
          scene={Scene}
          retry={() => setScene(() => lazy(table.scene))}
          menu={openMenu}
        >
          <Suspense
            fallback={
              <div className="table-notice" role="status">
                正在布置桌面…
              </div>
            }
          >
            <div
              className="table-playfield"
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
                resync={session.resync + generation + rotations}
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
  { children: ReactNode; scene: unknown; menu(): void; retry(): void },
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
