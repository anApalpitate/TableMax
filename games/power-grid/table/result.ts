import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { TableProps } from '@tablemax/web-host';
import type { PowerGridView } from '../types';
import {
  snapshot,
  newResult,
  delivery,
  beforeCommit,
  type Receipt,
} from './model';
import { sources } from '../ui/sources';
import { resourceCues } from '../ui/saved-presentation';

const sounds: Record<string, keyof typeof sources> = {
  ...resourceCues,
  offer: 'offer',
  bid: 'bid',
  'purchase-plant': 'plant',
  build: 'build',
  run: 'run',
  supply: 'supply',
  step: 'step',
  end: 'end',
  'discard-plant': 'retire',
  regions: 'regions',
};
export function useResult(
  props: TableProps,
  grid: PowerGridView,
  reading: boolean,
) {
  const now = snapshot(props, grid);
  const last = useRef({
    stamp: now,
    step: grid.step,
    facts: beforeCommit(grid),
  });
  const [effect, show] = useState<Receipt | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const untrack = useRef<(() => void) | undefined>(undefined);
  const quiet = props.muted || props.view.paused;
  useLayoutEffect(() => {
    const { stamp: prior, step, facts } = last.current;
    last.current = { stamp: now, step: grid.step, facts: beforeCommit(grid) };
    if (
      audio.current &&
      (prior.revision !== now.revision || prior.resync !== now.resync || quiet)
    )
      audio.current.onended = null;
    if (prior.resync !== now.resync || props.view.paused || quiet)
      audio.current?.pause();
    if (prior.resync !== now.resync || props.view.paused) {
      show(null);
      return;
    }
    const live = !props.reducedMotion && !document.hidden && !reading;
    if (prior.revision === now.revision) {
      if (!live && effect?.live) show({ ...effect, live: false });
      return;
    }
    const event = newResult(prior, now, grid.history);
    show(event ? delivery(event, facts, grid, live) : null);
    // Step 3 can take effect inside another action without its own log.
    const changedStep =
      prior.instanceId === now.instanceId &&
      prior.branch === now.branch &&
      prior.revision + 1 === now.revision &&
      grid.step > step &&
      event?.verb !== 'end';
    const cue = (event && sounds[event.verb]) ?? (changedStep ? 'step' : null);
    const src = cue && sources[cue];
    if (!quiet && src && document.visibilityState === 'visible') {
      audio.current?.pause();
      const next = new Audio(src);
      untrack.current?.();
      setPlaybackVolume(
        next,
        event && Object.hasOwn(resourceCues, event.verb) ? 0.34 : 0.48,
      );
      untrack.current = trackPlaybackVolume(next);
      audio.current = next;
      if (changedStep && cue !== 'step')
        next.onended = () => {
          next.onended = null;
          if (document.hidden || audio.current !== next) return;
          next.src = sources.step;
          setPlaybackVolume(next, 0.48);
          void next.play().catch(() => undefined);
        };
      void next.play().catch(() => {});
    }
  });
  useEffect(() => {
    if (!effect) return;
    const id = setTimeout(() => show(null), 2400);
    return () => clearTimeout(id);
  }, [effect]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        if (audio.current) audio.current.onended = null;
        audio.current?.pause();
        show(null);
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      untrack.current?.();
      untrack.current = undefined;
      document.removeEventListener('visibilitychange', hide);
      audio.current?.pause();
      audio.current = null;
    };
  }, []);
  return effect;
}
