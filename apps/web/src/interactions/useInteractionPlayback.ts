import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import type { RoomSession } from '../session/useRoomSession';
import {
  InteractionPlaybackController,
  type InteractionPlaybackAudio,
  type LiveInteractionShot,
} from './playback-controller';

type InteractionFeed = Pick<
  RoomSession,
  'subscribeInteractions' | 'subscribeInteractionResets'
>;
/** The session synchronously retires playback before it delivers events from a new context. */
export function useInteractionPlayback(
  session: InteractionFeed,
  blocked: boolean,
  audio: InteractionPlaybackAudio,
) {
  const { subscribeInteractions, subscribeInteractionResets } = session;
  const [shots, setShots] = useState<LiveInteractionShot[]>([]);
  const [controller] = useState(
    () =>
      new InteractionPlaybackController({
        audio,
        now: () => performance.now(),
        visible: () => document.visibilityState !== 'hidden',
        publish: setShots,
      }),
  );
  const clear = useCallback(() => controller.clear(), [controller]);
  useLayoutEffect(() => {
    // Stop immediately on the blocking preference commit; defer only painting.
    controller.setBlocked(blocked, false);
    let mounted = true;
    queueMicrotask(() => {
      if (mounted) controller.publish();
    });
    return () => {
      mounted = false;
    };
  }, [controller, blocked]);
  useEffect(
    () =>
      subscribeInteractions((event, receivedAt) =>
        controller.receive(event, receivedAt),
      ),
    [subscribeInteractions, controller],
  );
  useEffect(
    () => subscribeInteractionResets(() => controller.clear()),
    [subscribeInteractionResets, controller],
  );
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === 'hidden') controller.clear();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
    };
  }, [controller]);
  useEffect(() => () => controller.clear(false), [controller]);
  return { shots, clear };
}
