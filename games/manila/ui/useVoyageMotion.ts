import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { GameHost } from '@tablemax/web-host';
import type { ManilaView } from '../rules/view';
import { VoyageMotion, passageTiming, type Passage } from './voyage-motion';
import { voyageOffset } from './harbor-space';

function moveHull(root: Element, leg: Passage, index: number) {
  const lane = root.querySelector<HTMLElement>(
    '.mn-lane[data-mn-cargo="' + CSS.escape(leg.cargo) + '"]',
  );
  const rail = lane?.querySelector<HTMLElement>('.mn-track');
  const hull = lane?.querySelector<HTMLElement>('.mn-boat .mn-model');
  if (!lane || !rail || !hull || !hull.animate || !hull.getClientRects().length)
    return;
  const viewport = rail.getBoundingClientRect();
  const vertical =
    rail.closest('[data-mn-axis]')?.getAttribute('data-mn-axis') === 'vertical';
  if (viewport.bottom < 0 || viewport.top > innerHeight) return;
  // A moored hull sits just short of the pier. Include this optical offset
  // in the trip so the first frame stays at the previous sea position.
  const art = hull.getBoundingClientRect();
  const anchor = hull.closest('.mn-boat')!.getBoundingClientRect();
  const center = (r: DOMRect) =>
    vertical ? (r.top + r.bottom) / 2 : (r.left + r.right) / 2;
  const distance = voyageOffset(
    viewport,
    vertical,
    leg.from,
    leg.to,
    center(art),
    center(anchor),
  );
  if (distance === undefined) return;
  const travel = (fraction: number) =>
    vertical
      ? '0px ' + distance * (1 - fraction) + 'px'
      : distance * (1 - fraction) + 'px 0px';
  const { delay, duration } = passageTiming(leg, index);
  const options: KeyframeAnimationOptions = {
    duration,
    delay,
    fill: 'backwards',
    easing: 'cubic-bezier(.28,.04,.22,1)',
  };
  // Translate the miniature, not the logical rail, target, die or number.
  const glide = hull.animate(
    [
      { translate: travel(0), rotate: '0deg' },
      { translate: travel(0.24), rotate: '-1.25deg', offset: 0.24 },
      { translate: travel(0.64), rotate: '.85deg', offset: 0.64 },
      { translate: travel(0.93), rotate: '-.5deg', offset: 0.93 },
      { translate: travel(1), rotate: '0deg' },
    ],
    options,
  );
  const animations = [glide];
  const stamp = lane.querySelector('.mn-cell-current');
  if (import.meta.env?.MODE === 'scene-trial' && stamp) {
    // Highlight the confirmed reading on contact, without moving the number
    // or the pointer target underneath a player's finger.
    animations.push(
      stamp.animate(
        [
          { outline: '1px solid #fff9cc00' },
          { outline: '3px solid #fff9cc', offset: 0.25 },
          { outline: '1px solid #fff9cc00', outlineOffset: '6px' },
        ],
        { delay: delay + duration * 0.84, duration: 580, easing: 'ease-out' },
      ),
    );
  }
  const wake = hull.querySelector<SVGElement>('.mn-wake');
  if (wake)
    animations.push(
      wake.animate(
        [
          { opacity: 0, scale: '.22 .45' },
          { opacity: 0.95, scale: '.86 .9', offset: 0.24 },
          { opacity: 0.7, scale: '1 1', offset: 0.62 },
          { opacity: 0, scale: '1.18 1.15' },
        ],
        {
          duration: duration + 130,
          delay,
          easing: 'ease-out',
          fill: 'backwards',
        },
      ),
    );
  const spray = hull.querySelector('.mn-spray');
  if (spray)
    animations.push(
      spray.animate(
        [{ opacity: 0 }, { opacity: 0.9, offset: 0.32 }, { opacity: 0 }],
        options,
      ),
    );
  const freight = hull.querySelector('.mn-freight');
  if (freight)
    animations.push(
      freight.animate(
        [
          { translate: '0 0' },
          { translate: vertical ? '0 2px' : '-2px 0', offset: 0.15 },
          { translate: vertical ? '0 -1px' : '1px 0', offset: 0.82 },
          { translate: '0 0' },
        ],
        options,
      ),
    );
  if (leg.port) {
    const mooring = lane.querySelector('.mn-mooring');
    if (mooring)
      animations.push(
        mooring.animate([{ opacity: 0 }, { opacity: 1 }], {
          delay: delay + duration * 0.63,
          duration: 230,
          fill: 'backwards',
        }),
      );
  }
  hull.dataset.voyaging = 'true';
  const stop = () => {
    for (const effect of animations) effect.cancel();
    delete hull.dataset.voyaging;
  };
  void glide.finished.then(
    () => {
      delete hull.dataset.voyaging;
    },
    () => {},
  );
  return stop;
}

export function useVoyageMotion(
  session: GameHost,
  anchor: RefObject<HTMLButtonElement | null>,
  reduced: boolean,
  disabled: boolean,
) {
  const playback = useRef(new VoyageMotion());
  const activeLegs = useRef<Passage[]>([]);
  const { feedback, view, motion } = session;
  const game = view?.gameView as ManilaView | null;
  const sail = motion.includes('manila:sail');
  const stop = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const root = anchor.current?.closest('.mn-screen');
    const eligible = !!(
      view &&
      game &&
      root &&
      !disabled &&
      !reduced &&
      !document.hidden
    );
    const legs = playback.current.update(
      eligible
        ? {
            game,
            instanceId: view.instanceId,
            branch: view.branch,
            revision: view.revision,
          }
        : null,
      feedback,
      sail,
    );
    if (!eligible || !sail) {
      activeLegs.current = [];
      stop.current?.();
      return;
    }
    if (!legs.length) return;
    stop.current?.();
    activeLegs.current = legs;
    const cleanups = legs.map((leg, index) => moveHull(root, leg, index));
    const end = () => {
      activeLegs.current = [];
      for (const cleanup of cleanups) cleanup?.();
      window.removeEventListener('resize', end);
      document.removeEventListener('visibilitychange', end);
      stop.current = null;
    };
    document.addEventListener('visibilitychange', end);
    window.addEventListener('resize', end);
    stop.current = end;
  }, [view, game, anchor, feedback, disabled, reduced, sail]);
  useLayoutEffect(
    () => () => {
      stop.current?.();
    },
    [view?.instanceId, view?.branch, view?.revision],
  );
  return activeLegs;
}
