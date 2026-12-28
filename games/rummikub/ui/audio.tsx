import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import { useEffect, useRef, useState } from 'react';
import { SoundIcon } from '@tablemax/web-host';
import {
  claimAudioEvent,
  subscribeSoundPreference,
  useSoundPreference,
  useSoundActivation,
  useTurnPromptOutput,
  type GameHost,
} from '@tablemax/web-host';
import type { RummikubView } from '../types';
import rack from '../../../assets/games/rummikub/audio/rack.flac';
import place from '../../../assets/games/rummikub/audio/place-v1.flac';
import draw from '../../../assets/games/rummikub/audio/draw-v1.flac';
import win from '../../../assets/games/rummikub/audio/win-v1.flac';
import opening from '../../../assets/games/rummikub/audio/opening.flac';
import regroup from '../../../assets/games/rummikub/audio/regroup.flac';
import pass from '../../../assets/games/rummikub/audio/pass.flac';
import blockedSound from '../../../assets/games/rummikub/audio/blocked.flac';
import { savedTileSound } from './saved-audio';

const sources = {
  rack,
  place,
  draw,
  win,
  opening,
  regroup,
  pass,
  blocked: blockedSound,
};

type RoomFeedback = NonNullable<GameHost['feedback']>;
const keyFor = (feedback: RoomFeedback | null) =>
  feedback
    ? `rummikub:${feedback.instanceId}:${feedback.branch}:${feedback.revision}`
    : '';

export function RummikubSoundControl({
  feedback,
  game,
  disabled,
  canPlay,
  player = false,
}: {
  feedback: RoomFeedback | null;
  game: RummikubView | null;
  disabled: boolean;
  canPlay: boolean;
  player?: boolean;
}) {
  const [enabled, setEnabled] = useSoundPreference();
  const [blocked, setBlocked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const seen = useRef(new Set([keyFor(feedback)]));
  const history = useRef<{
    current: RummikubView | null;
    prior: RummikubView | null;
  }>({ current: game, prior: null });
  const generation = useRef(0);
  useEffect(() => {
    const media = new Audio();
    const untrackVolume = trackPlaybackVolume(media);
    media.preload = 'none';
    audio.current = media;
    const unsubscribeSound = subscribeSoundPreference((audible) => {
      if (!audible) {
        generation.current++;
        media.pause();
      }
    });
    return () => {
      untrackVolume();
      // Invalidate native claims and browser playback promises on unmount.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      generation.current++;
      unsubscribeSound();
      media.pause();
      media.removeAttribute('src');
      media.load();
      audio.current = null;
    };
  }, []);
  useEffect(() => {
    if (disabled || !canPlay || !enabled) {
      generation.current++;
      audio.current?.pause();
    }
  }, [disabled, canPlay, enabled]);
  useEffect(() => {
    const key = keyFor(feedback);
    const snapshots = history.current;
    if (snapshots.current?.latest?.serial !== game?.latest?.serial) {
      snapshots.prior = snapshots.current;
    }
    snapshots.current = game;
    if (!key || seen.current.has(key)) return;
    seen.current.add(key);
    if (seen.current.size > 32)
      seen.current.delete(seen.current.values().next().value!);
    if (
      !feedback ||
      !game?.latest ||
      disabled ||
      !canPlay ||
      !enabled ||
      document.hidden ||
      (player && (!unlocked || game.latest.actor !== game.self?.seatId))
    )
      return;
    const cue = savedTileSound(game, snapshots.prior);
    if (!cue) return;
    const source = sources[cue];
    const permit = ++generation.current;
    void Promise.resolve(player ? true : claimAudioEvent(key))
      .then((accepted) => {
        const media = audio.current;
        if (!accepted || permit !== generation.current || !media) return;
        media.pause();
        media.src = source;
        // Rack sorting is silent. Only play the saved action, with a softer
        // single draw than the landing of a complete group.
        setPlaybackVolume(
          media,
          source === draw ? 0.32 : source === win ? 0.5 : 0.44,
        );
        media.muted = false;
        void media.play().then(
          () => {
            if (permit === generation.current) setBlocked(false);
          },
          () => {
            if (permit === generation.current) setBlocked(true);
          },
        );
      })
      .catch(() => undefined);
  }, [feedback, game, disabled, canPlay, enabled, player, unlocked]);
  const unlock = () => {
    const media = audio.current;
    if (!media) return;
    const permit = ++generation.current;
    media.pause();
    media.src = place;
    media.muted = true;
    void media.play().then(
      () => {
        if (generation.current !== permit || audio.current !== media) return;
        media.pause();
        media.currentTime = 0;
        media.muted = false;
        setBlocked(false);
        setUnlocked(true);
      },
      () => {
        if (generation.current === permit) {
          media.muted = false;
          setBlocked(true);
        }
      },
    );
  };
  useTurnPromptOutput(
    player && unlocked && enabled && !disabled && !blocked && canPlay,
    () => audio.current,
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
      className="rk-icon-button rk-sound-control"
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
