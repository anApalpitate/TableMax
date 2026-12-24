import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SoundIcon } from '@tablemax/web-host';
import {
  claimAudioEvent,
  subscribeSoundPreference,
  useSoundPreference,
  useSoundActivation,
  useTurnPromptOutput,
} from '@tablemax/web-host';
import type { AvalonView } from '../types';
import {
  AvalonSavedFeedback,
  councilAudioCue,
  avalonFeedbackKey,
  type AvalonCue,
  type Feedback,
} from './presentation';
import pledge from '../../../assets/games/avalon/audio/pledge-v1.flac';
import team from '../../../assets/games/avalon/audio/team-v1.flac';
import ballot from '../../../assets/games/avalon/audio/ballot-v1.flac';
import approved from '../../../assets/games/avalon/audio/approved-v1.flac';
import rejected from '../../../assets/games/avalon/audio/rejected-v1.flac';
import success from '../../../assets/games/avalon/audio/quest-success-v1.flac';
import fail from '../../../assets/games/avalon/audio/quest-fail-v1.flac';
import assassination from '../../../assets/games/avalon/audio/assassination-v1.flac';
import goodWin from '../../../assets/games/avalon/audio/good-win-v1.flac';
import evilWin from '../../../assets/games/avalon/audio/evil-win-v1.flac';
import assassinationGood from '../../../assets/games/avalon/audio/assassination-good-v1.flac';
import assassinationEvil from '../../../assets/games/avalon/audio/assassination-evil-v1.flac';

import voteOpen from '../../../assets/games/avalon/audio/vote-open.flac';
import rejection from '../../../assets/games/avalon/audio/last-rejection.flac';
import finale from '../../../assets/games/avalon/audio/finale.flac';

const sources: Record<
  AvalonCue | NonNullable<ReturnType<typeof councilAudioCue>>,
  string
> = {
  'vote-open': voteOpen,
  'last-rejection': rejection,
  finale,
  pledge,
  team,
  ballot,
  approved,
  rejected,
  'quest-success': success,
  'quest-fail': fail,
  assassination,
  'good-win': goodWin,
  'evil-win': evilWin,
};

export function AvalonSoundControl({
  feedback,
  game,
  disabled,
  canPlay,
  player,
}: {
  feedback: Feedback | null;
  game: AvalonView | null;
  disabled: boolean;
  canPlay: boolean;
  player: boolean;
}) {
  const [enabled, setEnabled] = useSoundPreference();
  const [blocked, setBlocked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const media = useRef<HTMLAudioElement | null>(null);
  const seen = useRef(new AvalonSavedFeedback(feedback));
  const generation = useRef(0);
  const eventKey = avalonFeedbackKey(feedback);
  const currentKey = useRef(eventKey);
  const sealTimer = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    currentKey.current = eventKey;
    return () => {
      currentKey.current = '';
      window.clearTimeout(sealTimer.current);
    };
  }, [eventKey]);
  useEffect(() => {
    const audio = new Audio();
    const untrackVolume = trackPlaybackVolume(audio);
    audio.preload = 'none';
    media.current = audio;
    const unsubscribeSound = subscribeSoundPreference((audible) => {
      if (!audible) {
        generation.current++;
        audio.pause();
      }
    });
    const hide = () => {
      if (document.hidden) {
        generation.current++;
        audio.pause();
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      untrackVolume();
      // eslint-disable-next-line react-hooks/exhaustive-deps
      generation.current++;
      unsubscribeSound();
      document.removeEventListener('visibilitychange', hide);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      media.current = null;
    };
  }, []);
  useEffect(() => {
    generation.current++;
    media.current?.pause();
  }, [feedback?.instanceId, feedback?.branch, disabled, canPlay]);
  useEffect(() => {
    if (!seen.current.accept(feedback)) return;
    if (
      !feedback ||
      !game ||
      disabled ||
      !enabled ||
      !canPlay ||
      document.hidden ||
      (player && !unlocked)
    )
      return;
    const cue = councilAudioCue(feedback, game);
    if (
      !cue ||
      (player &&
        (cue === 'ballot' || cue === 'pledge') &&
        game.latest?.actor !== game.self?.seatId)
    )
      return;
    const source =
      cue === 'assassination'
        ? game.winner === 'good'
          ? assassinationGood
          : assassinationEvil
        : sources[cue];
    const permit = ++generation.current;
    const seal = cue === 'ballot' || cue === 'pledge';
    const play = () => {
      if (
        permit !== generation.current ||
        currentKey.current !== eventKey ||
        document.hidden
      )
        return;
      void Promise.resolve(player ? true : claimAudioEvent(eventKey))
        .then((accepted) => {
          const audio = media.current;
          if (
            !accepted ||
            currentKey.current !== eventKey ||
            permit !== generation.current ||
            !audio ||
            document.hidden
          )
            return;
          audio.pause();
          audio.src = source;
          // Reduced motion reveals the winning faction immediately. Skip the
          // common sword movement for both outcomes.
          if (
            cue === 'assassination' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
          ) {
            audio.currentTime = 1.1;
          }
          // A single neutral seal for both choices, below the reveal level.
          setPlaybackVolume(audio, seal ? 0.34 : 0.56);
          audio.muted = false;
          void audio.play().then(
            () => {
              if (permit === generation.current) setBlocked(false);
            },
            () => {
              if (permit === generation.current) setBlocked(true);
            },
          );
        })
        .catch(() => undefined);
    };
    // One short seal for a burst of simultaneous submissions. A public
    // verdict preempts any waiting seal and never waits for the timer.
    if (seal && !player) sealTimer.current = window.setTimeout(play, 90);
    else play();
  }, [eventKey, feedback, game, disabled, enabled, canPlay, player, unlocked]);
  const unlock = () => {
    const audio = media.current;
    if (!audio) return;
    const permit = ++generation.current;
    audio.pause();
    audio.src = pledge;
    audio.muted = true;
    void audio.play().then(
      () => {
        if (generation.current !== permit || media.current !== audio) return;
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
        setBlocked(false);
        setUnlocked(true);
      },
      () => {
        if (generation.current === permit) {
          audio.muted = false;
          setBlocked(true);
        }
      },
    );
  };
  useTurnPromptOutput(
    player && unlocked && enabled && !disabled && !blocked && canPlay,
    () => media.current,
  );
  useSoundActivation(() => {
    if (!disabled && canPlay) unlock();
  });
  const audible = enabled && !disabled && !blocked && (!player || unlocked);
  const label = disabled
    ? '测试或暂停中，提示音关闭'
    : blocked || (player && enabled && !unlocked)
      ? '点击启用提示音'
      : enabled
        ? '提示音已开启，点击静音'
        : '提示音已静音，点击开启';
  return (
    <button
      type="button"
      className="av-sound-control"
      data-avalon-sound
      aria-label={label}
      title={label}
      aria-pressed={audible}
      disabled={disabled}
      onClick={() => {
        if (enabled && (blocked || (player && !unlocked))) {
          unlock();
          return;
        }
        const next = !enabled;
        setEnabled(next);
      }}
    >
      <SoundIcon enabled={audible} />
    </button>
  );
}
