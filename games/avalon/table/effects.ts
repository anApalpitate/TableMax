import { useLayoutEffect, useRef, useState } from 'react';
import {
  setPlaybackVolume,
  trackPlaybackVolume,
  type TableProps,
} from '@tablemax/web-host';
import { savedCue, type Council, type Stamp } from './council';
import type { Cue } from './stage';
import pledge from '../../../assets/games/avalon/audio/pledge-v1.flac?url';
import team from '../../../assets/games/avalon/audio/team-v1.flac?url';
import ballot from '../../../assets/games/avalon/audio/ballot-v1.flac?url';
import approved from '../../../assets/games/avalon/audio/approved-v1.flac?url';
import rejected from '../../../assets/games/avalon/audio/rejected-v1.flac?url';
import success from '../../../assets/games/avalon/audio/quest-success-v1.flac?url';
import fail from '../../../assets/games/avalon/audio/quest-fail-v1.flac?url';
import evil from '../../../assets/games/avalon/audio/evil-win-v1.flac?url';
import survived from '../../../assets/games/avalon/audio/assassination-good-v1.flac?url';
import slain from '../../../assets/games/avalon/audio/assassination-evil-v1.flac?url';
import vote from '../../../assets/games/avalon/audio/vote-open.flac?url';
import warning from '../../../assets/games/avalon/audio/last-rejection.flac?url';
import finale from '../../../assets/games/avalon/audio/finale.flac?url';

const sounds = {
  pledge,
  team,
  ballot,
  approved,
  rejected,
  'quest-success': success,
  'quest-fail': fail,
  evil,
  survived,
  slain,
  vote,
  warning,
  finale,
};
export function useSaved(
  t: Council,
  { resync = 0, muted, reducedMotion }: TableProps,
) {
  const { instance, g } = t;
  const mark: Stamp = { instance, resync, serial: g.latest?.serial ?? 0 };
  const prev = useRef({ mark, leader: g.leader });
  const [event, change] = useState<(Cue & { mark: Stamp }) | null>(null);
  const media = useRef<HTMLAudioElement | null>(null);
  useLayoutEffect(() => {
    const audio = new Audio();
    const untrack = trackPlaybackVolume(audio);
    audio.preload = 'none';
    media.current = audio;
    function stop() {
      audio.pause();
      change(null);
    }
    document.addEventListener('visibilitychange', stop);
    window.addEventListener('pagehide', stop);
    return () => {
      document.removeEventListener('visibilitychange', stop);
      window.removeEventListener('pagehide', stop);
      audio.pause();
      untrack();
      media.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    const previous = prev.current;
    const cue = savedCue(previous.mark, mark, g);
    prev.current = { mark, leader: g.leader };
    const sound = media.current;
    if (
      muted ||
      instance !== previous.mark.instance ||
      resync !== previous.mark.resync ||
      mark.serial < previous.mark.serial
    )
      sound?.pause();
    if (!cue || document.hidden) return;
    if (!reducedMotion)
      change({
        mark,
        kind: cue,
        at: performance.now(),
        actor: g.latest?.actor ?? null,
        previous: previous.leader,
      });
    if (sound && !muted) {
      sound.pause();
      sound.src = sounds[cue];
      setPlaybackVolume(
        sound,
        cue === 'ballot' || cue === 'pledge' ? 0.34 : 0.56,
      );
      if (reducedMotion && (cue === 'survived' || cue === 'slain'))
        sound.currentTime = 1.1;
      void sound.play().catch(() => undefined);
    }
  });
  return event &&
    !reducedMotion &&
    event.mark.instance === instance &&
    event.mark.serial === mark.serial &&
    event.mark.resync === resync
    ? event
    : null;
}
