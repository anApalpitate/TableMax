import { useEffect, useRef } from 'react';
import type { RoomView } from '@tablemax/protocol';
import {
  setPlaybackVolume,
  subscribeSoundPreference,
  trackPlaybackVolume,
  useSoundPreference,
  canPlayTurnPrompt,
} from '@tablemax/web-host';
import { getGameClient } from '../game-clients/registry';
import { roomPrompt } from './room-prompt';
import ready from '../../../../assets/platform/prompts/ready.flac';
import started from '../../../../assets/platform/prompts/started.flac';
import turn from '../../../../assets/platform/prompts/turn.flac';

const sources = { ready, started, turn };
type Receiver = (
  before: RoomView | null,
  view: RoomView,
  live: boolean,
) => void;

/** Lives above screen navigation. No credentials or game audio bridge in the lobby. */
export function useRoomPrompts(connected: boolean) {
  const [enabled] = useSoundPreference();
  const receiver = useRef<Receiver | null>(null);
  useEffect(() => {
    if (!connected || !enabled) return;
    const audio = new Audio();
    const untrack = trackPlaybackVolume(audio);
    let timer: number | undefined;
    const seen = new Set<string>();
    let token = 0;
    function stop() {
      ++token;
      window.clearTimeout(timer);
      audio.pause();
    }
    const unsubscribe = subscribeSoundPreference((on) => {
      if (!on) stop();
    });
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hide);
    receiver.current = (before, next, live) => {
      if (
        !live ||
        next.paused ||
        document.hidden ||
        before?.instanceId !== next.instanceId ||
        before.branch !== next.branch ||
        next.playMode !== 'play'
      ) {
        stop();
        return;
      }
      if (before.revision === next.revision) return;
      stop();
      const game = next.game;
      if (!game) return;
      const client =
        next.self.role === 'player'
          ? getGameClient(game.id, game.variantId, game.releaseRef)
          : null;
      const cue = roomPrompt(before, next, client?.turnPrompt);
      if (!cue) return;
      const id = [
        next.instanceId,
        next.branch,
        cue,
        next.self.seatId,
        cue === 'turn' ? next.decisionId : next.revision,
      ].join(':');
      if (seen.has(id)) return;
      seen.add(id);
      if (seen.size > 64) seen.delete(seen.values().next().value!);
      if (cue === 'turn' && !canPlayTurnPrompt()) return;
      const current = token;
      const play = async () => {
        if (
          current !== token ||
          document.hidden ||
          (cue === 'turn' && !canPlayTurnPrompt())
        )
          return;
        audio.src = sources[cue];
        setPlaybackVolume(audio, cue === 'turn' ? 0.29 : 0.41);
        await audio.play();
        // Hold the origin-wide lease through the cue even on short clips.
        await new Promise((resolve) => window.setTimeout(resolve, 950));
      };
      const trigger = () => {
        if (navigator.locks) {
          void navigator.locks
            .request('tm-prompt:' + id, { ifAvailable: true }, (lock) =>
              lock ? play() : undefined,
            )
            .catch(() => {});
        } else void play().catch(() => {});
      };
      if (cue === 'turn') timer = window.setTimeout(trigger, 520);
      else trigger();
    };
    return () => {
      receiver.current = null;
      stop();
      untrack();
      unsubscribe();
      audio.removeAttribute('src');
      document.removeEventListener('visibilitychange', hide);
    };
  }, [connected, enabled]);
  return receiver;
}
