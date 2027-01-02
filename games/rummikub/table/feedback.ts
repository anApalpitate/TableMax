import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { TableProps } from '@tablemax/web-host';
import type { RummikubView } from '../types';
import { transfer } from './tactile';
import { savedTileSound, regroupedTiles } from '../ui/saved-audio';
import rack from '../../../assets/games/rummikub/audio/rack.flac';
import place from '../../../assets/games/rummikub/audio/place-v1.flac?url';
import draw from '../../../assets/games/rummikub/audio/draw-v1.flac?url';
import win from '../../../assets/games/rummikub/audio/win-v1.flac?url';
import opening from '../../../assets/games/rummikub/audio/opening.flac?url';
import regroup from '../../../assets/games/rummikub/audio/regroup.flac?url';
import pass from '../../../assets/games/rummikub/audio/pass.flac?url';
import blocked from '../../../assets/games/rummikub/audio/blocked.flac?url';

const sounds = { rack, place, draw, win, opening, regroup, pass, blocked };
type Cue = keyof typeof sounds;
type Snapshot = {
  instance: string;
  branch: number;
  revision: number;
  resync: number;
  game: RummikubView;
};
export function resultCue(before: Snapshot | null, next: Snapshot): Cue | null {
  const event = next.game.latest;
  if (
    !before ||
    !event ||
    before.instance !== next.instance ||
    before.branch !== next.branch ||
    before.resync !== next.resync ||
    before.revision + 1 !== next.revision ||
    (before.game.latest?.serial ?? 0) + 1 !== event.serial ||
    before.game.self?.seatId !== next.game.self?.seatId
  )
    return null;
  return savedTileSound(next.game, before.game);
}

function flight(
  root: HTMLElement,
  game: RummikubView,
  drawn: string | undefined,
  old: Map<string, DOMRect>,
  positions: Map<string, DOMRect>,
) {
  const animations: Animation[] = [];
  const event = game.latest!;
  const actor =
    [...root.querySelectorAll<HTMLElement>('[data-rm-seat]')].find(
      (el) => el.dataset.rmSeat === event.actor,
    ) ??
    [...root.querySelectorAll<HTMLElement>('[data-rm-actor]')].find(
      (el) => el.dataset.rmActor === event.actor && el.offsetWidth,
    );
  const pool = root.querySelector<HTMLElement>('.rm-pool');
  const from = actor?.getBoundingClientRect() ?? pool?.getBoundingClientRect();
  const rootBox = root.getBoundingClientRect();
  const scale = rootBox.width / root.offsetWidth || 1;
  if (event.verb === 'draw' && pool) {
    const target =
      (drawn &&
        [...root.querySelectorAll<HTMLElement>('[data-rm-tile]')].find(
          (el) => el.dataset.rmTile === drawn,
        )) ||
      actor;
    const back = root.querySelector<HTMLElement>('.rm-flying-back');
    if (target && back) {
      const a = pool.getBoundingClientRect(),
        b = target.getBoundingClientRect();
      const at = (r: DOMRect) =>
        'translate(' +
        (r.left + r.width / 2 - rootBox.left) / scale +
        'px,' +
        (r.top + r.height / 2 - rootBox.top) / scale +
        'px)';
      animations.push(
        back.animate(
          [
            { transform: at(a) + ' rotateZ(-14deg)', opacity: 1 },
            { transform: at(b) + ' rotateZ(6deg)', opacity: 1, offset: 0.86 },
            { transform: at(b) + ' rotateY(78deg)', opacity: 0 },
          ],
          { duration: 460, easing: 'cubic-bezier(.2,.65,.5,1)' },
        ),
      );
    }
  }
  // The submitting player has already moved these tiles onto the felt
  // in their draft. Keep the saved outline and sound, without a second throw.
  const ownDraft =
    event.verb === 'submit-turn' && event.actor === game.self?.seatId;
  const placed = new Set(event.placedTileIds);
  let n = 0;
  const flying = ownDraft
    ? []
    : root.querySelectorAll<HTMLElement>('[data-rm-tile]');
  for (const el of flying) {
    const id = el.dataset.rmTile!;
    const move = placed.has(id);
    const isDrawn = drawn === id;
    const deal = event.verb === 'next-game';
    if (!move && !isDrawn && !deal && event.verb !== 'submit-turn') continue;
    const pos = positions.get(id)!;
    const source = move
      ? from
      : deal
        ? pool?.getBoundingClientRect()
        : old.get(id);
    if (!isDrawn && !source) continue;
    if (
      move &&
      source &&
      pos.width &&
      pos.top >= rootBox.top &&
      pos.bottom <= rootBox.bottom &&
      pos.left >= rootBox.left &&
      pos.right <= rootBox.right
    ) {
      const trip = transfer(root, el, source, pos, scale, rootBox, {
        saved: true,
        delay: Math.min(90, n++ * 14),
      });
      animations.push(trip.travel, trip.hide);
      continue;
    }
    const dx = source
      ? (source.x + source.width / 2 - (pos.x + pos.width / 2)) / scale
      : 0;
    const dy = source
      ? (source.y + source.height / 2 - (pos.y + pos.height / 2)) / scale
      : 0;
    if (!move && !isDrawn && !deal && Math.hypot(dx, dy) < 5) continue;
    animations.push(
      el.animate(
        [
          {
            transform: isDrawn
              ? 'rotateY(85deg)'
              : 'translate(' +
                dx +
                'px,' +
                dy +
                'px) rotateZ(' +
                (move ? '-8' : '0') +
                'deg)',
            opacity: move || isDrawn || deal ? 0 : 1,
          },
          {
            transform: 'translate(0,-5px) rotateX(-12deg)',
            opacity: 1,
            offset: 0.84,
          },
          { transform: 'none', opacity: 1 },
        ],
        {
          duration: move || deal ? 445 : 320,
          delay: isDrawn ? 325 : move || deal ? Math.min(240, n++ * 26) : 0,
          fill: 'backwards',
          easing: 'cubic-bezier(.24,.65,.26,1)',
        },
      ),
    );
  }
  const winner = root.querySelector<HTMLElement>('.rm-honours');
  if (winner) {
    // Return the old projected tiles face down. Never copy a rack face into
    // a public effect, even for a player whose rack value is now public.
    const back = root.querySelector<HTMLElement>('.rm-flying-back');
    if (back && pool) {
      const dest = pool.getBoundingClientRect();
      const at = (r: DOMRect) =>
        'translate(' +
        (r.left + r.width / 2 - rootBox.left) / scale +
        'px,' +
        (r.top + r.height / 2 - rootBox.top) / scale +
        'px)';
      const visible = [...old.values()].filter(
        (r) => r.width && r.y >= rootBox.top && r.bottom <= rootBox.bottom,
      );
      for (let i = 0; i < visible.length; i += Math.ceil(visible.length / 8)) {
        const el = back.cloneNode(true) as HTMLElement;
        root.appendChild(el);
        const motion = el.animate(
          [
            { transform: at(visible[i]!) + ' rotateY(85deg)', opacity: 0 },
            {
              transform: at(visible[i]!) + ' rotateY(0deg)',
              opacity: 1,
              offset: 0.18,
            },
            { transform: at(dest) + ' scale(.55)', opacity: 0 },
          ],
          {
            duration: 420,
            delay: Math.floor((165 * i) / visible.length),
            easing: 'ease-in-out',
          },
        );
        motion.oncancel = motion.onfinish = () => el.remove();
        animations.push(motion);
      }
    }
    animations.push(
      winner.animate(
        [
          { transform: 'translateY(30px) rotateX(42deg)', opacity: 0.3 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 495, easing: 'ease-out' },
      ),
    );
  }
  if (event.verb === 'next-game') {
    for (const [index, el] of root
      .querySelectorAll<HTMLElement>('.rm-backs i')
      .entries()) {
      animations.push(
        el.animate(
          [
            { transform: 'translateY(-30px) rotateX(82deg)', opacity: 0 },
            { transform: 'rotateX(-17deg)', opacity: 1 },
          ],
          { duration: 310, delay: (index % 14) * 15, fill: 'backwards' },
        ),
      );
    }
  }
  return animations;
}

export function useSavedResult(
  props: TableProps,
  game: RummikubView,
  root: RefObject<HTMLDivElement | null>,
  blocked: boolean,
) {
  const {
    view: { instanceId: instance, revision, branch },
    muted,
    reducedMotion,
    resync = 0,
  } = props;
  const last = useRef<Snapshot | null>(null);
  const previousRects = useRef(new Map<string, DOMRect>());
  const media = useRef<HTMLAudioElement | null>(null);
  const untrack = useRef<(() => void) | undefined>(undefined);
  const animations = useRef<Animation[]>([]);
  const [result, set] = useState<{
    cue: Cue;
    drawn: string | undefined;
    serial: number;
    regrouped: Map<string, number>;
  } | null>(null);
  useLayoutEffect(() => {
    const before = last.current;
    const next = { instance, revision, branch, resync, game };
    last.current = next;
    const cue = resultCue(before, next);
    const current = root.current;
    const reset =
      !before ||
      instance !== before.instance ||
      branch !== before.branch ||
      resync !== before.resync ||
      game.self?.seatId !== before.game.self?.seatId ||
      game.latest?.serial !== before.game.latest?.serial;
    if (reset || reducedMotion || blocked || props.light || props.view.paused)
      animations.current.forEach((a) => a.cancel());
    if (reset || muted) media.current?.pause();
    const previous = previousRects.current;
    if (current)
      previousRects.current = new Map(
        [...current.querySelectorAll<HTMLElement>('[data-rm-tile]')].map(
          (el) => [el.dataset.rmTile!, el.getBoundingClientRect()],
        ),
      );
    if (!cue || document.hidden || !game.latest || !current) {
      if (reset) set(null);
      return;
    }
    const event = game.latest;
    const mine = game.self?.seatId === event.actor;
    const drawn =
      mine && event.verb === 'draw'
        ? game.self?.rack.find(
            (tile) => !before?.game.self?.rack.some((t) => t.id === tile.id),
          )?.id
        : undefined;
    const regrouped =
      before && event.verb === 'submit-turn'
        ? regroupedTiles(before.game.table, game.table)
        : new Map<string, number>();
    set({ cue, drawn, serial: event.serial, regrouped });
    if (!muted && (!game.self || mine)) {
      const sound = (media.current ??= new Audio());
      sound.src = sounds[cue];
      // Vary successive impacts slightly, never according to a hidden face.
      sound.playbackRate = 1 + ((event.serial % 5) - 2) * 0.023;
      setPlaybackVolume(sound, cue === 'draw' ? 0.3 : 0.43);
      untrack.current ??= trackPlaybackVolume(sound);
      void sound.play().catch(() => undefined);
    }
    if (!blocked && !props.view.paused && !reducedMotion && !props.light)
      animations.current = flight(
        current,
        game,
        drawn,
        previous,
        previousRects.current,
      );
  }, [
    game,
    instance,
    branch,
    resync,
    revision,
    muted,
    reducedMotion,
    root,
    props.light,
    props.view.paused,
    blocked,
  ]);
  useLayoutEffect(() => {
    const cancel = () => animations.current.forEach((a) => a.cancel());
    const stop = () => {
      media.current?.pause();
      cancel();
    };
    const table = root.current!;
    table.addEventListener('pointerdown', cancel, true);
    table.addEventListener('keydown', cancel, true);
    window.addEventListener('resize', cancel);
    document.addEventListener('visibilitychange', stop);
    return () => {
      table.removeEventListener('pointerdown', cancel, true);
      table.removeEventListener('keydown', cancel, true);
      window.removeEventListener('resize', cancel);
      document.removeEventListener('visibilitychange', stop);
      untrack.current?.();
      untrack.current = undefined;
      stop();
    };
  }, [root]);
  return result?.serial === game.latest?.serial ? result : null;
}
