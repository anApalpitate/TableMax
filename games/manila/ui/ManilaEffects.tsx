import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { SoundIcon } from '@tablemax/web-host';
import {
  claimAudioEvent,
  useAudioOutput,
  useSoundPreference,
  useSoundActivation,
  useTurnPromptOutput,
  subscribeSoundPreference,
  type GameHost,
} from '@tablemax/web-host';
import type { ManilaView } from '../rules/view';
import {
  cueFor,
  landingAfterRoll,
  feedbackKey,
  SavedFeedback,
  type ManilaCue,
} from './presentation';
import wood from '../../../assets/games/manila/audio/wood-v1.flac';
import raise from '../../../assets/games/manila/audio/raise.flac';
import premium from '../../../assets/games/manila/audio/premium.flac';
import claim from '../../../assets/games/manila/audio/claim.flac';
import voyage from '../../../assets/games/manila/audio/voyage.flac';
import coin from '../../../assets/games/manila/audio/coin-v1.flac';
import dice from '../../../assets/games/manila/audio/dice-v1.flac';
import water from '../../../assets/games/manila/audio/water-v1.flac';
import bell from '../../../assets/games/manila/audio/bell-v1.flac';
import yardResult from '../../../assets/games/manila/audio/yard-result.flac';
import dock from '../../../assets/games/manila/audio/dock-v1.flac';
import boarding from '../../../assets/games/manila/audio/boarding-v1.flac';
import repair from '../../../assets/games/manila/audio/repair-v1.flac';
import pirate from '../../../assets/games/manila/audio/pirate-v1.flac';
import celebration from '../../../assets/games/manila/audio/celebration-v1.flac';
import boatImage from '../../../assets/games/manila/boat-v1.webp';
import { cargoNames, seatColors } from './labels';
import { useVoyageMotion } from './useVoyageMotion';
import { landingRate } from './voyage-motion';
import './effects.css';

import auction from '../../../assets/games/manila/audio/auction.flac';
import setup from '../../../assets/games/manila/audio/setup.flac';

const sources: Record<ManilaCue, string> = {
  auction,
  setup,
  wood,
  coin,
  raise,
  premium,
  claim,
  voyage,
  dice,
  water,
  bell,
  'yard-result': yardResult,
  dock,
  boarding,
  repair,
  pirate,
  celebration,
};

/** Decorative feedback reads saved public motion and public component IDs only. */
function localPresentation(
  root: Element,
  motion: string[],
  game: ManilaView | null,
  reduced: boolean,
) {
  const marked = new Map<HTMLElement, string | null>();
  const particles: HTMLElement[] = [];
  const animations: Animation[] = [];
  const visible = (element: Element | null) => {
    const box = element?.getBoundingClientRect();
    return box &&
      box.width &&
      box.height &&
      box.bottom > 0 &&
      box.top < innerHeight &&
      box.right > 0 &&
      box.left < innerWidth
      ? box
      : null;
  };
  const mark = (element: HTMLElement | null, kind: string) => {
    if (!element || !visible(element)) return;
    if (!marked.has(element))
      marked.set(element, element.getAttribute('data-mn-local-effect'));
    const previous = element.getAttribute('data-mn-local-effect') ?? '';
    element.setAttribute(
      'data-mn-local-effect',
      `${previous} ${kind}${reduced ? ' still' : ''}`.trim(),
    );
  };
  const fly = (
    from: Element | null,
    to: HTMLElement | null,
    element: HTMLElement,
    kind: string,
    delay = 0,
  ) => {
    const end = visible(to);
    if (reduced || !end) return;
    const start = visible(from);
    const x = start ? start.left + start.width / 2 : end.left + end.width / 2;
    const y = start ? start.top + start.height / 2 : end.top - 24;
    element.className = `mn-local-particle mn-local-particle--${kind}`;
    element.setAttribute('aria-hidden', 'true');
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
    document.body.appendChild(element);
    particles.push(element);
    if (element.animate)
      animations.push(
        element.animate(
          [
            { transform: 'translate(-50%, -50%) scale(.55)', opacity: 0 },
            { offset: 0.15, opacity: 1 },
            {
              offset: 0.72,
              transform: `translate(calc(${end.left + end.width / 2 - x}px - 50%), calc(${end.top + end.height / 2 - y}px - 50%)) scale(1)`,
              opacity: 1,
            },
            {
              transform: `translate(calc(${end.left + end.width / 2 - x}px - 50%), calc(${end.top + end.height / 2 - y}px - 50%)) scale(.8)`,
              opacity: 0,
            },
          ],
          {
            duration: 900,
            delay,
            easing: 'cubic-bezier(.2,.7,.3,1)',
            fill: 'both',
          },
        ),
      );
  };
  const boatFor = (cargo: string) =>
    root.querySelector<HTMLElement>(
      `.mn-boat[data-mn-cargo="${CSS.escape(cargo)}"]`,
    );
  for (const event of motion) {
    const [, kind, target] = event.split(':');
    if (kind === 'setup' || kind === 'sail') {
      root
        .querySelectorAll<HTMLElement>('.mn-lane[data-mn-cargo]')
        .forEach((lane, index) => {
          const cargo = lane.dataset.mnCargo!;
          const boat = boatFor(cargo);
          if (kind === 'setup') {
            mark(boat, 'load');
            const art = lane.querySelector<HTMLImageElement>('.mn-cargo-art');
            if (art)
              fly(
                art,
                boat,
                art.cloneNode(true) as HTMLImageElement,
                'cargo',
                index * 100,
              );
          } else {
            mark(lane.querySelector<HTMLElement>('.mn-die'), 'dice');
            if (
              game?.boats.some(
                (entry) => entry.cargo === cargo && entry.destination === 'sea',
              ) ||
              motion.includes(`manila:arrive:${cargo}`) ||
              motion.includes(`manila:repair:${cargo}`)
            )
              mark(boat, 'wake');
          }
        });
    } else if (kind === 'place' && target) {
      const space = game?.spaces.find((entry) => entry.id === target);
      const destination =
        root.querySelector<HTMLElement>(
          `[data-mn-space="${CSS.escape(target)}"]`,
        ) ?? (space?.cargo ? boatFor(space.cargo) : null);
      mark(destination, 'place');
      if (space?.occupant) {
        const number = game!.seatOrder.indexOf(space.occupant);
        const worker = document.createElement('span');
        worker.textContent = String(number + 1);
        worker.style.setProperty(
          '--mn-worker-color',
          seatColors[number] ?? '#315a7f',
        );
        const source =
          space.cargo && motion.includes(`manila:board:${space.cargo}`)
            ? root.querySelector('.mn-specialist-group--pirate')
            : root.querySelector(
                `[data-mn-player="${CSS.escape(space.occupant)}"]`,
              );
        fly(source, destination, worker, 'worker');
      }
    } else if (
      target &&
      ['arrive', 'repair', 'board', 'pilot', 'plunder'].includes(kind ?? '')
    ) {
      mark(boatFor(target), kind!);
      if (kind === 'pilot') mark(boatFor(target), 'wake');
      if (kind === 'repair')
        mark(
          root.querySelector<HTMLElement>(
            '.mn-dock-group:nth-child(2) .mn-site-art',
          ),
          'repair',
        );
      if (kind === 'arrive')
        mark(
          root.querySelector<HTMLElement>(
            '.mn-dock-group:first-child .mn-site-art',
          ),
          'arrive',
        );
      if (kind === 'board')
        mark(
          root.querySelector<HTMLElement>(
            '.mn-specialist-group--pirate .mn-site-art',
          ),
          'board',
        );
    } else if (kind === 'market' && target) {
      mark(
        root.querySelector<HTMLElement>(
          `.mn-market-row[data-mn-cargo="${CSS.escape(target)}"] .mn-current-price`,
        ),
        'market',
      );
    } else if (kind?.startsWith('insurance')) {
      mark(root.querySelector<HTMLElement>('[data-mn-insurance]'), kind);
    }
  }
  const dispose = () => {
    animations.forEach((animation) => animation.cancel());
    particles.forEach((particle) => particle.remove());
    marked.forEach((previous, element) => {
      if (previous === null) element.removeAttribute('data-mn-local-effect');
      else element.setAttribute('data-mn-local-effect', previous);
    });
  };
  const hide = () => {
    if (document.hidden) dispose();
  };
  document.addEventListener('visibilitychange', hide);
  return () => {
    document.removeEventListener('visibilitychange', hide);
    dispose();
  };
}

// The system preference can change between the first render and subscription.
// Read the same live query again before starting a saved voyage.
function motionPreference() {
  const query =
    typeof matchMedia === 'undefined'
      ? null
      : matchMedia('(prefers-reduced-motion: reduce)');
  return {
    read: () => query?.matches ?? false,
    subscribe(listener: () => void) {
      query?.addEventListener('change', listener);
      return () => query?.removeEventListener('change', listener);
    },
  };
}

export function ManilaEffects({ session }: { session: GameHost }) {
  const { view, feedback, motion, connected, role } = session;
  const game = view?.gameView as ManilaView | null;
  const player = role === 'player';
  const [enabled, setEnabled] = useSoundPreference();
  const [unlocked, setUnlocked] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [preference] = useState(motionPreference);
  const reduced = useSyncExternalStore(
    preference.subscribe,
    preference.read,
    () => false,
  );
  const canPlay = useAudioOutput();
  const disabled =
    !connected ||
    !view ||
    view.paused ||
    !!view.botError ||
    view.playMode === 'test';
  const fresh =
    !!feedback &&
    feedback.instanceId === view?.instanceId &&
    feedback.branch === view.branch &&
    feedback.revision === view.revision;
  const active = !disabled && fresh && motion.length > 0;
  const control = useRef<HTMLButtonElement | null>(null);
  const activeLegs = useVoyageMotion(session, control, reduced, disabled);
  const media = useRef<HTMLAudioElement | null>(null);
  const seen = useRef(new SavedFeedback(feedback));
  const generation = useRef(0);
  useEffect(() => {
    const audio = new Audio();
    const untrackVolume = trackPlaybackVolume(audio);
    audio.preload = 'none';
    media.current = audio;
    const unsubscribeSound = subscribeSoundPreference((audible) => {
      if (!audible) {
        generation.current++;
        audio.pause();
      }
    });
    const hide = () => {
      if (document.hidden) {
        generation.current++;
        audio.pause();
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      untrackVolume();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- Invalidate asynchronous sound claims on unmount.
      generation.current++;
      unsubscribeSound();
      document.removeEventListener('visibilitychange', hide);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      media.current = null;
    };
  }, []);
  useEffect(() => {
    generation.current++;
    media.current?.pause();
  }, [
    feedback?.instanceId,
    feedback?.branch,
    feedback?.revision,
    view?.revision,
    disabled,
    canPlay,
  ]);
  useEffect(() => {
    if (!enabled) {
      generation.current++;
      media.current?.pause();
    }
  }, [enabled]);
  useEffect(() => {
    if (!seen.current.accept(feedback)) return;
    if (
      !active ||
      !enabled ||
      !canPlay ||
      document.hidden ||
      (player && !unlocked)
    )
      return;
    const cue = cueFor(motion);
    if (!cue || !feedback) return;
    const permit = ++generation.current;
    const play = () => {
      if (permit !== generation.current || document.hidden) return;
      void Promise.resolve(
        player ? true : claimAudioEvent(feedbackKey(feedback)),
      )
        .then((accepted) => {
          const audio = media.current;
          if (
            !accepted ||
            permit !== generation.current ||
            !audio ||
            document.hidden
          )
            return;
          audio.pause();
          const landing = landingAfterRoll(motion);
          // The docking mix includes the dice. Starting it on dice.onended
          // would repeat the roll and shift the contact behind the hull.
          const track = landing === 'dock' ? 'dock' : cue;
          audio.onended =
            landing === 'repair'
              ? () => {
                  audio.onended = null;
                  if (
                    permit !== generation.current ||
                    document.hidden ||
                    media.current !== audio
                  )
                    return;
                  audio.src = sources[landing];
                  audio.playbackRate = 1;
                  setPlaybackVolume(audio, 0.36);
                  void audio.play().catch(() => {
                    if (permit === generation.current) setBlocked(true);
                  });
                }
              : null;
          audio.src = sources[track];
          audio.playbackRate =
            track === 'dock' || track === 'yard-result'
              ? landingRate(activeLegs.current, motion, track)
              : 1;
          // Pilot moves without a roll skip the embedded 526 ms dice intro.
          if (track === 'dock' && landing !== 'dock') audio.currentTime = 0.54;
          setPlaybackVolume(
            audio,
            cue === 'wood'
              ? 0.3
              : cue === 'coin' || cue === 'water'
                ? 0.39
                : cue === 'celebration'
                  ? 0.55
                  : 0.49,
          );
          audio.muted = false;
          void audio.play().then(
            () => {
              if (permit === generation.current) setBlocked(false);
            },
            () => {
              if (permit === generation.current) setBlocked(true);
            },
          );
        })
        .catch(() => undefined);
    };
    // Allow a directly following roll or settlement to take priority over an
    // isolated placement. The revision gate also invalidates a pending claim.
    if (cue === 'wood') window.setTimeout(play, 85);
    else play();
  }, [
    feedback,
    active,
    enabled,
    canPlay,
    player,
    unlocked,
    motion,
    activeLegs,
  ]);
  useEffect(() => {
    if (!active || document.hidden) return;
    const root = control.current?.closest('.mn-screen');
    if (!root) return;
    const release = localPresentation(root, motion, game, reduced);
    if (reduced) return release;
    const animations: Animation[] = [];
    const coins: HTMLElement[] = [];
    if (
      motion.includes('manila:result') ||
      motion.includes('manila:insurance-income') ||
      motion.includes('manila:insurance-pay')
    ) {
      const insuranceIncome = motion.includes('manila:insurance-income');
      const insurancePay = motion.includes('manila:insurance-pay');
      const seat =
        insuranceIncome || insurancePay
          ? game?.spaces.find((space) => space.kind === 'insurance')?.occupant
          : game?.seatOrder.find((id) => (game.result?.income[id] ?? 0) > 0);
      const owner = seat
        ? (root.querySelector(`[data-mn-wallet="${CSS.escape(seat)}"]`) ??
          root.querySelector(`[data-mn-player="${CSS.escape(seat)}"]`))
        : null;
      const from = insurancePay
        ? owner
        : root.querySelector(
            insuranceIncome ? '[data-mn-insurance]' : '.mn-harbor',
          );
      const to = insurancePay
        ? root.querySelector('.mn-dock-group:nth-child(2)')
        : owner;
      if (from && to) {
        const start = from.getBoundingClientRect(),
          end = to.getBoundingClientRect();
        for (let i = 0; i < 5; i++) {
          const coin = document.createElement('i');
          coin.className = 'mn-fx-coin';
          coin.style.left = `${start.left + start.width / 2}px`;
          coin.style.top = `${Math.max(0, Math.min(innerHeight, start.top + start.height / 2))}px`;
          document.body.appendChild(coin);
          coins.push(coin);
          if (coin.animate)
            animations.push(
              coin.animate(
                [
                  { transform: 'translate(-50%, -50%) scale(.5)', opacity: 0 },
                  { offset: 0.2, opacity: 1 },
                  {
                    transform: `translate(${end.left + end.width / 2 - start.left - start.width / 2}px, ${end.top + end.height / 2 - Math.max(0, Math.min(innerHeight, start.top + start.height / 2))}px) scale(.8)`,
                    opacity: 0,
                  },
                ],
                {
                  duration: 680,
                  delay: i * 65,
                  easing: 'cubic-bezier(.2,.65,.45,1)',
                  fill: 'both',
                },
              ),
            );
        }
      }
    }
    return () => {
      release();
      animations.forEach((animation) => animation.cancel());
      coins.forEach((coin) => coin.remove());
    };
  }, [active, motion, reduced, view?.revision, game]);
  const has = (kind: string) =>
    motion.some(
      (value) =>
        value === `manila:${kind}` || value.startsWith(`manila:${kind}:`),
    );
  const scene = !active
    ? null
    : has('ended')
      ? 'ended'
      : has('plunder')
        ? 'pirate'
        : has('setup') || has('voyage')
          ? 'voyage'
          : has('auction')
            ? 'auction'
            : has('result')
              ? 'result'
              : null;
  const title =
    scene === 'ended'
      ? '最终财富揭晓'
      : scene === 'pirate'
        ? '海盗掠夺'
        : scene === 'auction'
          ? '港务长就任'
          : scene === 'result'
            ? '航次结算'
            : '扬帆启航';
  const audible = enabled && !disabled && !blocked && (!player || unlocked);
  const label = disabled
    ? '测试或暂停中，提示音关闭'
    : blocked || (player && enabled && !unlocked)
      ? '点击启用提示音'
      : enabled
        ? '提示音已开启，点击静音'
        : '提示音已静音，点击开启';
  const unlock = () => {
    const audio = media.current;
    if (!audio) return;
    const permit = ++generation.current;
    // Silent media unlock consumes no old game event and emits no test sound.
    audio.pause();
    audio.src = wood;
    audio.muted = true;
    void audio.play().then(
      () => {
        if (permit !== generation.current || media.current !== audio) return;
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
        setUnlocked(true);
        setBlocked(false);
      },
      () => {
        if (permit === generation.current) {
          audio.muted = false;
          setBlocked(true);
        }
      },
    );
  };
  useTurnPromptOutput(
    player && unlocked && enabled && !disabled && !blocked && canPlay,
    () => media.current,
  );
  useSoundActivation(() => {
    if (!disabled && canPlay) unlock();
  });
  return (
    <>
      <button
        ref={control}
        type="button"
        className="mn-audio-control mn-copper-button mn-toolbar-icon"
        data-manila-sound
        aria-label={label}
        title={label}
        aria-pressed={audible}
        disabled={disabled}
        onClick={() => {
          if (enabled && (blocked || (player && !unlocked))) {
            unlock();
            return;
          }
          const next = !enabled;
          setEnabled(next);
        }}
      >
        <SoundIcon enabled={audible} />
      </button>
      {scene &&
        !(player && reduced && scene === 'result') &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`mn-fx mn-fx--${scene}${reduced ? ' mn-fx--reduced' : ''}`}
            data-manila-scene={scene}
            aria-hidden="true"
            key={`${feedbackKey(feedback)}:${scene}`}
          >
            <div className="mn-fx__rays" />
            <div className="mn-fx__fleet">
              {[0, 1, 2].map((index) => (
                <img
                  key={index}
                  src={boatImage}
                  alt=""
                  style={{ '--fleet-index': index } as React.CSSProperties}
                />
              ))}
            </div>
            <div className="mn-fx__seal">
              <span>
                {scene === 'pirate' ? '⚑' : scene === 'ended' ? '✦' : '⚓'}
              </span>
              <strong>{title}</strong>
              <p>
                {scene === 'ended' && game ? (
                  game.winners
                    .map(
                      (seat) =>
                        view?.seats.find((entry) => entry.id === seat)?.name ??
                        '商人',
                    )
                    .join('、')
                ) : scene === 'result' && game?.result ? (
                  <>
                    <span className="mn-scene-fact">
                      {game.result.port.length} 船靠港
                    </span>{' '}
                    <span className="mn-scene-fact">
                      {game.result.shipyard.length} 船入坞
                    </span>
                  </>
                ) : scene === 'pirate' && game ? (
                  game.boats
                    .filter((b) => has('plunder:' + b.cargo))
                    .map((b) => (
                      <span key={b.cargo} className="mn-scene-fact">
                        {cargoNames[b.cargo]} · 原船员无分红
                      </span>
                    ))
                ) : scene === 'auction' && game ? (
                  view?.seats.find((s) => s.id === game.harborMaster)?.name
                ) : scene === 'voyage' && game ? (
                  `第 ${game.voyage} 航次`
                ) : null}
              </p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
