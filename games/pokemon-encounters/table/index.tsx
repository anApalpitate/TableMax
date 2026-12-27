import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import type { TableProps } from '@tablemax/web-host';
import { field, type Choice, type Action } from './field';
import { Camp, Spotlight, type Page, type CampProps } from './Camp';
import { Journal } from './Journal';
import { Tile } from './Pieces';
import { landscape, type Layout } from './layout';
import { sunlight } from './sunlight';
import { useReceipt } from './receipt';
import './meadow.css';

function Garden({ layout, draw }: { layout: Layout; draw: boolean }) {
  const node = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof sunlight>>(undefined);
  const [version, refresh] = useState(0);
  useLayoutEffect(() => {
    const canvas = node.current!;
    const lost = (e: Event) => {
      e.preventDefault();
      canvas.parentElement?.setAttribute('data-garden', 'paper');
    };
    const restore = () => refresh((i) => i + 1);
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
    try {
      scene.current?.paint(layout, draw);
      canvas.parentElement?.setAttribute(
        'data-garden',
        scene.current ? 'valley' : 'paper',
      );
    } catch {
      canvas.parentElement?.setAttribute('data-garden', 'paper');
    }
  }, [layout, draw, version]);
  return <canvas className="pk-world" aria-hidden="true" ref={node} />;
}

interface Carry {
  x: number;
  y: number;
  from: number | undefined;
  over: number | undefined;
}
export default function Meadow(props: TableProps) {
  const { view, act, finished, menu, avatarFor, locked } = props;
  const root = useRef<HTMLDivElement>(null);
  const [[w, h], resize] = useState<[number, number]>([0, 0]);
  const t = useMemo(() => field(view), [view]);
  const { publicTable, stamp } = t;
  const draw = t.dealt || t.phase === 'draw';
  const l = useMemo(
    () => landscape(w, h, t.order.length, publicTable, !!t.result),
    [w, h, t.order.length, publicTable, t.result !== null],
  );
  const [draft, pick] = useState<{ stamp: string; choice: Choice }>();
  const [failed, fail] = useState<string>();
  const [posting, post] = useState(false);
  const [page, book] = useState<Page>();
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
  const moving = useReceipt(t, props);
  const blocked = locked || posting || view.paused;
  function close() {
    book(undefined);
    const node = opener.current;
    requestAnimationFrame(() => {
      if (node?.isConnected) node.focus({ preventScroll: true });
    });
  }
  function show(p: Page) {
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
    book(undefined);
    fail(undefined);
  }, [stamp]);
  useLayoutEffect(() => {
    drop();
  }, [blocked, w, h, props.resync, page]);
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
      if (await act(action))
        pick((prev) => (prev?.stamp === stamp ? undefined : prev));
      else fail(stamp);
    } catch {
      fail(stamp);
    } finally {
      saving.current = false;
      post(false);
    }
  }
  function take(e: PointerEvent<HTMLButtonElement>) {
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
      data-still={props.reducedMotion}
      data-phase={t.phase}
      data-revision={view.revision}
      style={variables}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !page && (d.first !== undefined || carry)) {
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
      {!!w && (
        <>
          <Garden layout={l} draw={draw} />
          <div className="pk-ground" inert={!!page}>
            <Camp c={c} />
          </div>
          {carry && (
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
          {moving && <Spotlight key={moving.id} entry={moving} />}
          {page && <Journal page={page} c={c} close={close} />}
        </>
      )}
    </div>
  );
}
