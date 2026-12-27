import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PilotProps } from '../contract';
import { audio, type Sound } from './assets';
import { type Table, type Tile } from './domain';
import { publicRecord, type RecordLine } from './chronicle';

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
  if (g.epoch > old.epoch) return { kind: 'epoch', source };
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
  { view, muted, reducedMotion }: PilotProps,
) {
  const previous = useRef<{ table: Table; v: PilotProps['view'] } | null>(null);
  const [saved, show] = useState<Receipt>();
  const [activity, add] = useState<RecordLine[]>(() => publicRecord(t));
  const player = useRef<HTMLAudioElement | null>(null);
  const sounded = useRef<string>('');
  const id = [
    view.instanceId,
    view.branch,
    view.revision,
    view.decisionId,
  ].join('/');
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { table: t, v: view };
    if (!old) return;
    const before = old.v;
    const same =
      before.instanceId === view.instanceId &&
      before.branch === view.branch &&
      before.self.role === view.self.role &&
      before.self.seatId === view.self.seatId;
    if (
      !same ||
      view.revision < before.revision ||
      view.revision > before.revision + 1
    ) {
      add(publicRecord(t));
      show(undefined);
      return;
    }
    if (
      view.revision === before.revision ||
      JSON.stringify(old.table.game) === JSON.stringify(t.game)
    )
      return;
    const entries = publicRecord(t, old.table);
    if (entries.length) add((lines) => [...entries, ...lines]);
    const change = transition(old.table, t);
    if (!change) return;
    show({
      ...change,
      previous: old.table,
      scene: t,
      at: performance.now(),
      id,
    });
  }, [id, t, view]);
  useEffect(() => {
    if (!saved || saved.id !== id || sounded.current === id) return;
    sounded.current = id;
    if (muted) return;
    const voice = new Audio(audio(saved.kind));
    voice.volume = 0.68;
    player.current = voice;
    void voice.play().catch(() => {});
    return () => {
      voice.pause();
      player.current = null;
    };
  }, [id, muted, saved]);
  return {
    id,
    activity,
    event: saved?.id === id ? saved : undefined,
    moving: !reducedMotion && saved?.id === id ? saved : undefined,
  };
}
