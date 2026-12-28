import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { TableProps } from '@tablemax/web-host';
import type { PowerGridLog, PowerGridView } from '../types';
import { snapshot, newResult } from './model';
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
export function useResult(props: TableProps, grid: PowerGridView) {
  const now = snapshot(props, grid);
  const last = useRef(now);
  const [effect, show] = useState<PowerGridLog | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const untrack = useRef<(() => void) | undefined>(undefined);
  const quiet = props.muted || props.view.paused;
  useLayoutEffect(() => {
    const prior = last.current;
    last.current = now;
    if (prior.resync !== now.resync || props.view.paused || quiet)
      audio.current?.pause();
    if (prior.resync !== now.resync || props.view.paused) {
      show(null);
      return;
    }
    if (prior.revision === now.revision) return;
    const event = newResult(prior, now, grid.history);
    show(event);
    const cue = event && sounds[event.verb];
    const src = cue && sources[cue];
    if (!quiet && src && document.visibilityState === 'visible') {
      audio.current?.pause();
      const next = new Audio(src);
      untrack.current?.();
      setPlaybackVolume(
        next,
        Object.hasOwn(resourceCues, event.verb) ? 0.34 : 0.48,
      );
      untrack.current = trackPlaybackVolume(next);
      audio.current = next;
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
    };
  }, []);
  return effect;
}
