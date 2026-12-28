import { teamCount, victory, type Council } from './council';
export function Seal({ t, id }: { t: Council; id: string }) {
  const src = t.portrait(id);
  return (
    <i
      className="avl-seal"
      data-table-hint={t.who(id)}
      role="img"
      aria-label={t.who(id)}
    >
      {src && <img alt="" src={src} />}
      {t.number(id)}
    </i>
  );
}
export function Company({ t, ids }: { t: Council; ids: string[] }) {
  return (
    <i className="avl-company">
      {ids.map((id) => (
        <Seal key={id} t={t} id={id} />
      ))}
    </i>
  );
}
export function Account({ t }: { t: Council }) {
  const { g, last, result } = t;
  if (g.winReason)
    return (
      <>
        {g.assassinationTarget && (
          <>
            <Seal t={t} id={g.assassin!} /> 刺杀{' '}
            <Seal t={t} id={g.assassinationTarget} />{' '}
          </>
        )}
        {victory[g.winReason]}
      </>
    );
  if (g.phase === 'discussion')
    return (
      <>
        队长 <Seal t={t} id={g.leader} /> 最后发言
      </>
    );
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
export function Headline({ t }: { t: Council }) {
  const { g, size } = t;
  switch (g.phase) {
    case 'reveal':
      return '确认身份 ' + g.submittedSeats.length + '/' + g.seatOrder.length;
    case 'team':
      return (
        <>
          <Seal t={t} id={g.leader} />{' '}
          {t.me === g.leader ? '你是队长' : '任队长'} 选 {size} 人
        </>
      );
    case 'discussion':
      return (
        <>
          <Seal t={t} id={t.actor!} />{' '}
          {t.me === t.actor ? '轮到你发言' : '发言'}{' '}
          {g.discussion!.completed.length + 1}/{g.seatOrder.length}
        </>
      );
    case 'vote':
      return '队伍表决 ' + g.submittedSeats.length + '/' + g.seatOrder.length;
    case 'quest':
      return '匿名交牌 ' + g.submittedSeats.length + '/' + size;
    case 'assassinate':
      return (
        <>
          <Seal t={t} id={g.assassin!} />{' '}
          {g.assassin === t.me ? '你是刺客' : '刺客'} 指认梅林
        </>
      );
    case 'ended':
      return g.winner === 'good' ? '亚瑟阵营获胜' : '莫德雷德阵营获胜';
  }
}
