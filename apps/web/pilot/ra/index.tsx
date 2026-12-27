import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PilotProps } from '../contract';
import { pilgrimage, decisionKey, type Action } from './domain';
import { arrange, type Draft } from './design';
import { Atelier } from './Atelier';
import { Audience, Controls, Header, type Props } from './Controls';
import { Handover, Acquired } from './Settlement';
import { Ledger, type Page } from './Ledger';
import { useReceipt } from './feedback';
import type { Grasp } from './atelier/riverbank';
import './sun.css';

type Projection = 'waiting' | 'painted' | 'flat';
export default function Sun(props: PilotProps) {
  const { view, act, locked, reducedMotion, finished, menu } = props;
  const root = useRef<HTMLDivElement>(null);
  const [size, resize] = useState<[number, number]>([0, 0]);
  const [saved, pick] = useState<{ key: string; draft: Draft }>();
  const [status, present] = useState<Projection>('waiting');
  const [page, show] = useState<Page>();
  const [over, hover] = useState<string>();
  const [grab, hold] = useState<Grasp>();
  const [selectedSeat, inspect] = useState<string>();
  const submitting = useRef(false);
  const [posting, busy] = useState(false);
  const table = useMemo(() => pilgrimage({ view, finished }), [view, finished]);
  const key = decisionKey(view);
  const draft = saved?.key === key ? saved.draft : null;
  const { id, event, moving, activity } = useReceipt(table, props);
  const layout = useMemo(
    () => arrange(table, Math.max(size[0], 1), Math.max(size[1], 1), draft),
    [size, draft, table],
  );
  const version = id + ':' + size.join('x');
  const current = useRef(version);
  const denied =
    locked || posting || view.paused || finished || status === 'waiting';
  const stage = useMemo(
    () => ({
      table,
      layout,
      draft,
      receipt: moving,
      hover: over,
      hold: grab,
      still: reducedMotion,
      selectedSeat,
    }),
    [table, layout, draft, moving, over, grab, reducedMotion, selectedSeat],
  );
  useLayoutEffect(() => {
    const element = root.current!;
    function adjust() {
      const w = element.clientWidth,
        h = element.clientHeight;
      if (w && h)
        resize((old) => (old[0] === w && old[1] === h ? old : [w, h]));
    }
    const obs = new ResizeObserver(adjust);
    obs.observe(element);
    adjust();
    return () => obs.disconnect();
  }, []);
  useLayoutEffect(() => {
    current.current = version;
    hold(undefined);
    hover(undefined);
  }, [version]);
  useLayoutEffect(() => {
    show(undefined);
    pick(undefined);
  }, [view.instanceId, view.branch, view.self.seatId]);
  useLayoutEffect(() => {
    if (finished) show(undefined);
    inspect(undefined);
  }, [finished]);
  useLayoutEffect(() => {
    if (table.turn && !locked) show(undefined);
  }, [key]);
  function set(d: Draft) {
    if (!denied && version === current.current) pick({ key, draft: d });
  }
  async function submit(a: Action) {
    if (
      denied ||
      submitting.current ||
      version !== current.current ||
      !table.actions.includes(a)
    )
      return;
    submitting.current = true;
    busy(true);
    try {
      const accepted = await act(a);
      if (accepted) pick((old) => (old?.key === key ? undefined : old));
    } finally {
      submitting.current = false;
      busy(false);
    }
  }
  const ctx: Props = {
    t: table,
    l: layout,
    version,
    draft,
    set,
    open: show,
    send: submit,
    locked: denied,
    menu,
    hold,
    hover,
    receipt: event,
    replay: finished && view.capabilities?.control ? props.replay : undefined,
    waiting: locked,
  };
  return (
    <div
      className="sun-bank"
      ref={root}
      data-phase={layout.mode}
      data-art={status}
      data-still={reducedMotion}
      data-revision={view.revision}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !page && draft) {
          e.stopPropagation();
          set(null);
        }
      }}
    >
      {!!size[0] && (
        <>
          <Atelier stage={stage} onState={present} />
          <div className="sun-board" inert={!!page || status === 'waiting'}>
            <Header ctx={ctx} />
            <Audience ctx={ctx} />
            {layout.mode === 'sale' ? (
              <Acquired ctx={ctx} />
            ) : layout.mode === 'handover' ? (
              <Handover
                ctx={ctx}
                seat={table.get(selectedSeat) ?? table.me ?? table.actor!}
                change={inspect}
              />
            ) : (
              <Controls ctx={ctx} />
            )}
          </div>
          {page && (
            <Ledger
              t={table}
              page={page}
              close={() => show(undefined)}
              open={show}
              activity={activity}
            />
          )}
        </>
      )}
      {status === 'waiting' && (
        <div className="sun-loader" role="status">
          太阳船靠岸中
        </div>
      )}
      {(posting || locked) && !view.paused && !finished && (
        <div role="status" className="sun-post">
          等待保存
        </div>
      )}
    </div>
  );
}
