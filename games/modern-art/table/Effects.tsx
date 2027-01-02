import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import { ModernArtSoundPlayer } from '../ui/sound-player';
import { AuctionSpotlight } from '../ui/AuctionSpotlight';
import { Banknotes } from '../ui/Notation';
import { useMuseum } from './cabinet';
import { salePayee, type Game } from './catalogue';
import { Print } from './Pieces';
import { Gavel } from './Gavel';

const files = import.meta.glob<string>(
  '../../../assets/games/modern-art/audio/*.flac',
  { eager: true, query: '?url', import: 'default' },
);
const sounds = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [
    path
      .split('/')
      .pop()!
      .replace(/(-v2)?\.flac$/, ''),
    url,
  ]),
);
function cue(game: Game) {
  switch (game.latest?.verb) {
    case 'offer':
    case 'double-add':
      return game.auction?.kind === 'double'
        ? 'double-open'
        : 'auction-' + game.auction?.kind;
    case 'deal':
      return game.round === 4 ? 'last-round' : 'round-start';
    case 'sale':
      return game.latest.sealedBids ? 'sealed-sale' : 'sale';
    case 'double-decline':
      return 'pass';
    case 'set-price':
      return 'price-set';
    case 'round-result':
      return game.finalCash ? 'match-result' : 'round-result';
    default:
      return game.latest?.verb;
  }
}

function perform(root: HTMLElement, game: Game) {
  const log = game.latest!;
  const animations: Animation[] = [];
  const props: KeyframeAnimationOptions = {
    duration: 680,
    easing: 'cubic-bezier(.22,.62,.32,1)',
  };
  const play = (
    target: Element | null | undefined,
    frames: Keyframe[],
    params: KeyframeAnimationOptions = props,
    name?: string,
  ) => {
    if (target?.animate) {
      const a = target.animate(frames, params);
      if (name) a.id = name;
      animations.push(a);
    }
  };
  const patrons = root.querySelectorAll('[data-buyer]');
  const seat = (id: string | null) =>
    Array.from(patrons).find((el) => el.getAttribute('data-buyer') === id);
  const event = log.verb;
  const actor = seat(log.actor);
  play(actor?.querySelector('.ma-portrait'), [
    { transform: 'translateY(-8px) rotate(-7deg)' },
    { transform: 'translateY(0) rotate(0)' },
  ]);
  const target = root.querySelector('.ma-portals');
  const coins = root.querySelectorAll('.ma-coin');
  const frame = root.getBoundingClientRect();
  const zoom = frame.width / root.clientWidth;
  const visible = (element: Element | null | undefined) => {
    if (!element) return false;
    const r = element.getBoundingClientRect();
    const cx = r.left + r.width * 0.5,
      cy = r.top + r.height * 0.5;
    if (
      !r.width ||
      !r.height ||
      cx < frame.x ||
      cx > frame.right ||
      cy < frame.y ||
      cy > frame.bottom
    )
      return false;
    const box = element.closest('.ma-receipts')?.getBoundingClientRect();
    return !box || (cy >= box.top && cy <= box.bottom);
  };
  function arc(
    what: Element,
    from: Element,
    to: Element,
    delay: number,
    art: boolean,
    lane = 0,
  ) {
    if (!zoom || !visible(from) || !visible(to)) return;
    const start = from.getBoundingClientRect(),
      end = to.getBoundingClientRect(),
      base = what.getBoundingClientRect();
    if (!base.width) return;
    const x = (r: DOMRect) =>
      (r.x + r.width / 2 - base.x - base.width / 2) / zoom;
    const y = (r: DOMRect) =>
      (r.y + r.height / 2 - base.y - base.height / 2) / zoom;
    const initial = art ? start.width / base.width : 1;
    const final = art ? Math.min(1, end.width / base.width) : 0.81;
    const arch = Math.min(
      root.clientHeight * 0.11,
      Math.max(7, (start.y - frame.y) / zoom),
    );
    // Bring mobile transfers down to the rail before crossing the next
    // player's hand. A painting in transit must not look like a hand option.
    const compact = !!game.self && !visible(root.querySelector('.ma-portrait'));
    const alongRail = compact && art;
    const keyframes = [0, 0.18, 0.37, 0.55, 0.69, 0.83, 0.95, 1].map((i) => {
      const dip = Math.sin(Math.PI * i);
      const tx = alongRail ? i ** 3 : i;
      const ty = alongRail ? 1 - (1 - i) ** 2.8 : i;
      const dx =
        (1 - tx) * x(start) +
        tx * x(end) +
        dip * lane * root.clientWidth * (alongRail ? 0.012 : 0.044);
      const dy =
        (1 - ty) * y(start) +
        ty * y(end) -
        dip * arch * (alongRail ? 0.19 : compact ? 0.35 : 1);
      const tilt = art
        ? ' rotateX(' + -dip * 26 + 'deg) rotateY(' + dip * lane * 24 + 'deg)'
        : '';
      const spin = art ? 11 * lane * dip : 370 * i;
      const amount = initial * (1 - i) + final * i;
      return {
        offset: i,
        transform:
          'translate(' +
          dx +
          'px,' +
          dy +
          'px) perspective(680px)' +
          tilt +
          ' rotateZ(' +
          spin +
          'deg) scale(' +
          amount +
          ')',
        opacity: i === 1 ? 0 : 1,
      };
    });
    play(
      what,
      keyframes,
      {
        easing: 'cubic-bezier(.35,.13,.32,1)',
        delay,
        duration: art ? 711 : 621,
      },
      art ? 'ma-collect' : 'ma-payment',
    );
  }
  if (event === 'sale' && log.winner) {
    const winner = seat(log.winner);
    const seller = salePayee(log.actor, log.winner);
    const receiver = seller
      ? seat(seller)
      : root.querySelector('.ma-sale [data-bank]');
    const stamp = root.querySelector('.ma-stamp');
    const impact = root.querySelector<HTMLElement>('.ma-strike');
    const hall = root.querySelector<HTMLElement>('.ma-hall');
    if (hall && impact && zoom && target && winner) {
      const area = hall.getBoundingClientRect();
      const center = visible(stamp) ? stamp!.getBoundingClientRect() : null;
      const size = center
        ? Math.min(center.width * 1.19, area.height * 0.31)
        : Math.min(area.width * 0.36, area.height * 0.46);
      const line = target.getBoundingClientRect();
      const left = center
        ? center.x + center.width * 0.5 - size * 0.27
        : Math.max(area.left + 4, line.left - size * 0.22);
      const top = center
        ? Math.max(area.top + size * 0.14, center.top - 0.65 * size)
        : Math.max(
            area.top + size * 0.14,
            Math.min(
              line.bottom - size * 0.5,
              area.top + area.height * 0.58 - size * 0.72,
            ),
          );
      impact.style.fontSize = size / zoom + 'px';
      impact.style.left = (left - frame.left) / zoom + 'px';
      impact.style.top = (top - frame.top) / zoom + 'px';
      play(
        impact,
        [
          { opacity: 0, transform: 'translateY(-13%)' },
          { opacity: 1, transform: 'none', offset: 0.18 },
          { opacity: 1, offset: 0.72 },
          { opacity: 0, transform: 'translateY(4%)' },
        ],
        { duration: 705 },
        'ma-block',
      );
      play(
        impact.querySelector('.ma-hammer'),
        [
          { transform: 'rotateZ(16deg) rotateY(-12deg)' },
          {
            transform: 'rotateZ(30deg) rotateY(-16deg)',
            offset: 0.25,
            easing: 'ease-in',
          },
          { transform: 'rotateZ(0deg)', offset: 0.5, easing: 'ease-out' },
          {
            transform: 'rotateZ(10deg) rotateY(-5deg)',
            offset: 0.63,
            easing: 'ease-in',
          },
          { transform: 'rotateZ(0deg)', offset: 0.82 },
          { transform: 'rotateZ(1deg)' },
        ],
        { duration: 646 },
        'ma-hammer',
      );
      play(
        impact.querySelector('.ma-impact'),
        [
          { opacity: 0, transform: 'scale(.31)' },
          { opacity: 1, offset: 0.21 },
          { opacity: 0, transform: 'scale(1.38)' },
        ],
        { duration: 261, delay: 316 },
        'ma-hit',
      );
      play(
        stamp,
        [{ scale: 1 }, { scale: 0.89 }, { scale: 1 }],
        { duration: 268, delay: 285 },
        'ma-stamp',
      );
      const held = game.players[log.winner]?.collection ?? [];
      const pieces = Array.from(
        target.querySelectorAll<HTMLElement>('[data-portal] .ma-print'),
      );
      const slots = Array.from(
        winner.querySelectorAll<HTMLElement>('.ma-gallery .ma-print'),
      );
      const packet = Array.from(
        root.querySelectorAll<HTMLElement>('.ma-cargo'),
      );
      for (const [index, card] of log.cards.entries()) {
        if (!held.some((item) => item.id === card.id)) continue;
        const start = pieces.find((item) => item.dataset.work === card.id);
        const slot = slots.find((item) => item.dataset.work === card.id);
        const place = visible(slot)
          ? slot
          : winner.querySelector('.ma-ticket .ma-paddle');
        const copy = packet[index];
        if (!start || !place || !copy || !visible(place)) continue;
        const delay = 338 + index * 86;
        arc(copy, start, place, delay, true, index === 0 ? -1 : 1);
        play(
          start,
          [
            { filter: 'none' },
            { filter: 'brightness(.65) saturate(.64)' },
            { filter: 'none' },
          ],
          { duration: 770, delay },
          'ma-release',
        );
        play(
          place,
          [
            { filter: 'none', scale: 1 },
            { filter: 'brightness(1.51)', scale: 1.24 },
            { filter: 'none', scale: 1 },
          ],
          { delay: delay + 592, duration: 391 },
          'ma-acquire',
        );
      }
      if (log.amount && receiver)
        coins.forEach((coin, index) =>
          arc(coin, winner, receiver, 390 + index * 73, false),
        );
    }
    play(
      winner,
      [
        { filter: 'brightness(1)' },
        { filter: 'brightness(1.6)' },
        { filter: 'brightness(1)' },
      ],
      { duration: 520, delay: 610 },
    );
  } else if (event === 'round-result') {
    const market = root.querySelector('.ma-ranks');
    market?.querySelectorAll('[data-rank] .ma-rate').forEach((row, i) =>
      play(
        row,
        [
          {
            transform: 'perspective(460px) rotateX(-51deg) translateY(17%)',
            opacity: 0.25,
          },
          {
            transform: 'perspective(460px) rotateX(5deg) translateY(-3%)',
            opacity: 1,
            offset: 0.74,
          },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 495, delay: i * 84, fill: 'backwards' },
        'ma-rank',
      ),
    );
    patrons.forEach((button, index) => {
      const payout = button.querySelector('[data-payout]');
      if (!payout || !Number(payout.getAttribute('data-payout'))) return;
      if (market && coins[index])
        arc(coins[index], market, payout, 95 * index, false);
      play(
        payout,
        [
          { transform: 'translateY(-6px)', filter: 'brightness(1.5)' },
          { transform: 'none', filter: 'none' },
        ],
        { ...props, delay: 95 * index + 640 },
      );
    });
  } else if (event === 'offer' || event === 'double-add') {
    play(root.querySelector('.ma-headline'), [
      { filter: 'brightness(1.8)' },
      { filter: 'brightness(1)' },
    ]);
    play(target, [
      { filter: 'saturate(.25) brightness(1.4)' },
      { filter: 'none' },
    ]);
  } else if (event === 'bid' || event === 'sealed-submit') {
    play(actor?.querySelector('.ma-ticket'), [
      { transform: 'translateY(0)' },
      { transform: 'translateY(-6px)' },
      { transform: 'translateY(0)' },
    ]);
  }
  const cancel = () => animations.forEach((a) => a.cancel());
  const anchored = event === 'sale' || event === 'round-result';
  if (anchored) {
    root.addEventListener('scroll', cancel, true);
    root.addEventListener('pointerdown', cancel, true);
    root.addEventListener('keydown', cancel, true);
  }
  return () => {
    cancel();
    root.removeEventListener('scroll', cancel, true);
    root.removeEventListener('pointerdown', cancel, true);
    root.removeEventListener('keydown', cancel, true);
  };
}

export function Effects({ reading }: { reading: boolean }) {
  const { view, game, resync, muted, reducedMotion } = useMuseum();
  const root = useRef<HTMLDivElement>(null);
  const playback = useRef<ModernArtSoundPlayer | null>(null);
  const live = view.playMode !== 'test' && !view.paused && !view.botError;
  const silent = muted || !live;
  const id = game.latest?.id;
  const before = useRef({ resync, id, revision: view.revision });
  const [opening, setOpening] = useState<string | null>(null);
  const cleanup = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    // The game player uses this same nominal level for its cue queue and
    // temporarily switches to zero when acquiring the mobile audio gesture.
    setPlaybackVolume(audio, 0.45);
    const releaseVolume = trackPlaybackVolume(audio);
    const player = new ModernArtSoundPlayer(audio, () => {
      unlocked = false;
    });
    let unlocked = false;
    playback.current = player;
    function activate() {
      if (unlocked || silent) return;
      unlocked = true;
      void player.unlock(sounds.offer!).catch(() => {
        unlocked = false;
      });
    }
    const stop = () => {
      if (document.hidden) {
        player.stop();
        cleanup.current?.();
      }
    };
    document.addEventListener('pointerdown', activate, true);
    document.addEventListener('keydown', activate, true);
    document.addEventListener('visibilitychange', stop);
    return () => {
      document.removeEventListener('pointerdown', activate, true);
      document.removeEventListener('keydown', activate, true);
      document.removeEventListener('visibilitychange', stop);
      releaseVolume();
      player.dispose();
      playback.current = null;
    };
  }, [silent, resync]);
  useLayoutEffect(() => {
    const previous = before.current;
    before.current = { resync, id, revision: view.revision };
    if (previous.resync !== resync || !live || reducedMotion || reading)
      cleanup.current?.();
    if (
      !id ||
      previous.id === id ||
      previous.revision + 1 !== view.revision ||
      previous.resync !== resync ||
      !live ||
      document.hidden ||
      !game.history.some((entry) => entry.id === previous.id)
    )
      return;
    cleanup.current?.();
    const sound = cue(game);
    if (!silent && sound && sounds[sound])
      playback.current?.enqueue(sounds[sound], true);
    if (reading || reducedMotion || !root.current) return;
    const cancel = perform(root.current.closest('.ma-salon')!, game);
    const verb = game.latest?.verb;
    if (!game.auction || (verb !== 'offer' && verb !== 'double-add')) {
      cleanup.current = cancel;
      return;
    }
    // A double auction opens again with the joined painting's actual method.
    setOpening(id);
    const timer = window.setTimeout(() => setOpening(null), 1600);
    cleanup.current = () => {
      cancel();
      window.clearTimeout(timer);
      setOpening(null);
    };
  }, [id, resync, live, reducedMotion, silent, game, reading, view.revision]);
  // Dismiss locally on the first input without consuming the original action.
  useEffect(() => {
    if (!opening) return;
    const dismiss = () => setOpening(null);
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('keydown', dismiss, true);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('keydown', dismiss, true);
    };
  }, [opening]);
  useLayoutEffect(() => {
    const table = root.current!.closest<HTMLElement>('.ma-salon')!;
    let width = table.clientWidth,
      height = table.clientHeight;
    const observer = new ResizeObserver(() => {
      if (width === table.clientWidth && height === table.clientHeight) return;
      width = table.clientWidth;
      height = table.clientHeight;
      cleanup.current?.();
    });
    observer.observe(table);
    return () => {
      observer.disconnect();
      cleanup.current?.();
    };
  }, []);
  return (
    <div ref={root} aria-hidden="true" className="ma-fx">
      {live && !reducedMotion && opening === id && game.auction && (
        <AuctionSpotlight key={id} kind={game.auction.kind} />
      )}
      {live &&
        !reading &&
        !reducedMotion &&
        game.latest?.verb === 'sale' &&
        game.latest.winner && (
          <div key={id} className="ma-hammer-sale">
            <Gavel />
            {game.latest.cards.map((card) => (
              <span key={card.id} className="ma-cargo">
                <Print card={card} />
              </span>
            ))}
          </div>
        )}
      {Array.from(
        { length: game.roundResult ? game.seatOrder.length : 3 },
        (_, n) => (
          <i key={n} className="ma-coin">
            <Banknotes />
          </i>
        ),
      )}
    </div>
  );
}
