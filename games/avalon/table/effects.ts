import { useLayoutEffect, useRef, useState } from 'react';
import {
  setPlaybackVolume,
  trackPlaybackVolume,
  type TableProps,
} from '@tablemax/web-host';
import {
  eventSounds,
  missionResult,
  savedCue,
  type Council,
  type Stamp,
} from './council';
import type { Cue } from './stage';
import pledge from '../../../assets/games/avalon/audio/pledge-v1.flac?url';
import team from '../../../assets/games/avalon/audio/nominate-v2.flac?url';
import ballot from '../../../assets/games/avalon/audio/ballot-v1.flac?url';
import approved from '../../../assets/games/avalon/audio/depart-v2.flac?url';
import rejected from '../../../assets/games/avalon/audio/rejected-v1.flac?url';
import success from '../../../assets/games/avalon/audio/quest-triumph-v2.flac?url';
import fail from '../../../assets/games/avalon/audio/quest-setback-v2.flac?url';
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
function silence(voice: HTMLAudioElement) {
  voice.onended = null;
  voice.pause();
}
export function useSaved(
  t: Council,
  { resync = 0, muted, reducedMotion, view }: TableProps,
  occupied: boolean,
) {
  const { instance, g } = t;
  const mark: Stamp = { instance, resync, serial: g.latest?.serial ?? 0 };
  const prev = useRef({ mark, leader: g.leader, revision: view.revision });
  const [event, change] = useState<(Cue & { mark: Stamp }) | null>(null);
  const media = useRef<{
    event: HTMLAudioElement;
    action: HTMLAudioElement;
  } | null>(null);
  useLayoutEffect(() => {
    // A player's next ballot must not cancel departure or the quest result.
    const channels = { action: new Audio(), event: new Audio() };
    const playback = Object.values(channels);
    const listeners = playback.map((voice) => trackPlaybackVolume(voice));
    for (const voice of playback) voice.preload = 'none';
    media.current = channels;
    function stop() {
      silence(channels.event);
      silence(channels.action);
      change(null);
    }
    document.addEventListener('visibilitychange', stop);
    window.addEventListener('pagehide', stop);
    return () => {
      document.removeEventListener('visibilitychange', stop);
      window.removeEventListener('pagehide', stop);
      for (const voice of playback) silence(voice);
      listeners.forEach((remove) => remove());
      media.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    const previous = prev.current;
    const cue =
      previous.revision + 1 === view.revision
        ? savedCue(previous.mark, mark, g)
        : undefined;
    prev.current = { mark, leader: g.leader, revision: view.revision };
    if (reducedMotion || occupied || view.paused) change(null);
    const channels = media.current;
    if (
      channels &&
      (muted ||
        view.paused ||
        instance !== previous.mark.instance ||
        resync !== previous.mark.resync ||
        mark.serial < previous.mark.serial)
    ) {
      silence(channels.event);
      silence(channels.action);
    }
    if (!cue || document.hidden || view.paused) return;
    const mission = missionResult(g);
    if (!reducedMotion && !occupied)
      change({
        mark,
        kind: cue,
        at: performance.now(),
        actor:
          mission ||
          cue === 'approved' ||
          cue === 'rejected' ||
          cue === 'warning' ||
          cue === 'evil'
            ? null
            : (g.latest?.actor ?? null),
        mission,
        previous: previous.leader,
      });
    if (channels && !muted) {
      const small = cue === 'ballot' || cue === 'pledge';
      const sound = small ? channels.action : channels.event;
      silence(sound);
      if (!small) silence(channels.action);
      const [first, tail] = eventSounds(cue, g);
      const start = (clip: keyof typeof sounds) => {
        if (document.hidden || media.current !== channels) return;
        sound.src = sounds[clip];
        setPlaybackVolume(
          sound,
          small ? 0.34 : clip === 'quest-fail' ? 0.43 : 0.55,
        );
        if (reducedMotion && (clip === 'survived' || clip === 'slain'))
          sound.currentTime = 1.1;
        void sound.play().catch(() => undefined);
      };
      if (tail)
        sound.onended = () => {
          sound.onended = null;
          start(tail);
        };
      start(first);
    }
  });
  useLayoutEffect(() => {
    if (!event) return;
    const timer = window.setTimeout(() => change(null), 1510);
    return () => window.clearTimeout(timer);
  }, [event]);
  return event &&
    !occupied &&
    !view.paused &&
    !reducedMotion &&
    event.mark.instance === instance &&
    event.mark.serial === mark.serial &&
    event.mark.resync === resync
    ? event
    : null;
}
