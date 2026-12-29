import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { TableProps } from '@tablemax/web-host';
import { identity, type Entry, type Field } from './field';
import { SOUND_PLAYBACK_VOLUME } from '../ui/sound-timing';
import { abilityEntrances } from '../variants/original-presentation';
import { creatureCries, creatureThemes } from '../shared/presentation';

const effects = import.meta.glob<string>(
  [
    '../../../assets/games/pokemon-encounters/audio/*.flac',
    '!../../../assets/games/pokemon-encounters/audio/team-rocket-entrance-user-v2.flac',
  ],
  { eager: true, query: '?url', import: 'default' },
);
function sfx(t: Field, e: Entry) {
  const { game } = t,
    a = e.action;
  if (t.result)
    return t.phase === 'match-result' ? 'match-result-v1' : 'round-result-v1';
  if (a?.verb === 'initial-flip') return 'flip';
  if (a?.verb === 'deal') return 'deal';
  if (a?.verb === 'discard') return 'discard';
  if (a?.verb === 'draw') {
    const id = a.cardCategory ?? '';
    const theme = creatureThemes[id];
    if (theme === 'rocket')
      return game.coin === 'meowth' ? 'meowth-coin-user-v2' : 'pikachu-user-v2';
    if (theme) return theme + '-v1';
    const cry = creatureCries[id];
    return cry ? cry + '-user-v2' : 'draw-v1';
  }
  if (a?.ability === 'special-team-rocket') return 'rocket-return-v1';
  if (a?.verb === 'swap') return 'snorlax-v1';
  if (a?.verb === 'peek') return 'charizard-v1';
  if (a?.verb === 'decline') return 'decline';
  if (a?.verb === 'close-peek') return 'effect-complete-v1';
  // Mew has already sounded on draw. Both placements move a card.
  if (a?.verb === 'zapdos-pass') return 'zapdos-v1';
  return 'replace-v1';
}
export function entrance(entry: Entry) {
  const action = entry.action;
  if (action?.verb !== 'draw' || !action.cardCategory) return;
  const theme = creatureThemes[action.cardCategory];
  return theme === 'mew' || theme === 'zapdos' || theme === 'rocket'
    ? abilityEntrances[theme]
    : undefined;
}
type Moment = { id: string; entry: Entry; sound: string; animate: boolean };
export function useReceipt(
  t: Field,
  props: TableProps,
  reading: boolean,
  layout: object,
) {
  const { view, resync, muted, reducedMotion } = props;
  const [moment, set] = useState<Moment>();
  const stream = [identity(view), resync].join('/');
  const revision = view.revision,
    entry = t.game.events.at(-1);
  const id = stream + '/' + revision;
  // Keep no projection or peek between decisions. Only the public event id is compared.
  const last = useRef({ stream, revision, event: entry?.id });
  useLayoutEffect(() => {
    const old = last.current;
    last.current = { stream, revision, event: entry?.id };
    if (
      old.stream !== stream ||
      old.revision + 1 !== revision ||
      !entry ||
      entry.id !== (old.event ?? 0) + 1 ||
      document.hidden ||
      view.paused
    )
      return;
    set({
      id,
      entry,
      sound: sfx(t, entry),
      animate: !reducedMotion && !reading,
    });
  }, [t, revision, stream, entry, id, view.paused, reducedMotion, reading]);
  // Closing a reader or cancelling a draft must not replay a previous intro.
  useLayoutEffect(() => {
    if (reading || reducedMotion)
      set((old) => (old?.animate ? { ...old, animate: false } : old));
  }, [reading, reducedMotion]);
  // A resized board or a reader must not replay the previous trajectory.
  const size = useRef(layout);
  useLayoutEffect(() => {
    if (size.current !== layout) {
      size.current = layout;
      set((old) => (old?.animate ? { ...old, animate: false } : old));
    }
  }, [layout]);
  const sounded = useRef('');
  useEffect(() => {
    if (moment?.id !== id || sounded.current === id) return;
    sounded.current = id;
    if (muted || document.hidden) return;
    const file =
      effects[
        '../../../assets/games/pokemon-encounters/audio/' +
          moment.sound +
          '.flac'
      ];
    if (!file) return;
    const voice = new Audio(file);
    // Keep routine card movements below character and result cues.
    const mechanical = [
      'deal',
      'flip',
      'decline',
      'discard',
      'draw-v1',
      'replace-v1',
    ].includes(moment.sound);
    setPlaybackVolume(voice, mechanical ? 0.32 : SOUND_PLAYBACK_VOLUME);
    const untrack = trackPlaybackVolume(voice);
    void voice.play().catch(() => {});
    const stop = () => voice.pause();
    document.addEventListener('visibilitychange', stop);
    return () => {
      stop();
      untrack();
      document.removeEventListener('visibilitychange', stop);
    };
  }, [moment, id, muted]);
  useEffect(() => {
    if (!moment) return;
    const clear = () => set(undefined);
    const timer = window.setTimeout(
      clear,
      entrance(moment.entry)?.duration ?? 1350,
    );
    document.addEventListener('visibilitychange', clear);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', clear);
    };
  }, [moment]);
  return !reading && !reducedMotion && moment?.id === id && moment.animate
    ? moment.entry
    : undefined;
}
