import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  useDecisionClock,
  setPlaybackVolume,
  trackPlaybackVolume,
} from '@tablemax/web-host';
import { ModernArtSoundPlayer } from '../ui/sound-player';
import { ModernArtTimerFeedback } from '../ui/timer-feedback';
import { useMuseum } from './cabinet';
import { salePayee, type Game } from './catalogue';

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
  ) => {
    if (target?.animate) animations.push(target.animate(frames, params));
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
  function arc(
    what: Element,
    from: Element,
    to: Element,
    delay: number,
    art: boolean,
  ) {
    const start = from.getBoundingClientRect(),
      end = to.getBoundingClientRect(),
      base = what.getBoundingClientRect();
    if (!start.width || !end.width) return;
    const zoom = root.getBoundingClientRect().width / root.clientWidth;
    const x = (rect: DOMRect) =>
      (rect.left + rect.width / 2 - base.left - base.width / 2) / zoom;
    const y = (rect: DOMRect) =>
      (rect.top + rect.height / 2 - base.top - base.height / 2) / zoom;
    const size = art ? Math.min(1.6, start.width / base.width) : 1;
    const transform = (i: number) =>
      'translate(' +
      ((1 - i) * x(start) + i * x(end)) +
      'px,' +
      ((1 - i) * y(start) +
        i * y(end) -
        Math.sin(i * Math.PI) * root.clientHeight * 0.14) +
      'px) rotate(' +
      (art ? 17 : 360) * i +
      'deg) scale(' +
      (art ? size * (1 - 0.7 * i) : 1) +
      ')';
    play(
      what,
      [0, 0.25, 0.5, 0.75, 1].map((i) => ({
        transform: transform(i),
        opacity: i === 1 ? 0 : 1,
      })),
      { ...props, delay, duration: 870 },
    );
  }
  if (event === 'sale' && log.winner) {
    const winner = seat(log.winner);
    const seller = salePayee(log.actor, log.winner);
    const receiver = seller ? seat(seller) : root.querySelector('[data-bank]');
    if (winner && target) {
      const transfer = root.querySelector('.ma-consignment');
      if (transfer) arc(transfer, target, winner, 0, true);
      if (log.amount && receiver)
        coins.forEach((coin, index) =>
          arc(coin, winner, receiver, 120 + index * 78, false),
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
    const mark = root.querySelector('.ma-flare');
    if (!game.self)
      play(
        mark,
        [
          { opacity: 0, transform: 'scale(.78)' },
          { opacity: 0.87, offset: 0.23 },
          { opacity: 0, transform: 'scale(1.12)' },
        ],
        { duration: 1040, easing: 'ease-out' },
      );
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
  return () => animations.forEach((a) => a.cancel());
}

export function Effects() {
  const { view, game, resync, muted, reducedMotion } = useMuseum();
  const root = useRef<HTMLDivElement>(null);
  const playback = useRef<ModernArtSoundPlayer | null>(null);
  const timer = useRef(new ModernArtTimerFeedback());
  const clock =
    game.phase === 'auction' && (!game.self || view.decisionId)
      ? view.decisionClock
      : null;
  const remaining = useDecisionClock(clock);
  const live = view.playMode !== 'test' && !view.paused && !view.botError;
  const silent = muted || !live;
  const id = game.latest?.id;
  const before = useRef({ resync, id });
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
  useEffect(() => {
    if (!clock) return;
    if (
      timer.current.accept(
        String(resync) + clock.id,
        remaining,
        clock.running,
      ) &&
      !silent &&
      !document.hidden
    )
      playback.current?.enqueue(sounds['time-elapsed']!);
  }, [clock, remaining, resync, silent]);
  useLayoutEffect(() => {
    const previous = before.current;
    before.current = { resync, id };
    if (previous.resync !== resync || !live || reducedMotion)
      cleanup.current?.();
    if (
      !id ||
      previous.id === id ||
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
    if (!reducedMotion && root.current)
      cleanup.current = perform(root.current.closest('.ma-salon')!, game);
  }, [id, resync, live, reducedMotion, silent, game]);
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
      <div className="ma-flare" data-kind={game.auction?.kind} />
      {Array.from(
        { length: game.roundResult ? game.seatOrder.length : 3 },
        (_, n) => (
          <i key={n} className="ma-coin" />
        ),
      )}
      {clock && (
        <div
          className="ma-line"
          style={{
            width:
              Math.max(
                0,
                Math.min(100, remaining / (view.countdownSeconds * 10)),
              ) + '%',
          }}
        />
      )}
    </div>
  );
}
