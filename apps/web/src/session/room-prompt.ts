import type { RoomView } from '@tablemax/protocol';
import { availableBotDifficulties } from '../content/bot-difficulty';

export function canStartTable(view: RoomView) {
  const { game, seats } = view;
  const levels = availableBotDifficulties(game);
  return (
    view.status === 'lobby' &&
    view.capabilities.control &&
    !!game &&
    seats.length >= game.min &&
    seats.every(
      (seat) =>
        seat.ready &&
        (seat.controller !== 'bot' ||
          levels.includes(seat.botDifficulty ?? 'default')),
    )
  );
}

/** Called for a live saved projection, never a command or recovery snapshot. */
export function roomPrompt(
  previous: RoomView | null,
  next: RoomView,
  ordinaryTurn?: (game: unknown, seat: string) => boolean,
) {
  if (
    !previous ||
    !next.game ||
    previous.game?.id !== next.game.id ||
    previous.instanceId !== next.instanceId ||
    previous.branch !== next.branch ||
    previous.self.role !== next.self.role ||
    previous.self.seatId !== next.self.seatId ||
    previous.revision >= next.revision ||
    next.paused ||
    previous.paused ||
    previous.playMode !== 'play' ||
    next.playMode !== 'play'
  )
    return null;
  if (
    next.self.role === 'host' &&
    previous.status === 'lobby' &&
    next.capabilities.control
  ) {
    if (next.status === 'playing' && next.gameView) return 'started';
    if (!canStartTable(previous) && canStartTable(next)) return 'ready';
  }
  const seat = next.self.seatId;
  if (
    next.self.role !== 'player' ||
    !seat ||
    next.status !== 'playing' ||
    previous.status !== 'playing' ||
    !next.decisionId ||
    previous.decisionId === next.decisionId ||
    previous.actions.length ||
    !next.actions.length ||
    !next.gameView ||
    !next.seats.some((s) => s.id === seat && s.controller === 'human') ||
    !ordinaryTurn?.(next.gameView, seat)
  )
    return null;
  return 'turn';
}
