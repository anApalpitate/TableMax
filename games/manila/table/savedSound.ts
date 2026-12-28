import { useEffect, useRef } from 'react';
import {
  claimAudioEvent,
  setPlaybackVolume,
  trackPlaybackVolume,
  useSoundActivation,
  type TableProps,
} from '@tablemax/web-host';
import auction from '../../../assets/games/manila/audio/auction.flac';
import setup from '../../../assets/games/manila/audio/setup.flac';
import wood from '../../../assets/games/manila/audio/wood-v1.flac';
import raise from '../../../assets/games/manila/audio/raise.flac';
import premium from '../../../assets/games/manila/audio/premium.flac';
import claim from '../../../assets/games/manila/audio/claim.flac';
import voyage from '../../../assets/games/manila/audio/voyage.flac';
import coin from '../../../assets/games/manila/audio/coin-v1.flac';
import dice from '../../../assets/games/manila/audio/dice-v1.flac';
import water from '../../../assets/games/manila/audio/water-v1.flac';
import bell from '../../../assets/games/manila/audio/bell-v1.flac';
import yardResult from '../../../assets/games/manila/audio/yard-result.flac';
import dock from '../../../assets/games/manila/audio/dock-v1.flac';
import boarding from '../../../assets/games/manila/audio/boarding-v1.flac';
import repair from '../../../assets/games/manila/audio/repair-v1.flac';
import pirate from '../../../assets/games/manila/audio/pirate-v1.flac';
import celebration from '../../../assets/games/manila/audio/celebration-v1.flac';
import { presentationChanges } from '../shared/presentation';
import { cueFor, landingAfterRoll, type ManilaCue } from '../ui/presentation';
import type { ManilaView } from '../rules/view';

const sources: Record<ManilaCue, string> = {
  auction,
  setup,
  wood,
  coin,
  raise,
  premium,
  claim,
  voyage,
  dice,
  water,
  bell,
  'yard-result': yardResult,
  dock,
  boarding,
  repair,
  pirate,
  celebration,
};

export function useSavedSound({ view, muted, resync }: TableProps) {
  const media = useRef<HTMLAudioElement | null>(null);
  const previous = useRef<{
    view: TableProps['view'];
    resync: typeof resync;
  } | null>(null);

  useEffect(() => {
    if (muted) return;
    const audio = new Audio();
    audio.preload = 'none';
    media.current = audio;
    const stopTracking = trackPlaybackVolume(audio);
    const hide = () => {
      if (document.hidden) audio.pause();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      media.current = null;
      stopTracking();
      document.removeEventListener('visibilitychange', hide);
      audio.onended = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, [muted]);

  useSoundActivation(() => {
    const audio = media.current;
    if (!audio || audio.src) return;
    audio.src = wood;
    audio.muted = true;
    void audio
      .play()
      .then(() => {
        if (audio.getAttribute('src') !== wood || !audio.muted) return;
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
      })
      .catch(() => {
        audio.muted = false;
      });
  });

  useEffect(() => {
    const last = previous.current;
    previous.current = { view, resync };
    const before = last?.view;
    const audio = media.current;
    if (!audio || !before || before === view) return;
    if (
      muted ||
      document.hidden ||
      last.resync !== resync ||
      before.instanceId !== view.instanceId ||
      before.branch !== view.branch ||
      before.self.role !== view.self.role ||
      before.self.seatId !== view.self.seatId ||
      before.revision + 1 !== view.revision ||
      before.restored !== view.restored ||
      before.paused ||
      view.paused
    ) {
      audio.pause();
      return;
    }

    const motion = presentationChanges(
      before.gameView as ManilaView,
      view.gameView as ManilaView,
    );
    const cue = cueFor(motion);
    if (!cue) return;
    const landing = landingAfterRoll(motion);
    let current = true;
    const present = () =>
      current && media.current === audio && !document.hidden;
    const play = (track: ManilaCue, level: number) => {
      if (!present()) return;
      audio.pause();
      audio.src = sources[track];
      audio.muted = false;
      setPlaybackVolume(audio, level);
      void audio.play().catch(() => undefined);
    };
    const key = `manila:${view.instanceId}:${view.branch}:${view.revision}`;
    const permit = view.self.role === 'player' || claimAudioEvent(key);
    void Promise.resolve(permit)
      .then((accepted) => {
        if (!accepted || !present()) return;
        audio.onended =
          landing === 'repair'
            ? () => {
                audio.onended = null;
                play('repair', 0.36);
              }
            : null;
        const level =
          cue === 'wood' ? 0.3 : cue === 'celebration' ? 0.55 : 0.44;
        play(landing === 'dock' ? 'dock' : cue, level);
      })
      .catch(() => undefined);
    return () => {
      current = false;
      audio.onended = null;
    };
  }, [view, muted, resync]);
}
