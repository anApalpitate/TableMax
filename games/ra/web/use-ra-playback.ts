import { useEffect, useRef, type RefObject } from 'react';
import {
  claimAudioEvent,
  setPlaybackVolume,
  trackPlaybackVolume,
} from '@tablemax/web-host';

/** One authorized public cue per saved action or score beat. Muting during
 * a countdown cancels its pending claim, even if sound is turned back on. */
export function useRaPlayback(
  media: RefObject<HTMLAudioElement | null>,
  key: string,
  source: string | undefined,
  enabled: boolean,
  delay: number,
  gain: number,
) {
  const consumed = useRef('');
  useEffect(() => {
    const audio = media.current;
    if (!audio || !key || !source || consumed.current === key) return;
    if (!enabled || document.hidden) {
      consumed.current = key;
      return;
    }
    let stopped = false;
    const release = trackPlaybackVolume(audio);
    setPlaybackVolume(audio, gain);
    const timer = window.setTimeout(() => {
      consumed.current = key;
      if (stopped || document.hidden) return;
      void Promise.resolve(claimAudioEvent(key))
        .then((granted) => {
          if (stopped || document.hidden || !granted) return;
          audio.src = source;
          void audio.play().catch(() => {});
        })
        .catch(() => {});
    }, delay);
    const stop = () => {
      stopped = true;
      window.clearTimeout(timer);
      audio.pause();
    };
    const hide = () => {
      if (document.hidden) {
        consumed.current = key;
        stop();
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', hide);
      release();
    };
  }, [media, key, source, enabled, delay, gain]);
}
