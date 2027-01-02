import type { GuideChapter } from '@tablemax/web-host';
import { tileNames, limits, startingDisks } from '../rules/data';
import example0 from '../../../assets/games/ra/rules/play-examples/lot.jpg?url';
import example1 from '../../../assets/games/ra/rules/play-examples/disks.jpg?url';
import './guide.css';
export const terms = {
  ra: (
    <span data-rule-object="ra:ra" data-symbol="☀">
      {tileNames.ra}
    </span>
  ),
  sun: (
    <span data-rule-object="ra:sun" data-symbol="◉">
      太阳盘
    </span>
  ),
  god: (
    <span data-rule-object="ra:god" data-symbol="✦">
      {tileNames.god}
    </span>
  ),
  war: (
    <span data-rule-object="ra:war" data-symbol="⚔">
      {tileNames.war}
    </span>
  ),
  quake: (
    <span data-rule-object="ra:quake" data-symbol="ϟ">
      {tileNames.earthquake}
    </span>
  ),
  funeral: (
    <span data-rule-object="ra:funeral" data-symbol="◆">
      {tileNames.funeral}
    </span>
  ),
  drought: (
    <span data-rule-object="ra:drought" data-symbol="☀">
      {tileNames.drought}
    </span>
  ),
  flood: (
    <span data-rule-object="ra:flood" data-symbol="≈">
      {tileNames.flood}
    </span>
  ),
  nile: (
    <span data-rule-object="ra:nile" data-symbol="≋">
      {tileNames.nile}
    </span>
  ),
  pharaoh: (
    <span data-rule-object="ra:pharaoh" data-symbol="♛">
      {tileNames.pharaoh}
    </span>
  ),
  gold: (
    <span data-rule-object="ra:gold" data-symbol="◆">
      {tileNames.gold}
    </span>
  ),
  monument: (
    <span data-rule-object="ra:monument" data-symbol="▲">
      纪念物
    </span>
  ),
  civilization: (
    <span data-rule-object="ra:civilization" data-symbol="✧">
      文明
    </span>
  ),
};
const chapters: GuideChapter[] = [
  {
    label: '时代',
    title: '时代流程',
    lead: (
      <>
        游戏分<em>三个时代</em>。玩家用{terms.sun}
        竞拍石板，每个时代结束时计分。第三时代结算后，<b>总分最高</b>者获胜。
      </>
    ),
    figure: {
      src: example0,
      alt: '1 号抽到拉，四块石板一起拍卖，中央盘为 1。',
      caption:
        '1 号玩家抽到拉，2 号玩家先出价。四块石板和面值为 1 的中央盘一起拍卖。',
      wide: true,
    },
    body: (
      <>
        <h4>游戏准备</h4>
        <p>
          将 <em>180 块</em>
          石板放入袋中，三个时代共用这一袋，弃掉的石板不再放回。每人以
          <em>10 分</em>开始，随机领取一组{terms.sun}。中央放面值为 1
          的盘。每个时代由持有最高面值{terms.sun}的人先行动，中央盘不参与比较。
        </p>
        <h4>回合行动</h4>
        <p>按顺时针方向轮流行动，跳过没有可用盘的人。轮到你时，选择一项。</p>
        <ol>
          <li>
            <b>抽石板</b>。把抽出的石板放入<dfn>拍卖行</dfn>最左边的空位。若抽到
            {terms.ra}
            ，把它移出游戏，拉轨前进一格。只要时代还没结束，就立刻拍卖。
          </li>
          <li>
            <b>喊拉</b>。主动发起拍卖，不移动拉轨。即使没有拍品也可以喊拉。
          </li>
          <li>
            <b>使用{terms.god}</b>。每花一块{terms.god}，换取拍卖行中一块非
            {terms.god}石板。
          </li>
        </ol>
        <p data-rule-block="special">
          拍卖行有八格。填满最后一个空位时不开拍。下一位玩家
          <mark>不能抽石板</mark>，只能喊拉或使用{terms.god}。
        </p>
        <h4>时代结束</h4>
        <p>
          全体玩家用完{terms.sun}
          ，或拉轨到达终点，本时代结束。最后一块使拉轨到达终点的{terms.ra}
          <mark>不触发拍卖</mark>。未拍出的石板无人获得。
        </p>
        <table>
          <thead>
            <tr>
              <th>人数</th>
              <th>每人{terms.sun}</th>
              <th>拉轨终点</th>
            </tr>
          </thead>
          <tbody>
            {([2, 3, 4, 5] as const).map((n) => (
              <tr key={n}>
                <th>{n}</th>
                <td>{startingDisks[n][0].length} 枚</td>
                <td>
                  第 {limits[n]} 块{terms.ra}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    ),
  },
  {
    label: '拍卖',
    title: '拍卖与换盘',
    lead: (
      <>
        从发起者的下一位开始，顺时针各有一次机会。发起者最后决定。没有可用盘的人不参加。
      </>
    ),
    figure: {
      src: example1,
      alt: '3 号出 5，1 号可出 6、9 或 12，也可跳过。',
      caption: '现在的最高价是 5。1 号玩家可以出 6、9 或 12，也可以跳过。',
      wide: true,
    },
    body: (
      <>
        <h4>出价</h4>
        <p>
          可以出一枚可用的{terms.sun}
          ，也可以跳过。首位出价者任选面值，后来者必须高于当前最高价。
          <mark>每人只能出价一次</mark>。
        </p>
        <h4>无人出价</h4>
        <dl>
          <dt>抽到{terms.ra}</dt>
          <dd>所有人都可以跳过。若无人出价，拍卖行和中央盘原样保留。</dd>
          <dt>满行喊拉</dt>
          <dd>若无人出价，弃掉整行石板，中央盘留下。</dd>
          <dt>未满时喊拉</dt>
          <dd>
            若其他人都跳过，发起者<mark>必须出盘</mark>
            。即使整行都是空的，也必须换盘。
          </dd>
        </dl>
        <h4>成交</h4>
        <p>
          <b>出价最高</b>
          的人拿走全部拍品，把出价的盘放到中央。换回的中央盘翻面，
          <b>下个时代才能用</b>。其他玩家收回自己的盘，本时代仍可使用。
        </p>
        <aside>
          <h4>示例</h4>
          <p>
            2 号玩家出 4，3 号玩家出 5，轮到 1 号玩家。若他出
            6，就能取走全部拍品并换回中央的 1。若他跳过，则由 3 号玩家得标。
          </p>
        </aside>
        <p data-rule-block="note">
          拍卖结束后，从发起者的下一位继续。若只有一人还有可用盘，他可以连续行动。
        </p>
      </>
    ),
  },
  {
    label: '石板效果',
    title: '神明与灾难',
    lead: (
      <>
        {terms.god}可以直接换取拍品。灾难在取得时立即生效，
        <mark>不能留到时代结束再处理</mark>。
      </>
    ),
    body: (
      <>
        <h4>{terms.god}兑换</h4>
        <p>
          用一块已有的{terms.god}
          换取拍卖行中的一块石板，<mark>不能换</mark>另一块{terms.god}
          。空位留下，下一次抽到普通石板时从最左边的空位补起。一次行动可以连续兑换，每次处理完才决定是否继续。兑换不消耗
          {terms.sun}。
        </p>
        <h4>灾难</h4>
        <p>
          拍得一批石板后，先收下所有非灾难石板。每块灾难使你弃掉对应的两块石板，数量不足时
          <mark>全部弃掉</mark>。<b>刚拍到的石板也要计入</b>
          。处理后弃掉灾难本身。
        </p>
        <dl>
          <dt>{terms.war}</dt>
          <dd>弃掉两块{terms.civilization}。</dd>
          <dt>{terms.quake}</dt>
          <dd>弃掉两块{terms.monument}。</dd>
          <dt>{terms.funeral}</dt>
          <dd>弃掉两块{terms.pharaoh}。</dd>
          <dt>{terms.drought}</dt>
          <dd>
            先弃{terms.flood}，不足两块时用{terms.nile}补足。
          </dd>
        </dl>
        <aside>
          <h4>示例</h4>
          <p>
            你已有两块{terms.nile}，拍到一块{terms.flood}和一块{terms.drought}
            。先拿到{terms.flood}，再弃掉它和一块{terms.nile}。最后只剩一块
            {terms.nile}。
          </p>
        </aside>
        <p data-rule-block="note">
          TableMax
          按拍卖行从左到右处理灾难。不同弃法会影响收藏时由本人选牌，结果相同则自动处理。即使最后一枚
          {terms.sun}已经用完，也要先处理灾难。
        </p>
      </>
    ),
  },
  {
    label: '计分',
    title: '分数结算',
    lead: (
      <>
        每个时代结算五类石板。第三时代再计入{terms.monument}和{terms.sun}
        。各项合计后，总分最低为
        <em>0 分</em>。
      </>
    ),
    body: (
      <>
        <h4>每个时代</h4>
        <dl>
          <dt>{terms.pharaoh}</dt>
          <dd>
            拥有最多者加 <em>5 分</em>，最少者扣 <em>2 分</em>
            。并列者各得或各扣全额，所有人相同则不计分。
          </dd>
          <dt>
            {terms.god}与{terms.gold}
          </dt>
          <dd>
            未使用的{terms.god}每块 <em>2 分</em>，{terms.gold}每块{' '}
            <em>3 分</em>。
          </dd>
          <dt>
            {terms.flood}与{terms.nile}
          </dt>
          <dd>
            {terms.flood}每块 <em>1 分</em>。至少有一块{terms.flood}时，
            {terms.nile}也每块 <em>1 分</em>。没有{terms.flood}时，{terms.nile}
            不得分。
          </dd>
          <dt>{terms.civilization}</dt>
          <dd>
            一块也没有扣 <em>5 分</em>。有一至两种不得分。集齐三、四、五种分别得
            <em>5、10、15 分</em>。同一种只算一次。
          </dd>
        </dl>
        <h4>时代交接</h4>
        <p>
          保留{terms.pharaoh}、{terms.nile}和{terms.monument}
          ，弃掉其余石板及未拍出的拍品。中央盘留在原处，各人把自己的{terms.sun}
          全部翻回正面，拉轨归零。
        </p>
        <h4>第三时代</h4>
        <p>
          {terms.monument}分两次计分，<b>两项相加</b>。
        </p>
        <ol>
          <li>
            按种类。六种以内每种 <em>1 分</em>，七种共 <em>10 分</em>，八种共{' '}
            <em>15 分</em>。
          </li>
          <li>
            按同类数量。每种有三、四、五块时，分别再加 <em>5、10、15 分</em>。
          </li>
        </ol>
        <aside>
          <h4>示例</h4>
          <p>
            三座金字塔和一座神庙共两种，得 <em>2 分</em>。三座金字塔另得{' '}
            <em>5 分</em>，合计 <em>7 分</em>。
          </p>
        </aside>
        <p>
          各人把持有的正反面{terms.sun}面值相加，中央盘除外。总值最高者加{' '}
          <em>5 分</em>，最低者扣 <em>5 分</em>。并列均计，全体相同则
          <mark>不计</mark>。
        </p>
        <h4>最终胜负</h4>
        <p>
          总分相同，比较各自<b>面值最高的一枚{terms.sun}</b>，较高者获胜。
        </p>
        <p data-rule-block="note">
          TableMax
          默认只显示自己的分数，终局公开全部得分。开局前开启“公开计分”，即可在对局中查看所有人的累计分和最近一次结算明细。
        </p>
        <small>采用 25th Century Games 普通版第三印基础游戏。</small>
      </>
    ),
  },
  {
    label: 'Q&A',
    title: 'Q&A',
    lead: null,
    body: (
      <>
        <h4>空行喊拉</h4>
        <p>
          <strong>拍卖行一块石板也没有，主动喊拉后能和大家一起跳过吗？</strong>
        </p>
        <p>
          若其他人都跳过，发起者<mark>必须出盘</mark>，只换回中央盘。若是抽到
          {terms.ra}引起的拍卖，全员都可以跳过。
        </p>
        <h4>最后一块{terms.ra}</h4>
        <p>
          <strong>
            抽到的{terms.ra}正好使拉轨到达终点，还能拍走这一行吗？
          </strong>
        </p>
        <p>
          不能。时代<b>立即结束</b>
          ，未拍出的石板不归任何人。主动喊拉不会推进拉轨。
        </p>
        <h4>灾难与得分</h4>
        <p>
          <strong>
            我有两块{terms.nile}，拍到一块{terms.flood}和一块{terms.drought}
            。河流还能得分吗？
          </strong>
        </p>
        <p>
          本时代河流得 <em>0 分</em>。先收下{terms.flood}，再按{terms.drought}
          弃掉它和一块{terms.nile}。剩下的一块虽可保留到下个时代，却没有
          {terms.flood}让它在本时代得分。
        </p>
      </>
    ),
  },
];
export default chapters;
