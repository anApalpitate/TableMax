import { useLayoutEffect, useRef, type RefObject } from 'react';
import { sceneCamera, type GameHost } from '@tablemax/web-host';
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
    const box = root.getBoundingClientRect();
    const space = sceneCamera(
      { x: 0, y: 0, width: root.clientWidth, height: root.clientHeight },
      box,
    );
    if (!space) return;
    const point = (node: Element) => {
      const r = node.getBoundingClientRect();
      if (
        !r.width ||
        !r.height ||
        r.top < 0 ||
        r.bottom > innerHeight ||
        r.left < 0 ||
        r.right > innerWidth
      )
        return;
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
    };
    const a = point(painting),
      b = point(seat);
    if (!a || !b || !seat.contains(document.elementFromPoint(b.x, b.y))) return;
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    const start = space.read(a),
      end = space.read(b);
    const token = document.createElement('span');
    token.className = 'ma-salon-seal';
    token.setAttribute('aria-hidden', 'true');
    root.append(token);
    const css = getComputedStyle(root);
    const rise = Math.min(
      parseFloat(css.getPropertyValue('--ma-flight-rise') || '60'),
      distance * 0.14,
    );
    const bend = parseFloat(css.getPropertyValue('--ma-flight-bend') || '0');
    const frames = Array.from({ length: 17 }, (_, i) => {
      const t = i / 16;
      const x = start.x + (end.x - start.x) * t + Math.sin(t * Math.PI) * bend;
      const y = start.y + (end.y - start.y) * t - Math.sin(t * Math.PI) * rise;
      return {
        transform:
          'translate(' +
          x +
          'px,' +
          y +
          'px) translate(-50%,-50%) rotate(' +
          (t * 60 - 30) +
          'deg) scale(' +
          (1.1 - 0.4 * t) +
          ')',
        opacity: Math.min(1, t * 6, (1 - t) * 6),
      };
    });
    const flight = token.animate(frames, {
      duration: 460,
      easing:
        css.getPropertyValue('--ma-ease').trim() ||
        'cubic-bezier(.26,.07,.3,1)',
    });
    const land = seat.animate(
      [
        { filter: 'none' },
        { filter: 'drop-shadow(0 0 8px #efb43f)' },
        { filter: 'none' },
      ],
      { duration: 310, delay: 335 },
    );
    const stop = () => {
      flight.cancel();
      land.cancel();
      token.remove();
    };
    const cancel = () => stop();
    document.addEventListener('visibilitychange', cancel);
    window.addEventListener('resize', cancel);
    root.addEventListener('scroll', cancel, true);
    flight.finished.then(
      () => token.remove(),
      () => token.remove(),
    );
    return () => {
      stop();
      window.removeEventListener('resize', cancel);
      document.removeEventListener('visibilitychange', cancel);
      root.removeEventListener('scroll', cancel, true);
    };
  }, [feedback, buyer, disabled, id, instance, branch, version, stage]);
}
