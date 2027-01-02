import type { GuideChapter } from '@tablemax/web-host';
import { CARGO, CARGOS } from '../rules/catalog';
import example0 from '../../../assets/games/manila/rules/play-examples/launch.jpg?url';
import example1 from '../../../assets/games/manila/rules/play-examples/accounts.jpg?url';
import './guide.css';
export const terms = {
  master: (
    <span data-rule-object="manila:master" data-symbol="⚓">
      港务长
    </span>
  ),
  pirate: (
    <span data-rule-object="manila:pirate" data-symbol="⚔">
      海盗船长
    </span>
  ),
  pilot: (
    <span data-rule-object="manila:pilot" data-symbol="✥">
      小领航
    </span>
  ),
  large: (
    <span data-rule-object="manila:large" data-symbol="✥">
      大领航
    </span>
  ),
  port: (
    <span data-rule-object="manila:port" data-symbol="⚓">
      港口
    </span>
  ),
  yard: (
    <span data-rule-object="manila:yard" data-symbol="⚒">
      修船坞
    </span>
  ),
  insurance: (
    <span data-rule-object="manila:insurance" data-symbol="✚">
      保险行
    </span>
  ),
  nutmeg: (
    <span data-rule-object="manila:nutmeg" data-symbol="●">
      {CARGO.nutmeg.name}
    </span>
  ),
  silk: (
    <span data-rule-object="manila:silk" data-symbol="◆">
      {CARGO.silk.name}
    </span>
  ),
  ginseng: (
    <span data-rule-object="manila:ginseng" data-symbol="✦">
      {CARGO.ginseng.name}
    </span>
  ),
  jade: (
    <span data-rule-object="manila:jade" data-symbol="◇">
      {CARGO.jade.name}
    </span>
  ),
};
const chapters: GuideChapter[] = [
  {
    label: '航次',
    title: '航次流程',
    lead: (
      <>
        每个航次有三艘货船驶往马尼拉。派遣<dfn>同伙</dfn>
        赚取分红，购买股份分享货物升值。任一货物的股价升至 <em>30 比索</em>{' '}
        时，财富最多者获胜。
      </>
    ),
    figure: {
      src: example0,
      alt: '肉豆蔻、丝绸和人参分别从 0、4、5 格起航。',
      caption: '港务长把肉豆蔻、丝绸和人参放在第 0、4、5 格。三船合计 9 格。',
      wide: true,
    },
    body: (
      <>
        <h4>游戏准备</h4>
        <p>
          每人领取 <em>30 比索</em>
          和两张秘密股份。四种货物各有五张股份，开局从每种各取三张，混洗后分发，余下的股份可供购买。所有股价从{' '}
          <em>0 比索</em> 起。
        </p>
        <h4>{terms.master}竞拍</h4>
        <p>
          所有人公开竞价，首价至少 <em>1 比索</em>。报价<b>须高于当前价</b>，且
          <mark>不得超过</mark>
          现金和可贷款额之和。其余玩家都确认不加价后，出价最高的人付款并担任
          {terms.master}。若无人出价，原{terms.master}留任。首航无人出价时由 1
          号玩家担任。
        </p>
        <p data-rule-block="note">
          TableMax 中，“不加价”只对<b>当前价格</b>
          有效。有人加价，其他人都可以再次出价。
        </p>
        <h4>购股与装船</h4>
        <p>
          {terms.master}可以按市价买一张股份，最低支付 <em>5 比索</em>
          。然后选四种货物中的三种，每船装一种。每艘船的起点在{' '}
          <em>0 至 5 格</em>之间，三船合计必须为 <em>9 格</em>。
        </p>
        <h4>派遣与航行</h4>
        <ol>
          <li>
            从{terms.master}
            开始，按编号递增，每人派一名同伙或放弃这一次派遣。末号之后回到 1
            号。每轮派遣后，按各船对应的骰子点数前进。
          </li>
          <li>
            第二次掷骰后，先处理海盗登船。最后一轮派遣结束后，先领航，再第三次掷骰。
          </li>
          <li>
            处理掠夺，安排各船进入{terms.port}或{terms.yard}
            。支付收益，结算保险，调整股价。
          </li>
        </ol>
        <p data-rule-block="special">
          三人对局每人有四名同伙，第一次掷骰前派遣两轮。四人和五人对局每人有三名同伙，每次掷骰前只派遣一轮。
        </p>
      </>
    ),
  },
  {
    label: '派遣岗位',
    title: '派遣岗位',
    lead: (
      <>
        选择一个空位并支付派遣费。同一玩家可以把多名同伙派到同一艘船，结算时按人数分红。
      </>
    ),
    body: (
      <>
        <h4>货船</h4>
        <p>
          每次先占该船费用最低的空位。普通货船入港后，船上所有同伙平分整船收益。若送去修理或遭到掠夺，原船员
          <mark>没有分红</mark>。下表金额均为比索。
        </p>
        <table>
          <thead>
            <tr>
              <th>货物</th>
              <th>各舱位费用</th>
              <th>整船收益</th>
            </tr>
          </thead>
          <tbody>
            {CARGOS.map((id) => (
              <tr key={id}>
                <th>{terms[id]}</th>
                <td>{CARGO[id].costs.join('、')}</td>
                <td>{CARGO[id].payout}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h4>
          {terms.port}与{terms.yard}
        </h4>
        <p>
          两处各有 A、B、C 三个岗位，派遣费依次为 <em>4、3、2 比索</em>
          。第一艘抵达该处的船使 A 位收入 <em>6 比索</em>，第二艘使 B 位收入{' '}
          <em>8 比索</em>，第三艘使 C 位收入 <em>15 比索</em>。空岗也计入顺序。
        </p>
        <h4>其他岗位</h4>
        <dl>
          <dt>海盗</dt>
          <dd>
            每人 <em>5 比索</em>。先占{terms.pirate}
            ，再占第二海盗。可以登船或等待掠夺。
          </dd>
          <dt>领航</dt>
          <dd>
            {terms.pilot} <em>2 比索</em>，{terms.large} <em>5 比索</em>
            。第三次掷骰前可以调整尚未入港的船位。
          </dd>
        </dl>
        <h4>{terms.insurance}</h4>
        <p>
          免费派一名同伙，立即领取 <em>10 比索</em>。送修的船依次停在
          {terms.yard}的 A、B、C 位。结算时，<b>修船费逐艘累加</b>。
        </p>
        <table>
          <thead>
            <tr>
              <th>送修船数</th>
              <th>各船修船费（比索）</th>
              <th>合计（比索）</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>0 艘</th>
              <td>无</td>
              <td>0</td>
            </tr>
            <tr>
              <th>1 艘</th>
              <td>6</td>
              <td>6</td>
            </tr>
            <tr>
              <th>2 艘</th>
              <td>6 ＋ 8</td>
              <td>14</td>
            </tr>
            <tr>
              <th>3 艘</th>
              <td>6 ＋ 8 ＋ 15</td>
              <td>29</td>
            </tr>
          </tbody>
        </table>
        <p data-rule-block="special">
          <mark>空岗也要赔</mark>。若船停在你占的坞位，从合计中扣除这一笔。
        </p>
        <h4>派遣限制</h4>
        <p data-rule-block="special">
          若现金与可贷款额之和仍不够支付最便宜的空余收费岗位，你可以
          <dfn>盲乘</dfn>。<b>付尽现金和可贷款额</b>
          ，派一名同伙到任一可选的收费岗位。此时<mark>不能选</mark>
          {terms.insurance}。
        </p>
        <p data-rule-block="note">
          选择“本次不派人”不会占位或扣费。下一轮仍可派人，放弃的次数不能补用。
        </p>
      </>
    ),
  },
  {
    label: '航行',
    title: '航行与海盗',
    lead: (
      <>
        货船一旦<b>超过</b>第 <em>13 格</em>就入港，不能再上人或领航。恰好停在第{' '}
        <em>13 格</em>时，按抵达时机处理。
      </>
    ),
    body: (
      <>
        <h4>第一次掷骰</h4>
        <p>
          停在第 <em>13 格</em>的船留在航道上。海盗不能登船。
        </p>
        <h4>第二次掷骰</h4>
        <p>
          {terms.pirate}先选，第二海盗后选。各自可以免费登上一艘恰好停在第{' '}
          <em>13 格</em>且有空位的船，<mark>不能挤走船员</mark>
          。也可以留下等待掠夺。
        </p>
        <p>
          登船的海盗成为普通船员。若船长离开，留下的第二海盗升任船长。最后一次派遣时可以补空位。
        </p>
        <h4>最后一次领航</h4>
        <p>
          {terms.pilot}可以把一艘船向前或向后移一格。随后{terms.large}
          可以移动一艘船至多两格，或移动两艘船各一格，方向可以不同。两人都可以放弃。船
          <mark>不能后退到 0 格之前</mark>。
        </p>
        <p>
          领航到第 <em>13 格</em>
          <mark>不会触发登船或掠夺</mark>
          。仍须掷最后一次骰。领航超过第 <em>13 格</em>则立即入港。
        </p>
        <h4>第三次掷骰</h4>
        <p>
          若海盗船上有人，恰在第 <em>13 格</em>
          的船全部遭到掠夺。原船员离船，留下的海盗平分被掠货物的全部收益。船长逐船决定送往
          {terms.port}或{terms.yard}。
        </p>
        <p data-rule-block="special">
          没有海盗时，第三次掷骰后恰在第 <em>13 格</em>的船直接入港。未到第{' '}
          <em>13 格</em>的船一律送往{terms.yard}。
        </p>
      </>
    ),
  },
  {
    label: '结算',
    title: '航次收益与终局结算',
    lead: (
      <>
        先收取货船、海盗、{terms.port}和{terms.yard}
        的收益，再支付保险赔款。所有金额均以比索计算。
      </>
    ),
    figure: {
      src: example1,
      alt: '丝绸和人参分别分得 10 和 6 比索，扣除派遣费 9 比索，净赚 7 比索。',
      caption: '查看“我的收支”。1 号玩家从 30 比索增至 37 比索。',
      wide: true,
    },
    body: (
      <>
        <h4>航次收支</h4>
        <p>货船的分红取决于实际搭乘人数。岗位费用已在派遣时支付。</p>
        <aside>
          <h4>示例</h4>
          <p>
            {terms.silk}和{terms.ginseng}各有三名船员。1
            号玩家在两船各占一个位置，分得 <em>10 比索</em>和 <em>6 比索</em>
            。扣掉本航次派遣费，净赚 <em>16 − 9 ＝ 7 比索</em>。
          </p>
        </aside>
        <h4>保险赔款</h4>
        <p>
          <b>先领取其他收益，再付修船费。</b>经营{terms.insurance}的玩家按
          {terms.yard}的 A、B、C 位依次结算。只计有船的坞位，三处的修船费分别为{' '}
          <em>6、8、15 比索</em>。
        </p>
        <ul>
          <li>其他玩家占位，付给该玩家。</li>
          <li>无人占位，付给银行。</li>
          <li>
            自己占位，<mark>这笔免付，也不领取该位收益</mark>。
          </li>
        </ul>
        <aside>
          <h4>示例</h4>
          <p>
            两艘船送修，A、B 位都由其他玩家占用。你分别付出 <em>6 比索</em>和
            <em>8 比索</em>。只算{terms.insurance}的收支，先收 <em>10 比索</em>
            ，再赔 <em>14 比索</em>，本航次净亏 <em>4 比索</em>。
          </p>
        </aside>
        <p>
          现金不足时
          <mark>必须抵押股份</mark>。全部抵押后仍不足，由银行补足，不另记欠款。
        </p>
        <p data-rule-block="note">
          若无人经营{terms.insurance}，有船入坞的岗位收益由银行支付。
        </p>
        <h4>股份与贷款</h4>
        <p>
          现金不足时，须自己选择要抵押的股份。每张股份可抵押借得{' '}
          <em>12 比索</em>，付 <em>15 比索</em>
          赎回。赎回的股份公开。对局中现金、持股张数和贷款张数公开，未公开的股份种类只有本人可见。
        </p>
        <p>
          每种实际入港的货物升一档，包括海盗送入港的货物。股价依次为
          <em>0、5、10、15、20、30 比索</em>。
        </p>
        <h4>终局胜负</h4>
        <p>
          若没有货物达到 <em>30 比索</em>
          ，就开始下一航次。否则公开所有股份，计算
          <b>
            现金加全部股份市价，再减去每张未赎回股份的 <em>15 比索</em>
          </b>
          。<b>最高者获胜</b>，并列则共同获胜。
        </p>
        <small>
          采用 Zoch 2005 年版。公开竞价与单次放弃派遣按 TableMax 约定处理。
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
        <h4>登船与掠夺</h4>
        <p>
          <strong>领航把船移到第 13 格，海盗能立即登船吗？</strong>
        </p>
        <p>
          不能。只有<b>第二次掷骰后</b>恰在第 <em>13 格</em>
          才可登船。领航后还要掷最后一次骰，超过第 <em>13 格</em>就直接入港。
        </p>
        <h4>海盗送港</h4>
        <p>
          <strong>
            货船遭到掠夺后又被送入{terms.port}，原船员和股东都能获利吗？
          </strong>
        </p>
        <p>
          <mark>原船员没有分红</mark>
          ，整船收益由海盗平分。但货物实际入港，股价仍<b>上升一档</b>。
        </p>
        <h4>空岗赔款</h4>
        <p>
          <strong>
            有两艘船送修，{terms.yard} A 有人，B 无人。{terms.insurance}
            要赔多少？
          </strong>
        </p>
        <p>
          A 位若是别人的同伙，付给对方 <em>6 比索</em>，另付银行 <em>8 比索</em>
          ， 共赔 <em>14 比索</em>。A 位若是自己的同伙，只向银行支付 B 位的
          <em>8 比索</em>。C 位没有船，<mark>不计修船费</mark>。
        </p>
      </>
    ),
  },
];
export default chapters;
