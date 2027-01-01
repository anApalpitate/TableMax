import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  claimAudioEvent,
  setPlaybackVolume,
  trackPlaybackVolume,
  type TableProps,
} from '@tablemax/web-host';
import { audio, type Sound } from './assets';
import { type Table, type Tile } from './domain';
import {
  publicRecord,
  recordChange,
  recordGap,
  type RecordLine,
} from './chronicle';

export interface Receipt {
  previous: Table;
  scene: Table;
  kind: Sound;
  tile?: Tile;
  source?: string;
  at: number;
  id: string;
}
export function transition(
  previous: Table,
  scene: Table,
): Omit<Receipt, 'previous' | 'scene' | 'at' | 'id'> | undefined {
  const old = previous.game,
    g = scene.game;
  const source = old.actor ?? '';
  if (g.phase === 'ended' && old.phase !== 'ended') {
    return { kind: 'final', source };
  }
  if (g.phase === 'settlement' && old.phase !== 'settlement')
    return { kind: 'epoch', source };
  if (g.scenes.some((s) => s.kind === 'won')) return { kind: 'won', source };
  if (g.scenes.some((s) => s.kind === 'god')) return { kind: 'god', source };
  if (g.scenes.some((s) => s.kind === 'disaster'))
    return { kind: 'disaster', source };
  if (g.scenes.some((s) => s.kind === 'ra')) return { kind: 'arrival', source };
  if (old.auction && !g.auction)
    return {
      kind: old.auction.cause === 'invokeFull' ? 'clear' : 'hold',
      source,
    };
  if (!old.auction && g.auction) return { kind: 'open', source };
  if (
    g.auction &&
    old.auction &&
    g.auction.bids.length > old.auction.bids.length
  )
    return { kind: 'bid', source };
  const tile = g.lot.find((a, i) => a?.id && a.id !== old.lot[i]?.id);
  if (tile) return { kind: 'draw', tile, source };
}

export function useReceipt(
  t: Table,
  {
    view,
    muted,
    reducedMotion,
    resync,
    pilot,
  }: TableProps & { pilot?: boolean },
  occupied: boolean,
  size: readonly number[],
) {
  const previous = useRef<{
    table: Table;
    v: TableProps['view'];
    snapshot: number | undefined;
  } | null>(null);
  const [saved, show] = useState<Receipt>();
  const [motion, animate] = useState<string>();
  const dimensions = useRef(size);
  const [activity, add] = useState<RecordLine[]>(() => publicRecord(t));
  const sounded = useRef<string>('');
  const id = [
    view.instanceId,
    view.branch,
    view.revision,
    view.decisionId,
  ].join('/');
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { table: t, v: view, snapshot: resync };
    if (!old) return;
    const mode = recordChange(old.v, view);
    const resized = dimensions.current !== size;
    dimensions.current = size;
    const blocked =
      occupied || reducedMotion || view.paused || document.hidden || resized;
    if (blocked) animate(undefined);
    const resynced = old.snapshot !== resync;
    if (resynced || mode === 'replace' || mode === 'gap') show(undefined);
    if (mode === 'replace') {
      add(publicRecord(t));
      return;
    }
    if (
      mode === 'same' ||
      JSON.stringify(old.table.game) === JSON.stringify(t.game)
    )
      return;
    if (mode === 'gap') {
      add(recordGap);
      return;
    }
    const entries = publicRecord(t, old.table);
    if (entries.length) add((lines) => [...entries, ...lines].slice(0, 120));
    if (resynced) return;
    const change = transition(old.table, t);
    if (!change) return;
    if (!blocked) animate(id);
    show({
      ...change,
      previous: old.table,
      scene: t,
      at: performance.now(),
      id,
    });
  }, [id, resync, t, view, occupied, size, reducedMotion]);
  useEffect(() => {
    if (!motion) return;
    const clear = () => animate(undefined);
    const timer = window.setTimeout(clear, 1550);
    document.addEventListener('visibilitychange', clear);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', clear);
    };
  }, [motion]);
  useEffect(() => {
    if (!saved || saved.id !== id || sounded.current === id) return;
    sounded.current = id;
    if (muted || document.hidden) return;
    const voice = new Audio(audio(saved.kind));
    // A won lot (or a god exchange) can resolve its disasters automatically
    // in the very same save. One accent covers the entire disaster queue.
    const disaster =
      saved.kind !== 'disaster' &&
      saved.scene.game.scenes.some((s) => s.kind === 'disaster');
    const gain =
      saved.kind === 'draw' || saved.kind === 'bid'
        ? 0.4
        : saved.kind === 'final' || saved.kind === 'epoch'
          ? 0.66
          : 0.55;
    setPlaybackVolume(voice, gain);
    const releaseVolume = trackPlaybackVolume(voice);
    let stopped = false;
    function stop() {
      stopped = true;
      voice.onended = null;
      voice.pause();
    }
    function hide() {
      if (document.hidden) stop();
    }
    document.addEventListener('visibilitychange', hide);
    void (async () => {
      const granted = pilot || (await claimAudioEvent('ra/' + id));
      if (!granted || stopped || document.hidden) return;
      if (disaster)
        voice.onended = () => {
          voice.onended = null;
          if (stopped || document.hidden) return;
          voice.src = audio('disaster');
          setPlaybackVolume(voice, 0.55);
          void voice.play().catch(() => undefined);
        };
      await voice.play();
    })().catch(() => {});
    return () => {
      stop();
      releaseVolume();
      document.removeEventListener('visibilitychange', hide);
    };
  }, [id, muted, pilot, saved]);
  return {
    id,
    activity,
    event: saved?.id === id ? saved : undefined,
    moving:
      !occupied && !reducedMotion && motion === id && saved?.id === id
        ? saved
        : undefined,
  };
}
