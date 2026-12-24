import type { GameHost } from '@tablemax/web-host';
import type { AvalonView } from '../types';

export type AvalonCue =
  | 'pledge'
  | 'team'
  | 'ballot'
  | 'approved'
  | 'rejected'
  | 'quest-success'
  | 'quest-fail'
  | 'assassination'
  | 'good-win'
  | 'evil-win';
export type Feedback = NonNullable<GameHost['feedback']>;
export function councilResult(cue: AvalonCue | null, game: AvalonView | null) {
  if (cue === 'approved' || cue === 'rejected') {
    const ballots = game?.history.at(-1)?.votes;
    if (!ballots || Object.keys(ballots).length !== game?.seatOrder.length)
      return '';
    const approvals = Object.values(ballots).filter(
      (v) => v === 'approve',
    ).length;
    return `赞成 ${approvals}\u3000反对 ${game.seatOrder.length - approvals}`;
  }
  if (cue === 'quest-success' || cue === 'quest-fail') {
    const quest = game?.quests.at(-1);
    if (quest)
      return `第 ${quest.questNumber} 次远征\u3000失败牌 ${quest.failCount} / ${quest.team.length}`;
  }
  return '';
}

export function avalonFeedbackKey(feedback: Feedback | null) {
  return feedback
    ? `avalon:${feedback.instanceId}:${feedback.branch}:${feedback.revision}`
    : '';
}

/** Only the newly saved public event determines the performance. */
export function avalonCue(
  feedback: Feedback | null,
  game: AvalonView | null,
): AvalonCue | null {
  if (!feedback?.events.length || !game?.latest) return null;
  if (game.latest.verb === 'assassination') return 'assassination';
  if (game.phase === 'ended')
    return game.winner === 'good' ? 'good-win' : 'evil-win';
  switch (game.latest.verb) {
    case 'acknowledge':
      return 'pledge';
    case 'propose-team':
      return 'team';
    case 'vote-submitted':
    case 'quest-submitted':
      return 'ballot';
    case 'team-approved':
      return 'approved';
    case 'team-rejected':
      return 'rejected';
    case 'quest-success':
      return 'quest-success';
    case 'quest-fail':
      return 'quest-fail';
    case 'assassination':
      return 'assassination';
    default:
      return null;
  }
}

/** Only fully public council outcomes can replace the ordinary feedback. */
export function councilAudioCue(feedback: Feedback, game: AvalonView) {
  const cue = avalonCue(feedback, game);
  if (!feedback.events.length) return null;
  if (
    game.phase === 'vote' &&
    (game.latest?.verb === 'finish-discussion' ||
      game.latest?.verb === 'skip-discussion')
  )
    return 'vote-open';
  if (cue === 'rejected' && game.rejectedTeams === 4) return 'last-rejection';
  if (cue === 'quest-success' && game.phase === 'assassinate') return 'finale';
  return cue;
}

/** Muted, hidden and disabled feedback is consumed too, so it cannot replay. */
export class AvalonSavedFeedback {
  private readonly seen = new Set<string>();
  constructor(initial: Feedback | null) {
    const key = avalonFeedbackKey(initial);
    if (key) this.seen.add(key);
  }
  accept(feedback: Feedback | null) {
    return this.acceptKey(avalonFeedbackKey(feedback));
  }
  acceptKey(key: string) {
    if (!key || this.seen.has(key)) return false;
    this.seen.add(key);
    if (this.seen.size > 40) this.seen.delete(this.seen.values().next().value!);
    return true;
  }
}
