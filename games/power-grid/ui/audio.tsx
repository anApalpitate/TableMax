import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import { SoundIcon } from '@tablemax/web-host';
import {
  claimAudioEvent,
  subscribeSoundPreference,
  useSoundPreference,
  useSoundActivation,
} from '@tablemax/web-host';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RoomFeedback } from '@tablemax/web-host';
import type { PowerGridView } from '../types';
import bid from '../../../assets/games/power-grid/audio/bid-v2.flac';
import offer from '../../../assets/games/power-grid/audio/offer.flac';
import step from '../../../assets/games/power-grid/audio/step.flac';
import retire from '../../../assets/games/power-grid/audio/retire.flac';
import fuel from '../../../assets/games/power-grid/audio/fuel-v2.flac';
import build from '../../../assets/games/power-grid/audio/build-v2.flac';
import plant from '../../../assets/games/power-grid/audio/plant-v2.flac';
import run from '../../../assets/games/power-grid/audio/run-v2.flac';
import supply from '../../../assets/games/power-grid/audio/supply-v3.flac';
import end from '../../../assets/games/power-grid/audio/end-v2.flac';
import './audio-effects.css';
import {
  classifySaved,
  soundAllowed,
  type SavedPresentation,
} from './saved-presentation';

const sources = {
  bid,
  fuel,
  build,
  plant,
  run,
  supply,
  end,
  offer,
  step,
  retire,
};
type Cue = keyof typeof sources;
function feedbackKey(feedback: RoomFeedback | null) {
  return feedback
    ? `power-grid:${feedback.instanceId}:${feedback.branch}:${feedback.revision}`
    : '';
}
function accept(seen: Set<string>, feedback: RoomFeedback | null) {
  const key = feedbackKey(feedback);
  if (!key || seen.has(key)) return '';
  seen.add(key);
  if (seen.size > 24) seen.delete(seen.values().next().value!);
  return key;
}
export function PowerGridSoundControl({
  feedback,
  game,
  disabled,
  canPlay,
}: {
  feedback: RoomFeedback | null;
  game: PowerGridView | null;
  disabled: boolean;
  canPlay: boolean;
}) {
  const [enabled, setEnabled] = useSoundPreference();
  const [blocked, setBlocked] = useState(false);
  const seen = useRef(new Set([feedbackKey(feedback)]));
  const previousView = useRef(game);
  const lastSound = useRef<{
    time: number;
    until: number;
    priority: number;
  } | null>(null);
  const playback = useRef<HTMLAudioElement | null>(null);
  const generation = useRef(0);
  const claimSequence = useRef(0);
  const unlocking = useRef(false);
  const queued = useRef<{ cue: Cue; level: number } | null>(null);
  useEffect(() => {
    const audio = new Audio();
    const untrackVolume = trackPlaybackVolume(audio);
    audio.preload = 'none';
    playback.current = audio;
    const unsubscribeSound = subscribeSoundPreference((audible) => {
      if (!audible) {
        generation.current++;
        claimSequence.current++;
        unlocking.current = false;
        queued.current = null;
        audio.pause();
      }
    });
    return () => {
      untrackVolume();
      // These counters invalidate pending native claims and media promises.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      generation.current++;
      // eslint-disable-next-line react-hooks/exhaustive-deps
      claimSequence.current++;
      unsubscribeSound();
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      playback.current = null;
    };
  }, []);
  useEffect(() => {
    if (disabled || !enabled || !canPlay || !feedback) {
      generation.current++;
      claimSequence.current++;
      unlocking.current = false;
      queued.current = null;
      playback.current?.pause();
      if (!feedback || disabled) {
        previousView.current = game ?? null;
        lastSound.current = null;
      }
    }
  }, [disabled, enabled, canPlay, feedback, game]);
  useEffect(() => {
    const key = accept(seen.current, feedback);
    if (!key || !feedback || !game) return;
    const item = classifySaved(feedback, game, previousView.current);
    previousView.current = game;
    if (disabled || !enabled || !canPlay || document.hidden) return;
    const now = performance.now();
    if (!item || !soundAllowed(lastSound.current, item, now) || !item.cue)
      return;
    const cue = item.cue;
    const level = item.major ? 0.42 : 0.26;
    lastSound.current = {
      time: now,
      until: now + (item.major ? 900 : 350),
      priority: item.priority,
    };
    const sequence = ++claimSequence.current;
    if (!unlocking.current) {
      generation.current++;
      playback.current?.pause();
    }
    const current = generation.current,
      audio = playback.current;
    void Promise.resolve(claimAudioEvent(key) ?? true)
      .then((accepted) => {
        if (
          !accepted ||
          document.hidden ||
          current !== generation.current ||
          sequence !== claimSequence.current ||
          audio !== playback.current ||
          !audio
        )
          return;
        if (unlocking.current) {
          queued.current = { cue, level };
          return;
        }
        audio.pause();
        audio.src = sources[cue];
        audio.currentTime = 0;
        setPlaybackVolume(audio, level);
        void audio.play().then(
          () => {
            if (current === generation.current) setBlocked(false);
          },
          () => {
            if (current === generation.current) setBlocked(true);
          },
        );
      })
      .catch(() => undefined);
  }, [feedback, game, disabled, enabled, canPlay]);
  const unlock = () => {
    const audio = playback.current;
    if (!audio || disabled || !canPlay) return;
    const current = ++generation.current;
    claimSequence.current++;
    unlocking.current = true;
    queued.current = null;
    audio.pause();
    audio.src = bid;
    audio.currentTime = 0;
    setPlaybackVolume(audio, 0);
    void audio.play().then(
      () => {
        if (current !== generation.current || audio !== playback.current)
          return;
        audio.pause();
        audio.currentTime = 0;
        unlocking.current = false;
        const cue = queued.current;
        queued.current = null;
        if (cue && !document.hidden) {
          audio.src = sources[cue.cue];
          setPlaybackVolume(audio, cue.level);
          void audio.play().then(
            () => {
              if (current === generation.current) setBlocked(false);
            },
            () => {
              if (current === generation.current) setBlocked(true);
            },
          );
        }
      },
      () => {
        if (current === generation.current) {
          unlocking.current = false;
          queued.current = null;
          setBlocked(true);
        }
      },
    );
  };
  useSoundActivation(unlock);
  return (
    <button
      type="button"
      data-power-grid-sound="true"
      className="pg-sound-entry"
      data-tooltip={
        disabled
          ? '当前已关闭声音'
          : blocked
            ? '点击启用声音'
            : enabled
              ? '关闭声音'
              : '开启声音'
      }
      disabled={disabled}
      aria-pressed={enabled && !disabled}
      aria-label={
        disabled ? '当前已关闭声音' : enabled ? '声音已开启' : '声音已关闭'
      }
      title={
        disabled
          ? '当前已关闭声音'
          : blocked
            ? '点击启用声音；旧动作不会补播'
            : enabled
              ? '关闭声音'
              : '开启声音'
      }
      onClick={() => {
        setBlocked(false);
        if (blocked && enabled) {
          unlock();
          return;
        }
        setEnabled(!enabled);
      }}
    >
      <SoundIcon enabled={enabled && !disabled && !blocked} />
    </button>
  );
}

/** Decorative public feedback only; no command, hidden amount or modal layer. */
export function PowerGridSavedEffects({
  feedback,
  game,
  disabled,
}: {
  feedback: RoomFeedback | null;
  game: PowerGridView | null;
  disabled: boolean;
}) {
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [effect, setEffect] = useState<{
    key: string;
    cue: Cue;
    item: SavedPresentation;
  } | null>(null);
  const previousView = useRef(game);
  const seen = useRef(new Set([feedbackKey(feedback)]));
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const changed = () => setReduced(query.matches);
    query.addEventListener('change', changed);
    return () => query.removeEventListener('change', changed);
  }, []);
  const lifetime = useRef<{
    frame: number;
    expiry: ReturnType<typeof setTimeout> | undefined;
  }>({ frame: 0, expiry: undefined });
  useEffect(() => {
    const clock = lifetime.current;
    return () => {
      cancelAnimationFrame(clock.frame);
      clearTimeout(clock.expiry);
    };
  }, []);
  useEffect(() => {
    // A live preference change can arrive after the saved event was accepted.
    // Shorten the active lifetime once; duplicate feedback cannot extend it.
    if (reduced) {
      const clock = lifetime.current;
      clearTimeout(clock.expiry);
      clock.expiry = setTimeout(() => setEffect(null), 350);
    }
  }, [reduced]);
  useEffect(() => {
    const clock = lifetime.current;
    if (disabled || !feedback) {
      previousView.current = game;
      accept(seen.current, feedback);
      cancelAnimationFrame(clock.frame);
      clearTimeout(clock.expiry);
      clock.frame = requestAnimationFrame(() => setEffect(null));
      return;
    }
    const key = accept(seen.current, feedback);
    if (!key) return;
    if (!game) return;
    const item = classifySaved(feedback, game, previousView.current);
    previousView.current = game;
    if (!item) return;
    // Audio differentiates these cases without changing the visual themes.
    const cue =
      item.cue === 'step'
        ? 'run'
        : item.cue === 'offer' || item.cue === 'retire'
          ? 'bid'
          : (item.cue ?? 'bid');
    cancelAnimationFrame(clock.frame);
    clearTimeout(clock.expiry);
    clock.frame = requestAnimationFrame(() => {
      setEffect({ key, cue, item });
      clock.expiry = setTimeout(
        () => setEffect(null),
        reduced ? 350 : item.duration,
      );
    });
  }, [feedback, game, disabled, reduced]);
  if (!effect || disabled || !feedback) return null;
  const { item, cue } = effect;
  const animation = 'pg_saved_' + effect.key.replace(/[^a-zA-Z0-9_]/g, '_');
  const company = item.actor
    ? '[data-company-seat="' + CSS.escape(item.actor) + '"]'
    : null;
  const target =
    item.plantId != null
      ? '[data-plant-id="' + item.plantId + '"]'
      : item.cityId
        ? '[data-city="' + CSS.escape(item.cityId) + '"]'
        : company;
  const light =
    cue === 'build' ? '#ffe98b' : cue === 'run' ? '#94eaab' : '#ffcb6b';
  const selector =
    item.cityId && company
      ? target +
        ' .pg-map-house-marker[data-owner="' +
        CSS.escape(item.actor!) +
        '"]'
      : target;
  const focus = item.cityId ? ' .pg-piece' : '';
  const motion = item.cityId
    ? '0%{transform:translateY(-8px);opacity:.5}50%{transform:translateY(1px);filter:brightness(1.25)}75%{transform:translateY(-1px)}100%{transform:none;opacity:1}'
    : '0%,100%{filter:none}35%{filter:brightness(1.15) drop-shadow(0 0 6px ' +
      light +
      ')}';
  const local =
    !item.major || ['offer', 'supply', 'purchase-plant'].includes(item.theme);
  return (
    <div
      key={effect.key}
      aria-hidden="true"
      data-power-grid-effect={effect.cue}
      data-power-grid-theme={item.theme}
      data-effect-city={item.cityId ?? undefined}
      data-effect-plant={item.plantId ?? undefined}
      data-effect-company={item.actor ?? undefined}
      className={`pg-saved-fx pg-saved-fx--${effect.cue}${reduced ? ' pg-saved-fx--reduced' : ''}${local ? ' pg-saved-fx--local' : ''}`}
    >
      {selector && (
        <style>
          {reduced
            ? `.pg-screen ${selector}{filter:drop-shadow(0 0 4px ${light})}`
            : `@keyframes ${animation}{${motion}}.pg-screen ${selector}${focus}{animation:${animation} ${item.duration}ms ease-out}`}
        </style>
      )}
      <div className="pg-saved-fx__current" />
      <div className="pg-saved-fx__ring" />
      <div className="pg-saved-fx__marks">
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} style={{ '--pg-fx-index': i } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}
