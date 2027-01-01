import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TableProps } from '@tablemax/web-host';
import { pilgrimage, decisionKey, type Action } from './domain';
import { arrange, type Draft } from './design';
import { Atelier } from './Atelier';
import { Audience, Controls, Header, type Props } from './Controls';
import { Handover, Acquired } from './Settlement';
import { Ledger, type Page } from './Ledger';
import { passage } from './arrival';
import { Passage } from './Passage';
import { useReceipt } from './feedback';
import { useBoatNudge } from './preferences';
import type { Grasp } from './atelier/riverbank';
import './sun.css';

type Projection = 'waiting' | 'painted' | 'flat';
export default function Sun(props: TableProps & { pilot?: boolean }) {
  const { view, act, locked, reducedMotion, finished, menu, avatarFor } = props;
  const root = useRef<HTMLDivElement>(null);
  const [size, resize] = useState<[number, number]>([0, 0]);
  const [saved, pick] = useState<{ key: string; draft: Draft }>();
  const [projection, present] = useState<Projection>('waiting');
  const status = props.light ? 'flat' : projection;
  const [page, show] = useState<Page>();
  const [over, hover] = useState<string>();
  const [grab, hold] = useState<Grasp>();
  const [selectedSeat, inspect] = useState<string>();
  const submitting = useRef(false);
  const [posting, busy] = useState(false);
  const pushBoat = useBoatNudge();
  const table = useMemo(
    () => pilgrimage({ view, finished, ...(avatarFor ? { avatarFor } : {}) }),
    [view, finished, avatarFor],
  );
  const key = decisionKey(view);
  const draft = saved?.key === key ? saved.draft : null;
  const { id, event, moving, activity } = useReceipt(
    table,
    props,
    !!page || !!draft || !!grab,
    size,
  );
  const lastPreference = useRef(pushBoat);
  const [ignoredPush, ignore] = useState<string>();
  useLayoutEffect(() => {
    if (lastPreference.current !== pushBoat) {
      lastPreference.current = pushBoat;
      ignore(id);
    }
  }, [id, pushBoat]);
  const nudge =
    !!table.me &&
    pushBoat &&
    ignoredPush !== id &&
    moving?.kind === 'open' &&
    table.auction?.cause !== 'drawRa';
  const layout = useMemo(
    () => arrange(table, Math.max(size[0], 1), Math.max(size[1], 1), draft),
    [size, draft, table],
  );
  const version = id + ':' + size.join('x');
  const current = useRef(version);
  const denied = locked || posting || view.paused || finished;
  const plan = useMemo(
    () => passage(table, layout, moving?.previous),
    [table, layout, moving],
  );
  const stage = useMemo(
    () => ({
      table,
      layout,
      plan,
      draft,
      receipt: moving,
      hover: over,
      hold: grab,
      still: reducedMotion,
      selectedSeat,
      nudge,
    }),
    [
      table,
      layout,
      plan,
      draft,
      moving,
      over,
      grab,
      reducedMotion,
      selectedSeat,
      nudge,
    ],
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
  }, [finished, table.settlement?.epoch]);

  function set(d: Draft) {
    if (!denied && version === current.current) pick({ key, draft: d });
  }
  async function submit(a: Action) {
    if (
      denied ||
      submitting.current ||
      version !== current.current ||
      (!table.actions.includes(a) && a !== table.nextEpoch)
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
    pilot: !!props.pilot,
  };
  return (
    <div
      className="sun-bank"
      data-ra-world
      data-role={table.host ? 'host' : 'player'}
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
          <Atelier stage={stage} onState={present} light={!!props.light} />
          {moving && (
            <Passage
              key={moving.id}
              epoch={table.game.epoch}
              plan={plan}
              layout={layout}
              light={status === 'flat'}
            />
          )}
          <div className="sun-board" inert={!!page}>
            <Header ctx={ctx} />
            <Audience ctx={ctx} />
            {layout.mode === 'sale' ? (
              <Acquired ctx={ctx} />
            ) : layout.mode === 'handover' ? (
              <Handover
                ctx={ctx}
                seat={
                  table.get(selectedSeat) ??
                  table.me ??
                  table.get(table.game.winner) ??
                  table.actor ??
                  table.game.players[0]!
                }
                change={inspect}
                motion={moving}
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
      {posting && !view.paused && !finished && (
        <div role="status" className="sun-post">
          等待保存
        </div>
      )}
    </div>
  );
}
