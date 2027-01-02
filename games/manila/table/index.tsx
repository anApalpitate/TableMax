import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TableProps } from '@tablemax/web-host';
import { ShipOutcomes } from './ShipOutcomes';
import { GodotStage } from './GodotStage';
import { Chart, Plaques, type Anchors, type WindowTab } from './signs';
import { Logbook } from './tally';
import { Stations } from './stations';
import { Mast, Rail } from './welcome';
import { committed, useFoley } from './foley';
import { remittances } from './accounts';
import {
  initialDraft,
  legal,
  passage,
  replaceCargo,
  stageModel,
  voyageReceipt,
  steer,
  type Action,
  type CargoId,
  type Draft,
} from './voyage';
import './table.css';

type Tab = { tab: WindowTab; id: string; session: string };
type Receipt = { key: string; state: 'sending' | 'accepted' | 'error' };

export default function Manila({
  view,
  act,
  locked,
  muted,
  reducedMotion,
  finished,
  menu,
  replay,
  avatarFor,
  resync,
  light,
  pack,
  pilotAudio = true,
}: TableProps & { pack?: string | undefined; pilotAudio?: boolean }) {
  const p = useMemo(
    () => passage(view, finished, avatarFor),
    [view, finished, avatarFor],
  );
  const { g, scope, version } = p;
  const before = useRef<ReturnType<typeof passage> | null>(null);
  const arrival = useRef(false);
  const stream = useRef(resync);
  const [scratch, store] = useState<{ scope: string; value: Draft } | null>(
    null,
  );
  const d = scratch?.scope === scope ? scratch.value : initialDraft(g);
  const [sheet, show] = useState<Tab | null>(null);
  // Reading public information is independent of a decision. Draft actions
  // still expire as soon as the decision changes.
  const book =
    sheet?.session === p.session && (sheet.tab !== 'receipts' || p.records)
      ? sheet
      : null;
  const [proof, stamp] = useState<Receipt | null>(null);
  const inflight = useRef<Receipt | null>(null);
  const [status, statusChanged] = useState<'loading' | 'ready' | 'fallback'>(
    'loading',
  );
  const [paint, display] = useState<{
    frame: Anchors;
    p: typeof p;
    model: ReturnType<typeof stageModel>;
    d: Draft;
  } | null>(null);
  const [hint, setHint] = useState<{ key: string; id: string } | null>(null);
  const near = hint?.key === version ? hint.id : '';
  const active = proof?.key === version ? proof.state : null;
  const saving = active === 'sending' || active === 'accepted';
  const pending = locked || view.paused || saving;
  const animate =
    !reducedMotion &&
    stream.current === resync &&
    !document.hidden &&
    !book &&
    (before.current?.version === version
      ? arrival.current
      : committed(before.current, p));
  const outcomes = useRef<ReturnType<typeof voyageReceipt> | null>(null);
  const landings =
    !animate || !before.current
      ? null
      : before.current.version === version
        ? outcomes.current
        : voyageReceipt(before.current.g, g);
  const model = { ...stageModel(p, d, animate), remit: remittances(g) };
  // Keep the last complete set of labels only while the next frame of the
  // same layout is being drawn. Never cross a phase, resize or rollback.
  const art = light ? 'plain' : status;
  const aligned = art === 'ready' && paint?.frame.key === model.key;
  const freeze =
    art === 'ready' &&
    paint &&
    !aligned &&
    paint.p.session === p.session &&
    paint.p.g.phase === p.g.phase &&
    paint.p.page === p.page
      ? paint
      : null;
  const anchors = aligned ? paint!.frame : (freeze?.frame ?? null);
  const rendering = anchors
    ? 'stage'
    : light || art === 'fallback'
      ? 'plain'
      : 'chart';
  const onStage = freeze ?? { p, d, model };
  useFoley(p, muted || !pilotAudio);
  useLayoutEffect(() => {
    outcomes.current = landings;
    arrival.current = animate;
    stream.current = resync;
    before.current = p;
  });
  useLayoutEffect(() => {
    if (locked || book) setHint(null);
    if (sheet && (!book || (locked && !saving))) show(null);
  }, [locked, sheet, book, saving]);
  function edit(patch: Partial<Draft>) {
    if (pending) return;
    store({ scope, value: { ...d, ...patch } });
    if (active === 'error') stamp(null);
  }
  function close() {
    show(null);
    if (g.phase !== 'financing' && d.title) edit({ title: '' });
  }
  function open(tab: WindowTab, id?: string) {
    if (tab !== 'shares' && g.phase !== 'financing' && d.title)
      edit({ title: '' });
    show({ tab, session: p.session, id: id ?? p.me ?? g.seatOrder[0]! });
  }
  async function send(action: Action) {
    if (
      pending ||
      inflight.current?.key === version ||
      before.current?.version !== version
    )
      return;
    const valid = action === p.next || (p.acting && p.actions.includes(action));
    if (!valid) return;
    const now: Receipt = { key: version, state: 'sending' };
    inflight.current = now;
    stamp(now);
    let ok = false;
    try {
      ok = await act(action);
    } catch {
      /* Keep the selection available after a rejected save. */
    }
    if (inflight.current !== now) return;
    if (!ok) inflight.current = null;
    else if (book?.tab === 'shares')
      show((current) => (current === book ? null : current));
    stamp({ key: version, state: ok ? 'accepted' : 'error' });
  }
  function commit(key: string) {
    const action = legal(p, key);
    if (action) void send(action);
  }
  function choose(key: string) {
    if (pending || !model.live.includes(key)) return;
    setHint(null);
    if (key === 'stay') {
      commit(key);
      return;
    }
    if (p.page === 'setup') {
      edit({ setup: replaceCargo(g, d.setup, key as CargoId) });
      return;
    }
    if (legal(p, key)) edit({ selected: key === d.selected ? '' : key });
  }
  const receive = useCallback(
    (markers: Record<string, unknown>) => {
      if (markers.key !== model.key || !markers.tags) return;
      // A post-draw signal without the positions for this fleet is not usable.
      const tags = markers.tags as Anchors['tags'];
      const prefix =
        p.page === 'result'
          ? 'route-'
          : p.page === 'board' && !p.host
            ? 'board-'
            : ['coast', 'setup', 'pilot', 'board'].includes(p.page)
              ? 'lane-'
              : null;
      if (
        prefix &&
        model.boats.some((boat) => {
          const rect = tags[prefix + boat.id];
          return (
            !Array.isArray(rect) ||
            rect.length !== 4 ||
            !rect.every(Number.isFinite) ||
            rect[2] <= 0 ||
            rect[3] <= 0
          );
        })
      ) {
        display(null);
        return;
      }
      display({ frame: markers as Anchors, p, d, model });
    },
    [p, d, model],
  );
  const chart = { p, d, model, anchors, edit, choose, pending, open, commit };
  return (
    <section
      className="mh-table"
      data-page={p.page}
      data-phase={g.phase}
      data-voyage={g.voyage}
      data-role={p.host ? 'host' : 'player'}
      data-acting={p.acting}
      data-still={reducedMotion}
      data-art={art}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && book) {
          e.preventDefault();
          e.stopPropagation();
          close();
          return;
        }
        if (
          e.key === 'Escape' &&
          !book &&
          !pending &&
          (d.selected || d.moves.length || d.title)
        ) {
          e.preventDefault();
          e.stopPropagation();
          edit({ selected: '', moves: [], title: '' });
        }
      }}
    >
      <Chart value={chart}>
        <Mast menu={menu} art={art} />
        <div className="mh-view" data-render={rendering}>
          {!light && (
            <GodotStage
              pack={pack}
              model={model}
              version={`${version}:${resync ?? 0}`}
              reducedMotion={reducedMotion}
              interactive={!pending && !book && p.acting && !freeze}
              onStatus={(next) => {
                if (next !== 'ready') display(null);
                statusChanged(next);
              }}
              onResize={() => display(null)}
              onFrame={receive}
              onEvent={(event) => {
                if (typeof event.id !== 'string' || pending || book) return;
                if (event.type === 'pick') choose(event.id);
                else if (
                  event.type === 'steer' &&
                  p.page === 'pilot' &&
                  typeof event.steps === 'number'
                ) {
                  const approved = steer(
                    p.actions,
                    d.moves,
                    event.id as CargoId,
                    event.steps,
                  );
                  if (approved) edit({ moves: approved.moves });
                } else if (event.type === 'near')
                  setHint({
                    key: version,
                    id: model.live.includes(event.id) ? event.id : '',
                  });
              }}
            />
          )}
          <Chart
            value={freeze ? { ...chart, ...onStage, pending: true } : chart}
          >
            <div
              className={'mh-signs' + (anchors ? '' : ' mh-plain')}
              data-layout={onStage.p.page}
              inert={!!freeze}
            >
              <Plaques />
              <Stations />
            </div>
          </Chart>
          {landings && (landings.roll || landings.boats.length > 0) && (
            <ShipOutcomes key={version} {...landings} fleet={g.boats} />
          )}
        </div>
        <Rail
          replay={
            (p.ended || (g.pilot && finished)) && view.capabilities.control
              ? replay
              : undefined
          }
          send={send}
          near={near}
          saving={saving}
          error={active === 'error'}
        />
        {book && <Logbook tab={book.tab} id={book.id} close={close} />}
      </Chart>
    </section>
  );
}
