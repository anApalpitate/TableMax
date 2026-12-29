import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { useGuidancePreference, type TableProps } from '@tablemax/web-host';
import { cardArt } from '../../../assets/games/pokemon-encounters/catalog';
import { animals, field, identity, type Choice, type Action } from './field';
import { Camp, type Page, type CampProps } from './Camp';
import { Journal } from './Journal';
import { Tile, TrioMatte } from './Pieces';
import { landscape, type Layout } from './layout';
import type { Figure } from './meadow';
import { sunlight } from './sunlight';
import { useReceipt } from './receipt';
import { useAutoViewPreference } from './view-preference';
import { WholeTable } from './WholeTable';
import './meadow.css';

function Garden({
  layout,
  draw,
  parts,
}: {
  layout: Layout;
  draw: boolean;
  parts: Figure | undefined;
}) {
  const node = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof sunlight>>(undefined);
  const [version, refresh] = useState(0);
  const lostContext = useRef(false);
  useLayoutEffect(() => {
    const canvas = node.current!;
    const lost = (e: Event) => {
      e.preventDefault();
      lostContext.current = true;
      canvas.parentElement?.setAttribute('data-garden', 'paper');
    };
    const restore = () => {
      lostContext.current = false;
      refresh((i) => i + 1);
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restore);
    try {
      scene.current = sunlight(canvas);
    } catch {
      scene.current = undefined;
    }
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restore);
      scene.current?.dispose();
    };
  }, [version]);
  useLayoutEffect(() => {
    const canvas = node.current!;
    if (lostContext.current) return;
    try {
      scene.current?.paint(layout, draw, parts);
      canvas.parentElement?.setAttribute(
        'data-garden',
        scene.current ? 'valley' : 'paper',
      );
    } catch {
      canvas.parentElement?.setAttribute('data-garden', 'paper');
    }
  }, [layout, draw, version, parts]);
  return <canvas className="pk-world" aria-hidden="true" ref={node} />;
}

type Decision = { timeline: string; own: boolean };

interface Carry {
  x: number;
  y: number;
  from: number | undefined;
  over: number | undefined;
}
export default function Meadow(props: TableProps) {
  const { view, act, finished, menu, avatarFor, locked } = props;
  const [auto] = useAutoViewPreference();
  // Warm the public field guide in its fixed order, never from a hidden
  // deck or a seat's next move. Do not compete with the initial board.
  useEffect(() => {
    if (!view.self.seatId || props.light) return;
    let stopped = false;
    let index = 0;
    const warm = async () => {
      while (!stopped && !document.hidden && index < animals.length) {
        const url = cardArt(animals[index++]!.categoryId).image;
        if (!url) continue;
        const picture = new Image();
        picture.fetchPriority = 'low';
        picture.decoding = 'async';
        picture.src = url;
        await picture.decode().catch(() => {});
      }
    };
    // Yield to the opening board and any current input. On constrained links
    // fetch on demand rather than queuing the entire illustrated directory.
    const network = (
      navigator as Navigator & {
        connection?: {
          saveData?: boolean;
          effectiveType?: string;
          rtt?: number;
        };
      }
    ).connection;
    if (
      network?.saveData ||
      /2g/.test(network?.effectiveType ?? '') ||
      (network?.rtt ?? 0) >= 350
    )
      return;
    let running = false;
    let start = 0;
    const schedule = () => {
      clearTimeout(start);
      if (document.hidden || running || index >= animals.length) return;
      start = window.setTimeout(async () => {
        running = true;
        await Promise.all(
          network?.effectiveType === '3g' ? [warm()] : [warm(), warm()],
        );
        running = false;
        if (!stopped) schedule();
      }, 350);
    };
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', schedule);
      window.clearTimeout(start);
    };
  }, [view.self.seatId, props.light]);
  const [guidance] = useGuidancePreference('pokemon-encounters');
  const root = useRef<HTMLDivElement>(null);
  const [[w, h], resize] = useState<[number, number]>([0, 0]);
  const t = useMemo(() => field(view), [view]);
  const { publicTable, stamp } = t;
  const draw = t.dealt || t.phase === 'draw';
  const pawnId =
    !props.light && !t.result && (!publicTable || !t.focus)
      ? t.member(t.me ?? t.actor ?? t.turnSeat)?.avatarId
      : undefined;
  const parts = useMemo(
    () => (pawnId ? props.avatarParts?.(pawnId) : undefined),
    [pawnId, props.avatarParts],
  );
  const l = useMemo(
    () => landscape(w, h, t.order.length, publicTable, !!t.result),
    [w, h, t.order.length, publicTable, t.result !== null],
  );
  const [draft, pick] = useState<{ stamp: string; choice: Choice }>();
  const [failed, fail] = useState<string>();
  const [posting, post] = useState(false);
  const [page, book] = useState<Page>();
  const [whole, showWhole] = useState(false);
  const [accepted, accept] = useState<{ timeline: string; revision: number }>();
  const [carry, lift] = useState<Carry>();
  const dragging = useRef<
    | {
        x: number;
        y: number;
        from: number | undefined;
        pointer: number;
        held: boolean;
      }
    | undefined
  >(undefined);
  const swallow = useRef(false);
  const saving = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const d = draft?.stamp === stamp && t.playing ? draft.choice : {};
  // A saved projection can arrive while the submit button is still locked.
  // The lock alone is not an open reader or a reason to lose its effect.
  const moving = useReceipt(
    t,
    props,
    !!page || whole || d.first !== undefined || !!d.target || !!carry,
    l,
  );
  const blocked = locked || posting || view.paused;
  const timeline = [identity(view), props.resync].join('/');
  const own = t.playing && !finished;
  const ready = own && !blocked;
  const lastDecision = useRef<Decision>({ timeline, own });
  const returnOpener = useRef<HTMLElement | null>(null);

  const leaveWhole = useCallback((focusDecision: boolean) => {
    showWhole(false);
    requestAnimationFrame(() => {
      // An automatic seat switch must not steal focus from a reader.
      if (root.current?.querySelector('.pk-journal')) return;
      const node =
        (focusDecision &&
          root.current?.querySelector<HTMLElement>(
            '.pk-slot[data-move="true"]:not(:disabled), .pk-source[data-legal="true"]:not(:disabled), .pk-primary:not(:disabled)',
          )) ||
        (returnOpener.current?.isConnected && returnOpener.current) ||
        root.current?.querySelector<HTMLElement>('.pk-all-fields');
      if (node?.isConnected) node.focus({ preventScroll: true });
    });
  }, []);
  function enterWhole() {
    returnOpener.current = document.activeElement as HTMLElement;
    showWhole(true);
  }
  function close() {
    book(undefined);
    const node = opener.current;
    requestAnimationFrame(() => {
      if (node?.isConnected) node.focus({ preventScroll: true });
      else
        root.current
          ?.querySelector<HTMLElement>('.pk-all-fields')
          ?.focus({ preventScroll: true });
    });
  }
  function show(p: Page) {
    if (p === 'boards' && t.me && !page && !t.result) {
      enterWhole();
      return;
    }
    if (!page) opener.current = document.activeElement as HTMLElement;
    book(p);
  }
  function drop() {
    lift(undefined);
    dragging.current = undefined;
  }
  useLayoutEffect(() => {
    const element = root.current!;
    const adjust = () => {
      const width = element.clientWidth,
        height = element.clientHeight;
      if (width && height)
        resize((old) =>
          old[0] === width && old[1] === height ? old : [width, height],
        );
    };
    const observer = new ResizeObserver(adjust);
    observer.observe(element);
    adjust();
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    drop();
    if (stamp !== draft?.stamp) pick(undefined);
    fail(undefined);
  }, [stamp]);
  // A new deal/turn invalidates picks, not the player's reading session.
  // A change of room, branch or seat does invalidate that session.
  const readerScope = identity(view);
  const reader = useRef(readerScope);
  useLayoutEffect(() => {
    if (reader.current !== readerScope) {
      reader.current = readerScope;
      book(undefined);
      showWhole(false);
      opener.current = null;
      returnOpener.current = null;
    }
  }, [readerScope]);
  useLayoutEffect(() => {
    const previous = lastDecision.current;
    if (previous.timeline !== timeline) {
      lastDecision.current = { timeline, own };
      accept(undefined);
      return;
    }
    if (blocked) return;
    lastDecision.current = { timeline, own };
    if (!auto || !t.me || finished) {
      if (accepted) accept(undefined);
      return;
    }
    if (accepted && view.revision > accepted.revision) {
      accept(undefined);
      if (accepted.timeline === timeline && !own) showWhole(true);
    }
    if (whole && ready && !previous.own) leaveWhole(true);
  }, [
    accepted,
    auto,
    blocked,
    finished,
    leaveWhole,
    own,
    ready,
    t.me,
    timeline,
    view.revision,
    whole,
  ]);
  useLayoutEffect(() => {
    drop();
  }, [blocked, w, h, props.resync, page, whole]);
  function select(choice: Choice) {
    if (!blocked && !finished && t.playing) {
      pick({ stamp, choice });
      fail(undefined);
    }
  }
  async function send(action: Action) {
    if (
      blocked ||
      finished ||
      saving.current ||
      (!t.actions.includes(action) && action !== t.lifecycle)
    )
      return;
    saving.current = true;
    post(true);
    fail(undefined);
    try {
      if (await act(action)) {
        pick((prev) => (prev?.stamp === stamp ? undefined : prev));
        if (auto && action !== t.lifecycle)
          accept({ timeline, revision: view.revision });
      } else fail(stamp);
    } catch {
      fail(stamp);
    } finally {
      saving.current = false;
      post(false);
    }
  }
  function take(e: PointerEvent<HTMLElement>) {
    if (blocked || e.button !== 0 || !e.isPrimary || !t.playing) return;
    const spot = e.currentTarget.dataset.spot;
    dragging.current = {
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      from: spot === undefined ? undefined : Number(spot),
      held: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function drag(e: PointerEvent, release: boolean) {
    const source = dragging.current;
    if (!source || e.pointerId !== source.pointer) return;
    if (
      !source.held &&
      Math.hypot(source.x - e.clientX, source.y - e.clientY) < 7
    ) {
      if (release) drop();
      return;
    }
    source.held = true;
    const box = root.current!.getBoundingClientRect();
    const x = ((e.clientX - box.left) * w) / box.width,
      y = ((e.clientY - box.top) * h) / box.height;
    const i = l.boards[0]!.slots.findIndex(
      (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h,
    );
    const id = t.marked(d);
    const over = id && t.legal(id, i) && source.from !== i ? i : undefined;
    if (!release) {
      lift({ x, y, from: source.from, over });
      return;
    }
    swallow.current = true;
    drop();
    if (over !== undefined)
      select(
        source.from === undefined
          ? { target: id!, first: over }
          : { first: source.from, second: over },
      );
  }
  const c: CampProps = {
    t,
    l,
    d,
    show,
    select,
    send,
    take,
    menu,
    blocked,
    failed: failed === stamp,
    posting,
    finished,
    guidance,
    moving,
    bumped: carry?.over,
    avatar: (id) => avatarFor?.(t.member(id)?.avatarId ?? ''),
    replay: finished && view.capabilities.control ? props.replay : undefined,
  };
  const variables = {
    '--pk-size': l.unit + 'px',
    '--pk-type': Math.max(18, l.unit * 21) + 'px',
    '--pk-small': Math.max(16, l.unit * 17) + 'px',
  } as CSSProperties;
  return (
    <div
      className="pk-meadow"
      ref={root}
      data-role={publicTable ? 'host' : 'player'}
      data-mode={l.mode}
      data-garden={props.light ? 'paper' : undefined}
      data-miniature={!!parts?.length}
      data-quality={props.light ? 'light' : 'standard'}
      data-still={props.reducedMotion}
      data-phase={t.phase}
      data-revision={view.revision}
      style={variables}
      onKeyDown={(e) => {
        if (
          e.key === 'Escape' &&
          !page &&
          !whole &&
          (d.first !== undefined || carry)
        ) {
          e.preventDefault();
          e.stopPropagation();
          drop();
          select(d.target ? { target: d.target } : {});
        }
      }}
      onPointerDownCapture={() => {
        swallow.current = false;
      }}
      onPointerMove={(e) => drag(e, false)}
      onPointerUp={(e) => drag(e, true)}
      onPointerCancel={drop}
      onClickCapture={(e) => {
        if (swallow.current && e.detail) {
          e.stopPropagation();
          e.preventDefault();
          swallow.current = false;
        }
      }}
    >
      <TrioMatte />
      {!!w && (
        <>
          {!props.light && (
            <Garden parts={parts} layout={l} draw={draw || publicTable} />
          )}
          {whole && t.me ? (
            <WholeTable
              seats={t.order.map((id) => ({
                id,
                number: t.number(id),
                name: t.name(id),
                mine: id === t.me,
                wins: t.game.winsBySeat[id]!,
                avatar: c.avatar(id),
                active: t.active(id),
                status: t.dealt
                  ? t.active(id)
                    ? '待翻牌'
                    : '已翻牌'
                  : t.winners.includes(id)
                    ? '胜出'
                    : t.active(id)
                      ? '行动中'
                      : '等待',
                cards: t.game.boards[id]!,
                total: t.result?.scores[id]?.total,
              }))}
              round={t.game.roundNumber}
              title={t.title}
              ready={ready}
              reducedMotion={props.reducedMotion}
              onBack={() => leaveWhole(ready)}
              menu={menu}
              reading={!!page}
              onRead={(tab, node) => {
                opener.current = node;
                book(tab);
              }}
            />
          ) : (
            <div className="pk-ground" inert={!!page}>
              <Camp c={c} />
            </div>
          )}
          {carry && !whole && (
            <div
              className="pk-carry"
              style={{ left: carry.x, top: carry.y }}
              aria-hidden="true"
            >
              <Tile
                face={
                  carry.from === undefined
                    ? t.game.held
                    : t.game.boards[t.me!]![carry.from]!.card
                }
              />
            </div>
          )}
          {page && <Journal page={page} c={c} close={close} />}
        </>
      )}
    </div>
  );
}
