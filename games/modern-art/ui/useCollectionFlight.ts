import { useLayoutEffect, useRef, type RefObject } from 'react';
import {
  observeSceneMotion,
  sceneArc,
  sceneLanding,
  type GameHost,
} from '@tablemax/web-host';
import { ModernArtSavedFeedback } from './presentation-state';
import type { ModernArtView } from './view';

// The gilt token is a public acknowledgement. It never contains a copy of
// the card, a wallet or a hidden seat, and it never schedules an action.
export function useCollectionFlight(
  stage: RefObject<HTMLElement | null>,
  session: GameHost,
  game: ModernArtView | null,
) {
  const { feedback, view, role, connected } = session;
  const history = useRef(new ModernArtSavedFeedback(feedback));
  const id = game?.latest?.id;
  const buyer = game?.latest?.verb === 'sale' ? game.latest.winner : undefined;
  const disabled =
    !connected ||
    role === 'player' ||
    view?.paused ||
    view?.playMode === 'test';
  const branch = view?.branch,
    instance = view?.instanceId,
    version = view?.revision;
  useLayoutEffect(() => {
    const current = history.current.accept(feedback);
    const root = stage.current;
    if (
      !current ||
      !root ||
      disabled ||
      !feedback ||
      !buyer ||
      document.hidden ||
      feedback.instanceId !== instance ||
      feedback.branch !== branch ||
      feedback.revision !== version ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const painting = root.querySelector('.ma-sold-preview');
    const seat = root.querySelector(
      '.ma-museum[data-seat-id="' +
        CSS.escape(buyer) +
        '"] .ma-museum__portrait',
    );
    if (!painting || !seat) return;
    const css = getComputedStyle(root);
    const numeric = (property: string, fallback: number) => {
      const value = parseFloat(css.getPropertyValue(property));
      return Number.isFinite(value) ? value : fallback;
    };
    const motion = {
      rise: numeric('--ma-flight-rise', 60),
      bend: numeric('--ma-flight-bend', 0),
      limit: numeric('--ma-flight-cap', 0.14),
    };
    const path = () => {
      const a = sceneLanding(root, painting),
        b = sceneLanding(root, seat);
      if (!a || !b) return;
      const rect = seat.getBoundingClientRect();
      if (
        !seat.contains(
          document.elementFromPoint(
            rect.left + rect.width / 2,
            rect.top + rect.height / 2,
          ),
        )
      )
        return;
      return sceneArc(a, b, motion).map(({ x, y, t }) => ({
        transform: `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${t * 60 - 30}deg) scale(${1.1 - 0.4 * t})`,
        opacity: Math.min(1, t * 6, (1 - t) * 6),
      }));
    };
    const frames = path();
    if (!frames?.length) return;
    const token = document.createElement('span');
    token.className = 'ma-salon-seal';
    token.setAttribute('aria-hidden', 'true');
    root.append(token);
    // Optimized styles can serialize the same CSS time as .46s or 460ms.
    const time = css.getPropertyValue('--ma-flight-time').trim();
    const ms = parseFloat(time) * (time.endsWith('ms') ? 1 : 1000);
    const duration = Number.isFinite(ms) && ms > 0 ? ms : 460;
    const flight = token.animate(frames, {
      // Keep both transparent endpoints until the completion handler
      // removes the token. It has no resting position at the page origin.
      fill: 'both',
      duration,
      easing:
        css.getPropertyValue('--ma-ease').trim() ||
        'cubic-bezier(.2,.65,.22,1)',
    });
    const land = seat.animate(
      [
        { filter: 'none' },
        { filter: 'drop-shadow(0 0 8px #efb43f)' },
        { filter: 'none' },
      ],
      { duration: 310, delay: Math.max(0, duration - 125) },
    );
    const stop = () => {
      flight.cancel();
      land.cancel();
      token.remove();
    };
    // Retarget the running effect in layer coordinates. No second receipt
    // or new clock when the display zoom or museum layout changes.
    const unwatch = observeSceneMotion(
      root,
      [seat, painting, seat.closest('.ma-museums')],
      () => {
        if (!token.isConnected) return;
        const update = path();
        token.hidden = !update?.length;
        if (update?.length && flight.effect instanceof KeyframeEffect)
          flight.effect.setKeyframes(update);
      },
      stop,
    );
    flight.finished.then(
      () => token.remove(),
      () => token.remove(),
    );
    land.finished.then(unwatch, unwatch);
    return () => {
      unwatch();
      stop();
    };
  }, [feedback, buyer, disabled, id, instance, branch, version, stage]);
}
