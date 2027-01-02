import { TableValue, PlayerMark } from '@tablemax/web-host';
import { teamCount, victory, type Council } from './council';
export function Seal({ t, id }: { t: Council; id: string }) {
  return (
    <PlayerMark
      className="avl-seal"
      name={t.seat(id).name}
      number={t.number(id)}
      image={t.portrait(id)}
      tint="#922c37"
    />
  );
}
export function Mission({ n }: { n: number }) {
  return (
    <i className="avl-emblem" aria-label={'任务 ' + n}>
      {n}
    </i>
  );
}
export function Limit({ n }: { n: number }) {
  return (
    <>
      <i className="avl-fails" data-double={n === 2}>
        {n}
      </i>{' '}
      张即败
    </>
  );
}
export function Votes({ q }: { q: Parameters<typeof teamCount>[0] }) {
  const votes = Object.values(q.votes),
    yes = votes.filter((v) => v === 'approve').length;
  return (
    <span className="avl-votes" aria-label={teamCount(q)}>
      <i>✓ {yes}</i> 赞成 <i>× {votes.length - yes}</i> 反对
    </span>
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
  if (g.phase === 'quest' && last)
    return (
      <>
        <Votes q={last} /> 通过
      </>
    );
  if (g.phase === 'vote')
    return (
      <>
        全员密投 至少 <bdi data-table-cue="value">{t.passing} 票</bdi>赞成
      </>
    );
  if (g.phase === 'team' && last && !last.approved)
    return (
      <>
        上队被否决 <Votes q={last} />
      </>
    );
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
      return (
        <>
          确认身份{' '}
          <bdi data-table-cue="value">
            {g.submittedSeats.length}/{g.seatOrder.length}
          </bdi>
        </>
      );
    case 'team':
      return (
        <>
          <Seal t={t} id={g.leader} />{' '}
          {t.me === g.leader ? '你是队长' : '任队长'} 选{' '}
          <TableValue kind="people">{size}</TableValue>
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
      return (
        <>
          队伍表决{' '}
          <bdi data-table-cue="value">
            {g.submittedSeats.length}/{g.seatOrder.length}
          </bdi>
        </>
      );
    case 'quest':
      return (
        <>
          匿名交牌{' '}
          <bdi data-table-cue="value">
            {g.submittedSeats.length}/{size}
          </bdi>
        </>
      );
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
