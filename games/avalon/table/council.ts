import type { TableProps } from '@tablemax/web-host';
import type { Action, AvalonView, ProposalResult, Role } from '../types';
import { ROLE_NAMES } from '../config';
import { alignment as faction } from '../rules/state';

export type Room = Pick<
  TableProps['view'],
  | 'gameView'
  | 'self'
  | 'decisionId'
  | 'actions'
  | 'status'
  | 'lifecycleActions'
  | 'instanceId'
  | 'selectionToken'
  | 'branch'
  | 'seats'
>;
export function council(view: Room, avatarFor?: TableProps['avatarFor']) {
  const projected = view.gameView as AvalonView;
  const self =
    view.self.role === 'player' && view.self.seatId === projected.self?.seatId
      ? projected.self
      : null;
  const g = self === projected.self ? projected : { ...projected, self: null };
  const me = self?.seatId;
  const actions = (
    self && view.decisionId && view.status === 'playing' ? view.actions : []
  ) as Action[];
  const skip =
    view.self.role === 'host' && g.phase === 'discussion'
      ? (view.lifecycleActions as Action[]).find(
          (a) =>
            a.type === 'skip-discussion' && a.target === g.discussion?.current,
        )
      : undefined;
  const groups = actions.filter((a) => a.type === 'propose-team');
  const targets = actions.filter((a) => a.type === 'assassinate');
  const number = (id: string) => g.seatOrder.indexOf(id) + 1;
  const seat = (id: string) => view.seats.find((s) => s.id === id)!;
  const who = (id: string) => number(id) + ' 席 ' + seat(id).name;
  const ids = (seats: string[]) => seats.map(number).join('、');
  const instance = JSON.stringify([
    view.instanceId,
    view.branch,
    view.self.role,
    me,
  ]);
  const scope = JSON.stringify([
    instance,
    view.decisionId,
    view.selectionToken,
    g.phase,
    g.proposalNumber,
    g.questNumber,
  ]);
  const size = g.questSizes[g.questNumber - 1]!;
  const needed = g.questFailThresholds[g.questNumber - 1]!;
  const last = g.history.at(-1);
  const visibleVote =
    last &&
    (g.phase === 'quest' ||
      (g.phase === 'team' && !last.approved) ||
      g.winReason === 'five-rejections')
      ? last
      : null;
  const result = g.quests.at(-1);
  const passing = Math.floor(g.seatOrder.length / 2) + 1;
  const actor =
    g.phase === 'team'
      ? g.leader
      : g.phase === 'discussion'
        ? g.discussion?.current
        : g.phase === 'assassinate'
          ? g.assassin
          : null;
  const selecting = groups.length > 0 || targets.length > 0;
  const canPick = (id: string, picks: string[]) =>
    targets.some((a) => a.target === id) ||
    groups.some(
      (a) => a.team.includes(id) && picks.every((p) => a.team.includes(p)),
    );
  function pick(id: string, picks: string[]) {
    if (picks.includes(id)) return picks.filter((p) => p !== id);
    if (!canPick(id, picks)) return picks;
    if (targets.length) return [id];
    return g.seatOrder.filter((p) => p === id || picks.includes(p));
  }
  function confirm(picks: string[]) {
    return (
      groups.find(
        (a) =>
          a.team.length === picks.length &&
          a.team.every((p) => picks.includes(p)),
      ) ?? targets.find((a) => picks.length === 1 && a.target === picks[0])
    );
  }
  return {
    g,
    self,
    me,
    actions,
    skip,
    groups,
    targets,
    number,
    seat,
    portrait: (id: string) => avatarFor?.(seat(id).avatarId),
    who,
    ids,
    instance,
    scope,
    size,
    needed,
    last,
    visibleVote,
    result,
    passing,
    actor,
    selecting,
    canPick,
    pick,
    confirm,
  };
}
export type Council = ReturnType<typeof council>;
export function teamCount(last: ProposalResult) {
  const votes = Object.values(last.votes);
  const yes = votes.filter((v) => v === 'approve').length;
  return yes + ' 赞成 ' + (votes.length - yes) + ' 反对';
}
export const victory = {
  'three-failures': '三次任务失败',
  'five-rejections': '同一任务连续五队被否决',
  'merlin-assassinated': '刺中梅林',
  'merlin-survived': '梅林幸存',
};
export const alignment = (role: Role) =>
  faction(role) === 'good' ? '亚瑟' : '莫德雷德';
export function account(t: Council) {
  const { g, last, result, number } = t;
  if (g.winReason)
    return (
      (g.assassinationTarget
        ? number(g.assassin!) +
          ' 席刺杀 ' +
          number(g.assassinationTarget) +
          ' 席 '
        : '') + victory[g.winReason]
    );
  if (g.phase === 'discussion')
    return '队长 ' + number(g.leader) + ' 席最后发言';
  if (g.phase === 'quest' && last) return teamCount(last) + ' 通过';
  if (g.phase === 'vote') return '全员密投 至少 ' + t.passing + ' 票赞成';
  if (g.phase === 'team' && last && !last.approved)
    return '上队被否决 ' + teamCount(last);
  if (result)
    return (
      '任务 ' +
      result.questNumber +
      (result.succeeded ? ' 成功' : ' 失败') +
      ' ' +
      result.failCount +
      ' 张失败牌'
    );
  return (
    '亚瑟 ' +
    (g.seatOrder.length - g.evilCount) +
    ' 人 莫德雷德 ' +
    g.evilCount +
    ' 人'
  );
}
export function headline(t: Council) {
  const { g, number, size } = t;
  switch (g.phase) {
    case 'reveal':
      return '确认身份 ' + g.submittedSeats.length + '/' + g.seatOrder.length;
    case 'team':
      return (
        (t.me === g.leader ? '你是队长' : number(g.leader) + ' 席任队长') +
        ' 选 ' +
        size +
        ' 人'
      );
    case 'discussion':
      return (
        (t.me === t.actor ? '轮到你' : number(t.actor!) + ' 席') +
        '发言 ' +
        (g.discussion!.completed.length + 1) +
        '/' +
        g.seatOrder.length
      );
    case 'vote':
      return '队伍表决 ' + g.submittedSeats.length + '/' + g.seatOrder.length;
    case 'quest':
      return '匿名交牌 ' + g.submittedSeats.length + '/' + size;
    case 'assassinate':
      return (
        (g.assassin === t.me ? '你是刺客' : number(g.assassin!) + ' 席刺客') +
        ' 指认梅林'
      );
    case 'ended':
      return g.winner === 'good' ? '亚瑟阵营获胜' : '莫德雷德阵营获胜';
  }
}
export function standing(t: Council, id: string, selected: boolean) {
  const { g, actor } = t;
  const sent = g.submittedSeats.includes(id);
  if (g.phase === 'ended') return ROLE_NAMES[g.revealedRoles![id]!];
  if (g.phase === 'reveal') return sent ? '已确认' : '待确认';
  if (g.phase === 'discussion') {
    if (actor === id) return '发言中';
    if (g.discussion?.skipped.includes(id)) return '已跳过';
    if (g.discussion?.completed.includes(id)) return '已发言';
    return '待发言';
  }
  if (g.phase === 'vote') return sent ? '已投' : '待投';
  if (g.phase === 'quest')
    return g.team.includes(id) ? (sent ? '已交牌' : '待交牌') : '留守';
  if (g.phase === 'assassinate')
    return id === actor
      ? '刺客'
      : selected
        ? '目标'
        : t.targets.length && !t.canPick(id, [])
          ? '不可选'
          : '';
  if (selected) return '已预选';
  if (g.phase === 'team' && id === g.leader) return '组队中';
  return '';
}

export type Stamp = { instance: string; resync: number; serial: number };
export function savedCue(prev: Stamp, now: Stamp, g: AvalonView) {
  if (
    now.instance !== prev.instance ||
    now.resync !== prev.resync ||
    now.serial !== prev.serial + 1 ||
    !g.latest
  )
    return;
  switch (g.latest.verb) {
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
      return g.rejectedTeams === 4 ? 'warning' : 'rejected';
    case 'finish-discussion':
    case 'skip-discussion':
      return g.phase === 'vote' ? 'vote' : undefined;
    case 'quest-success':
    case 'quest-fail':
      return g.winner
        ? 'evil'
        : g.phase === 'assassinate'
          ? 'finale'
          : g.latest.verb;
    case 'game-ended':
      return 'evil';
    case 'assassination':
      return g.winner === 'good' ? 'survived' : 'slain';
  }
}

type SavedSound = NonNullable<ReturnType<typeof savedCue>>;
/** Keep the quest result audible even when the action opens a finale. */
export function eventSounds(
  cue: SavedSound,
  game: AvalonView,
): [SavedSound, SavedSound?] {
  const result = game.latest?.verb;
  if (
    (result === 'quest-success' || result === 'quest-fail') &&
    (cue === 'finale' || cue === 'evil')
  )
    return [result, cue];
  return [cue];
}
