import { setPlaybackVolume, trackPlaybackVolume } from '@tablemax/web-host';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import type { TableProps } from '@tablemax/web-host';
import type { Action, Card, UnoView } from '../types';
import { COLOR_LABELS } from '../data/catalog';
import type { Cue } from './circuit';
import { anchorRivals, transfer, type HandSnapshot } from './travel';
import { cardHint } from './layout';

const sounds = import.meta.glob<string>(
  '../../../assets/games/uno/audio/{accept-four-v2,catch-uno-v2,challenge-failure-v2,challenge-success-v2,draw-four-v2,draw-two-v2,draw-v2,match-end,next-round,place-v2,reverse-v2,skip-v2,stack,uno-v2,wild-v2,win-v2}.flac',
  { query: '?url', eager: true, import: 'default' },
);
export const describe = (c: Card) =>
  (c.color ? COLOR_LABELS[c.color] + '色' : '') + cardHint(c);
export const slotKey = (p: TableProps) =>
  [p.view.instanceId, p.view.branch, p.view.self.role, p.view.self.seatId].join(
    '-',
  );
export const scopeKey = (p: TableProps) =>
  [slotKey(p), p.view.revision, p.view.decisionId].join('/');
export function decisions(p: TableProps) {
  const { view } = p;
  const g = view.gameView as UnoView;
  const self = g.self,
    me = self?.seatId ?? null;
  const actions = view.actions as Action[];
  const myTurn = g.phase === 'playing' && g.turnSeat === me && !!self;
  const raced = g.unoWindow;
  const labels = g.seatOrder.map(
    (id) => view.seats.find((s) => s.id === id)?.name ?? '',
  );
  const plays = actions.filter(
    (a): a is Extract<Action, { type: 'play' }> => a.type === 'play',
  );
  const find = (type: Action['type']) => actions.find((a) => a.type === type);
  const nextRound = view.lifecycleActions.find(
    (a) => (a as Action).type === 'next-round',
  ) as Action | undefined;
  const cost = g.drawPenalty?.count ?? (g.drawFour ? 4 : 0);
  const name = (id: string | null) =>
    id === me && me ? '你' : id ? (labels[g.seatOrder.indexOf(id)] ?? '') : '';
  const latest = g.latest;
  const raw =
    latest?.text.replace(
      /座位\s*(\d+)/g,
      (_, n: string) => labels[Number(n) - 1] ?? '',
    ) ?? '';
  const who = name(g.turnSeat);
  const instruction =
    g.stage === 'choose-color'
      ? '选开局颜色'
      : g.stage === 'draw-four'
        ? '决定是否质疑'
        : g.stage === 'draw-penalty'
          ? '处理补牌'
          : undefined;
  const status =
    g.phase !== 'playing'
      ? g.phase === 'ended'
        ? '整场结束'
        : '本局计分'
      : myTurn && !instruction
        ? g.stage === 'drawn'
          ? '刚摸到的牌可打'
          : '轮到你'
        : who + (instruction ?? '行动中');
  return {
    g,
    me,
    self,
    actions,
    labels,
    plays,
    myTurn,
    drawOnly: myTurn && !plays.length && !!find('draw'),
    // Stacked +2 with no reply is a forced draw too, but its legal target
    // is the penalty button. Never steer a player away from a +4 challenge.
    penaltyOnly: myTurn && !plays.length && !!find('accept-draw-penalty'),
    raced,
    cost,
    find,
    nextRound,
    name,
    portrait: (id: string) => {
      const s = view.seats.find((seat) => seat.id === id);
      return s && p.avatarFor?.(s.avatarId);
    },
    latest,
    raw,
    instruction: instruction ?? '行动中',
    status,
  };
}
export type Position = ReturnType<typeof decisions>;

function soundOf(cue: Cue) {
  const { game: g, previous } = cue;
  if (g.phase === 'ended') return 'match-end';
  if (g.phase === 'round-result') return 'win-v2';
  if (previous.roundNumber !== g.roundNumber) return 'next-round';
  const l = g.latest;
  switch (l?.verb) {
    case 'play': {
      const kind = l.card?.kind;
      if (g.drawPenalty && previous.drawPenalty) return 'stack';
      switch (kind) {
        case 'reverse':
          return 'reverse-v2';
        case 'skip':
          return 'skip-v2';
        case 'draw-two':
          return 'draw-two-v2';
        case 'wild':
          return 'wild-v2';
        case 'wild-draw-four':
          return 'draw-four-v2';
        default:
          return 'place-v2';
      }
    }
    case 'declare-uno':
      return 'uno-v2';
    case 'catch-uno':
      return 'catch-uno-v2';
    case 'challenge-draw-four':
      return l.targets[0] === l.actor
        ? 'challenge-failure-v2'
        : 'challenge-success-v2';
    case 'accept-draw-four':
      return 'accept-four-v2';
    case 'choose-color':
      return 'wild-v2';
    case 'draw':
    case 'accept-draw-penalty':
      return 'draw-v2';
    default:
      return null;
  }
}

export function useCue(
  p: TableProps,
  g: UnoView,
  cards: Card[],
  dial: boolean,
  root: RefObject<HTMLElement | null>,
  blocked: boolean,
) {
  const { view } = p,
    key = slotKey(p) + '/' + (p.resync ?? 0);
  const before = useRef<
    | {
        key: string;
        revision: number;
        g: UnoView;
        paused: boolean;
        hand: HandSnapshot;
      }
    | undefined
  >(undefined);
  const [cue, store] = useState<Cue>();
  useLayoutEffect(() => {
    const old = before.current;
    before.current = {
      key,
      revision: view.revision,
      g,
      paused: view.paused,
      hand: { slots: cards.map((c) => c.id), dial },
    };
    if (old && old.key === key && view.revision === old.revision) return;
    if (
      !old ||
      old.key !== key ||
      view.revision !== old.revision + 1 ||
      view.paused ||
      old.paused ||
      document.hidden ||
      (old.g.roundNumber === g.roundNumber &&
        old.g.latest?.serial === g.latest?.serial)
    ) {
      store(undefined);
      return;
    }
    const travel = transfer(old.g, g, old.hand, cards);
    if (root.current) anchorRivals(travel, root.current, g);
    store({
      previous: old.g,
      game: g,
      at: performance.now(),
      travel,
      motion: !p.reducedMotion && !blocked,
    });
  }, [
    g,
    view.revision,
    view.paused,
    key,
    cards,
    dial,
    root,
    blocked,
    p.reducedMotion,
  ]);
  const [stopped, stop] = useState<number>();
  useLayoutEffect(() => {
    if (!cue?.motion) return;
    const cancel = () => stop(cue.at);
    if (blocked || p.reducedMotion) {
      cancel();
      return;
    }
    // A suspended, throttled or background tab must not revive a completed trip.
    let timer: number;
    const expire = () => {
      const left = 920 - (performance.now() - cue.at);
      if (left <= 0) cancel();
      else timer = window.setTimeout(expire, Math.max(50, left));
    };
    timer = window.setTimeout(expire, 920);
    const node = root.current;
    node?.addEventListener('pointerdown', cancel, true);
    node?.addEventListener('keydown', cancel, true);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      clearTimeout(timer);
      node?.removeEventListener('pointerdown', cancel, true);
      node?.removeEventListener('keydown', cancel, true);
      document.removeEventListener('visibilitychange', cancel);
    };
  }, [root, blocked, cue, p.reducedMotion]);
  const played = useRef<Cue | null>(null);
  useEffect(() => {
    if (!cue || cue === played.current) return;
    played.current = cue;
    const tone = soundOf(cue);
    if (p.muted || !tone || document.hidden) return;
    const path = sounds['../../../assets/games/uno/audio/' + tone + '.flac'];
    if (!path) return;
    const voice = new Audio(path);
    const routine = tone === 'place-v2' || tone === 'draw-v2';
    if (routine) voice.playbackRate = 1 + ((view.revision % 5) - 2) * 0.02;
    setPlaybackVolume(voice, routine ? 0.4 : 0.64);
    const untrack = trackPlaybackVolume(voice);
    void voice.play().catch(() => {});
    const mute = () => {
      if (document.hidden) voice.pause();
    };
    document.addEventListener('visibilitychange', mute);
    return () => {
      document.removeEventListener('visibilitychange', mute);
      untrack();
      voice.pause();
    };
  }, [p.muted, cue]);
  return !p.reducedMotion &&
    !blocked &&
    cue?.motion &&
    stopped !== cue.at &&
    g.latest?.serial === cue.game.latest?.serial &&
    g.roundNumber === cue.game.roundNumber
    ? cue
    : null;
}

/** The eligibility delay is sent by the server and changes after pause/resume.
 * A local clock may disable a control. It can never authorize an early catch. */
export function useCatchWait(p: TableProps) {
  const time = p.view.actionTiming?.find((t) => t.actionType === 'catch-uno');
  const [clock, update] = useState(0);
  const measured = useRef({ stamp: 0, at: 0 });
  useLayoutEffect(() => {
    if (!time) return;
    const at = performance.now();
    measured.current = { stamp: time.serverTime, at };
    update(at);
    if (!time.running || time.remainingMs <= 0) return;
    const timer = window.setInterval(() => {
      const now = performance.now();
      update(now);
      if (now - at >= time.remainingMs) clearInterval(timer);
    }, 45);
    return () => clearInterval(timer);
  }, [time]);
  if (!time) return 0;
  return Math.max(
    0,
    time.remainingMs -
      (time.running && measured.current.stamp === time.serverTime
        ? Math.max(0, clock - measured.current.at)
        : 0),
  );
}
