import type { GuideChapter } from '@tablemax/web-host';
import { ROLE_NAMES, PLAYER_SETUPS } from '../config';
import example0 from '../../../assets/games/avalon/rules/play-examples/team.jpg?url';
import example1 from '../../../assets/games/avalon/rules/play-examples/vote.jpg?url';
import './guide.css';
export const terms = {
  merlin: (
    <span data-rule-object="avalon:merlin" data-symbol="✦">
      {ROLE_NAMES.merlin}
    </span>
  ),
  percival: (
    <span data-rule-object="avalon:percival" data-symbol="◇">
      {ROLE_NAMES.percival}
    </span>
  ),
  servant: (
    <span data-rule-object="avalon:servant" data-symbol="♜">
      {ROLE_NAMES.servant}
    </span>
  ),
  morgana: (
    <span data-rule-object="avalon:morgana" data-symbol="♦">
      {ROLE_NAMES.morgana}
    </span>
  ),
  assassin: (
    <span data-rule-object="avalon:assassin" data-symbol="†">
      {ROLE_NAMES.assassin}
    </span>
  ),
  mordred: (
    <span data-rule-object="avalon:mordred" data-symbol="♛">
      {ROLE_NAMES.mordred}
    </span>
  ),
  oberon: (
    <span data-rule-object="avalon:oberon" data-symbol="♞">
      {ROLE_NAMES.oberon}
    </span>
  ),
  minion: (
    <span data-rule-object="avalon:minion" data-symbol="♟">
      {ROLE_NAMES.minion}
    </span>
  ),
};
const chapters: GuideChapter[] = [
  {
    label: '流程',
    title: '游戏流程',
    lead: (
      <>
        善良阵营要完成<b>三次</b>任务，并保护{terms.merlin}
        。邪恶阵营只要破坏<b>三次</b>任务、使同一任务的队伍<b>连续五次</b>
        被否决，或在最后刺中{terms.merlin}，便获胜。
      </>
    ),
    figure: {
      src: example0,
      alt: '队长 2 号提名 1 号和 2 号，由 1 号开始发言。',
      caption:
        '2 号队长提名 1 号和自己。发言从 1 号开始，接着是 7 号，最后轮到 2 号。',
      wide: true,
    },
    body: (
      <>
        <h4>游戏准备</h4>
        <p>
          每人秘密领取一张<b>身份牌</b>，查看自己能辨认的玩家。随机选出首任
          <dfn>队长</dfn>。所有人确认身份后，开始第一次任务。
        </p>
        <h4>任务流程</h4>
        <ol>
          <li>
            <b>提名</b>
            。队长按本次任务所需的人数选择队员，可以选自己。每人
            <mark>只能占一个名额</mark>。
          </li>
          <li>
            <b>讨论</b>
            。从队长逆时针方向的下一位开始，每人发言一次，<b>队长最后发言</b>。
          </li>
          <li>
            <b>表决</b>
            。全体玩家秘密投票。赞成票<b>超过半数</b>
            ，队伍出征。否则更换队长，重新提名和讨论。
          </li>
          <li>
            <b>出征</b>。只有队员提交任务牌。统计失败牌，判定任务成败。
          </li>
        </ol>
        <p>
          每次队伍被否决或任务结束，队长都交给下一号玩家。末号之后回到 1
          号。队伍被否决时，<mark>任务编号不变</mark>。
        </p>
        <p data-rule-block="note">
          TableMax
          采用轮流发言。发言后选择“发言完成”。只有电脑管理员可以跳过当前发言。
        </p>
      </>
    ),
  },
  {
    label: '身份配置',
    title: '身份配置',
    lead: (
      <>
        每局都有{terms.merlin}、{terms.percival}、{terms.morgana}和
        {terms.assassin}。其他身份按人数加入。
      </>
    ),
    body: (
      <>
        <h4>善良阵营</h4>
        <dl>
          <dt>{terms.merlin}</dt>
          <dd>
            知道除{terms.mordred}以外的邪恶玩家，包括{terms.oberon}
            ，但看不到他们各自的身份。
          </dd>
          <dt>{terms.percival}</dt>
          <dd>
            看到两名候选人，其中一人是{terms.merlin}，另一人是{terms.morgana}
            。两人的身份没有标明。
          </dd>
          <dt>{terms.servant}</dt>
          <dd>只知道自己的身份。</dd>
        </dl>
        <h4>邪恶阵营</h4>
        <p>除{terms.oberon}外，邪恶玩家互相认识。</p>
        <dl>
          <dt>{terms.morgana}</dt>
          <dd>
            与{terms.merlin}一起向{terms.percival}显现。
          </dd>
          <dt>{terms.assassin}</dt>
          <dd>
            累计<b>三次任务成功</b>后，指认{terms.merlin}。
          </dd>
          <dt>{terms.mordred}</dt>
          <dd>不会向{terms.merlin}显现，仍与其他知情的邪恶玩家相认。</dd>
          <dt>{terms.oberon}</dt>
          <dd>不认识其他邪恶玩家，他们也不认识{terms.oberon}。</dd>
          <dt>{terms.minion}</dt>
          <dd>与其他知情的邪恶玩家相认，没有额外行动。</dd>
        </dl>
        <h4>人数配置</h4>
        <p>
          下表列出 TableMax 各人数在四个固定身份之外增加的角色。忠臣指
          {terms.servant}。
        </p>
        <table>
          <thead>
            <tr>
              <th>人数</th>
              <th>善良</th>
              <th>邪恶</th>
              <th>忠臣</th>
              <th>额外邪恶角色</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(PLAYER_SETUPS).map(([n, v]) => (
              <tr key={n}>
                <th>{n}</th>
                <td>{v.servants + 2}</td>
                <td>{v.evil.length}</td>
                <td>{v.servants}</td>
                <td>
                  {v.evil.length === 2
                    ? '无'
                    : v.evil
                        .slice(2)
                        .map((role) => <span key={role}>{terms[role]}</span>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    ),
  },
  {
    label: '出征',
    title: '队伍表决与出征',
    lead: (
      <>队伍表决后公开每个人的选择。任务结束时，只公布失败牌张数和任务结果。</>
    ),
    figure: {
      src: example1,
      alt: '七人表决，3 号、5 号反对，其余赞成，开始匿名交牌。',
      caption:
        '3 号和 5 号投反对票。队伍以 5 票赞成通过，只有 1 号和 2 号交任务牌。',
      wide: true,
    },
    body: (
      <>
        <h4>队伍表决</h4>
        <p>
          包括队长在内，每人必须投赞成或反对票。提交后<mark>不能更改</mark>
          。所有人投完才一起揭票。
          <mark>平票视为否决</mark>。
        </p>
        <p>
          同一次任务连续五支队伍被否决，邪恶阵营立即获胜。队伍出征并结算后，连续否决次数归零。
        </p>
        <h4>任务牌</h4>
        <p>
          队员各交一张牌。善良玩家<b>只能交成功牌</b>
          ，邪恶玩家可以交成功牌或失败牌。通常出现一张失败牌，任务就失败。
        </p>
        <p data-rule-block="special">
          <strong>第四次任务</strong>在 7 至 10 人对局中需要至少{' '}
          <em>2 张失败牌</em> 才失败。若只有一张失败牌，这次任务仍然成功。
        </p>
        <h4>出征人数</h4>
        <table>
          <thead>
            <tr>
              <th>人数</th>
              {[1, 2, 3, 4, 5].map((n) => (
                <th key={n}>任务 {n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(PLAYER_SETUPS).map(([n, v]) => (
              <tr key={n}>
                <th>{n}</th>
                {v.quests.map((q, i) => (
                  <td key={i}>{q}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </>
    ),
  },
  {
    label: '刺杀',
    title: '刺杀与胜负',
    lead: (
      <>
        累计<b>三次任务失败</b>，邪恶阵营立即获胜。累计<b>三次任务成功</b>
        ，进入最后的刺杀。
      </>
    ),
    body: (
      <>
        <h4>指认{terms.merlin}</h4>
        <p>
          此时公开由谁执行刺杀。讨论时保留其余身份牌，由{terms.assassin}
          一人作出最终选择。<mark>只能指认自己以外</mark>
          、未确知属于邪恶阵营的一位玩家。
        </p>
        <p>
          刺中{terms.merlin}
          ，邪恶阵营获胜。刺中任何其他玩家，善良阵营获胜。游戏结束后公开全部身份。
        </p>
        <small>
          采用《阿瓦隆》2012 年经典版，角色搭配和有序讨论按 TableMax 配置执行。
        </small>
      </>
    ),
  },
  {
    label: 'Q&A',
    title: 'Q&A',
    lead: null,
    body: (
      <>
        <h4>第四次任务</h4>
        <p>
          <strong>七人局的第四次任务出现一张失败牌，任务成功了吗？</strong>
        </p>
        <p>
          成功。七人及以上的第四次任务要有<em>至少两张失败牌</em>
          才失败。若是六人局，同样一张就会使任务失败。
        </p>
        <h4>表决与出征</h4>
        <p>
          <strong>队员投过反对票，出征时能拒绝交牌吗？</strong>
        </p>
        <p>
          不能。队伍一经通过，所有获选队员都必须交牌。表决时的选择不限制任务牌，能交哪张牌只取决于阵营。
        </p>
        <h4>刺杀目标</h4>
        <p>
          <strong>{terms.assassin}可以选中自己的同伴吗？</strong>
        </p>
        <p>
          可能。{terms.oberon}不与其他邪恶玩家相认，因此也在候选人中。若
          {terms.assassin}选中了{terms.oberon}，{terms.merlin}幸存，
          <b>善良阵营获胜</b>。
        </p>
      </>
    ),
  },
];
export default chapters;
