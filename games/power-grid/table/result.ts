import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { TableProps } from '@tablemax/web-host';
import type { PowerGridLog, PowerGridView } from '../types';
import { snapshot, newResult } from './model';
import offer from '../../../assets/games/power-grid/audio/offer.flac?url';
import bid from '../../../assets/games/power-grid/audio/bid-v2.flac?url';
import plant from '../../../assets/games/power-grid/audio/plant-v2.flac?url';
import fuel from '../../../assets/games/power-grid/audio/fuel-v2.flac?url';
import build from '../../../assets/games/power-grid/audio/build-v2.flac?url';
import run from '../../../assets/games/power-grid/audio/run-v2.flac?url';
import retire from '../../../assets/games/power-grid/audio/retire.flac?url';
import supply from '../../../assets/games/power-grid/audio/supply-v3.flac?url';
import step from '../../../assets/games/power-grid/audio/step.flac?url';
import end from '../../../assets/games/power-grid/audio/end-v2.flac?url';

const sounds: Record<string, string> = {
  offer,
  bid,
  'purchase-plant': plant,
  'buy-resource': fuel,
  build,
  run,
  supply,
  step,
  end,
  'discard-plant': retire,
  transfer: fuel,
  'swap-resources': fuel,
  salvage: fuel,
  regions: step,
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
    const src = event && sounds[event.verb];
    if (!quiet && src && document.visibilityState === 'visible') {
      audio.current?.pause();
      const next = new Audio(src);
      untrack.current?.();
      const rates: Record<string, number> = {
        transfer: 1.14,
        'swap-resources': 0.85,
        salvage: 0.74,
        regions: 0.89,
      };
      next.preservesPitch = false;
      next.playbackRate = rates[event.verb] ?? 1;
      setPlaybackVolume(
        next,
        ['transfer', 'swap-resources', 'buy-resource'].includes(event.verb)
          ? 0.34
          : 0.48,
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
