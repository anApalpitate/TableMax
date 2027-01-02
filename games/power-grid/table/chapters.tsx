import type { GuideChapter } from '@tablemax/web-host';
import { Fragment } from 'react';
import { RESOURCE_LABELS } from '../data/catalog';
import { settingsFor, replenishment, income } from '../data/economy';
import example0 from '../../../assets/games/power-grid/rules/play-examples/plants.jpg?url';
import example1 from '../../../assets/games/power-grid/rules/play-examples/fuel.jpg?url';
import './guide.css';
const counts = [2, 3, 4, 5, 6];
export const terms = {
  current: (
    <span data-rule-object="power-grid:current" data-symbol="⚡">
      可拍电厂
    </span>
  ),
  future: (
    <span data-rule-object="power-grid:future" data-symbol="⌛">
      下批电厂
    </span>
  ),
  hybrid: (
    <span data-rule-object="power-grid:hybrid" data-symbol="◩">
      混燃电厂
    </span>
  ),
  coal: (
    <span data-rule-object="power-grid:coal" data-symbol="◆">
      {RESOURCE_LABELS.coal}
    </span>
  ),
  oil: (
    <span data-rule-object="power-grid:oil" data-symbol="●">
      {RESOURCE_LABELS.oil}
    </span>
  ),
  garbage: (
    <span data-rule-object="power-grid:garbage" data-symbol="♻">
      {RESOURCE_LABELS.garbage}
    </span>
  ),
  uranium: (
    <span data-rule-object="power-grid:uranium" data-symbol="☢">
      {RESOURCE_LABELS.uranium}
    </span>
  ),
  step: (
    <span data-rule-object="power-grid:step" data-symbol="Ⅲ">
      第三步牌
    </span>
  ),
};
const chapters: GuideChapter[] = [
  {
    label: '流程',
    title: '游戏流程',
    lead: (
      <>
        在德国地图上接入城市，竞拍电厂并购买燃料。终局时，
        <b>能实际供电的城市最多</b>的玩家获胜。
      </>
    ),
    figure: {
      src: example0,
      alt: '首轮可拍 3 至 6 号电厂，7 至 10 号仍在下批。',
      caption:
        '下排 3 至 6 号可以竞拍。上排 7 至 10 号要等补牌重排后才可能进入下排。',
      wide: true,
    },
    body: (
      <>
        <h4>游戏准备</h4>
        <p>
          每人领取 <em>50 电币</em>
          。随机决定首轮顺序。排第一的玩家选择一片相连的区域，所有人都在这些区域内建设。每区七座城市。
        </p>
        <p>
          将 3 至 10 号电厂按编号排成两排。余下的电厂暂时取出 13
          号，混洗后按人数暗中移除相应张数。把 13 号放在牌堆顶，{terms.step}
          放在牌堆底。
        </p>
        <h4>一轮流程</h4>
        <ol>
          <li>
            <b>排序</b>
            。按已接入的城市数从多到少排列。数量相同，比较各自编号最大的电厂，编号较大者在先。
          </li>
          <li>
            <b>竞拍电厂</b>。按上述顺序发起竞拍，每人每轮<em>最多买一座</em>。
          </li>
          <li>
            <b>采购燃料</b>。从排在最后的玩家开始，逆序逐人买完。
          </li>
          <li>
            <b>建设城市</b>。仍从最后一位开始，逆序逐人完成建设。
          </li>
          <li>
            <b>运行供电</b>
            。恢复正序，逐人发电，按供电城市数领取收入。补充燃料并更新电厂市场后，开始下一轮。
          </li>
        </ol>
        <p data-rule-block="special">
          首轮每人<mark>必须买一座电厂</mark>
          。竞拍全部结束后，立即按电厂编号从大到小重新排序，再逆序采购。以后每轮只在开始时排序。
        </p>
        <h4>人数与设置</h4>
        <p>
          “第二步”和“终局”两栏表示一名玩家接入的城市数。达到门槛后，仍要完成本轮所有人的建设。
        </p>
        <table>
          <thead>
            <tr>
              <th>人数</th>
              <th>区域</th>
              <th>移除</th>
              <th>持厂上限</th>
              <th>第二步</th>
              <th>终局</th>
            </tr>
          </thead>
          <tbody>
            {counts.map((n) => {
              const v = settingsFor(n);
              return (
                <tr key={n}>
                  <th>{n}</th>
                  <td>{v.regions}</td>
                  <td>{v.removed}</td>
                  <td>{v.plantLimit}</td>
                  <td>{v.step2}</td>
                  <td>{v.end}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p data-rule-block="note">
          对局期间只有本人能看自己的现金。电厂、燃料、城市与报价公开。终局公开所有人的现金。
        </p>
      </>
    ),
  },
  {
    label: '竞拍',
    title: '竞拍电厂',
    lead: (
      <>
        前两步只有编号最小的四座电厂可以竞拍。进入第三步后，市场上剩下的电厂全部可以竞拍。
      </>
    ),
    body: (
      <>
        <h4>发起竞拍</h4>
        <p>
          按本轮顺序，由第一位还有购买资格的玩家从{terms.current}
          中选一座，起价至少等于<b>电厂编号</b>。所有报价都
          <mark>不能超过自己的现金</mark>。
        </p>
        <h4>加价与退出</h4>
        <p>
          从发起者的下一位开始，按固定座位顺时针轮流加价或退出。每次报价
          <mark>必须高于上一价</mark>
          。只剩一人时，他按最后的报价付款，取走电厂。
        </p>
        <dl>
          <dt>退出本次竞拍</dt>
          <dd>不能再争这座电厂。本轮仍可参加其他竞拍。</dd>
          <dt>本轮跳过</dt>
          <dd>
            轮到自己发起时可以放弃，本轮不能再参加任何竞拍。首轮
            <mark>不能跳过</mark>。
          </dd>
        </dl>
        <h4>成交与交接</h4>
        <p>
          成交后立即补一张电厂牌，按编号重排。原来的{terms.future}
          可能变成{terms.current}。买到电厂的人退出本轮其余竞拍。
        </p>
        <p>
          若发起者买到电厂，轮到下一位有资格的玩家发起。若别人买到，
          <b>原发起者仍可发起下一场</b>
          。整轮无人买厂时，移除市场中编号最小的电厂并补一张。
        </p>
        <h4>拆除电厂</h4>
        <p>
          购入后超过持厂上限，<mark>必须拆一座旧厂</mark>，
          <mark>不能拆刚买的电厂</mark>
          。旧厂燃料可以转存到能接收的电厂，也可以退回供应区。处理完才继续竞拍。
        </p>
      </>
    ),
  },
  {
    label: '燃料',
    title: '燃料采购与供电',
    lead: (
      <>
        采购时先买市面上最便宜的燃料。供电时按实际运行的电厂消耗燃料。两个阶段之间还要完成城市建设。
      </>
    ),
    figure: {
      src: example1,
      alt: '3 号电厂每次消耗两份石油，最多储存四份，前三份单价各为 3 电币。',
      caption: '3 号电厂每次用两份石油，最多存四份。左侧按价位列出市场存量。',
      wide: true,
    },
    body: (
      <>
        <h4>燃料交易所</h4>
        <p>
          开局供应{terms.coal}
          <em>24 份</em>、{terms.oil}
          <em>18 份</em>、{terms.garbage}
          <em>6 份</em>、{terms.uranium}
          <em>2 份</em>
          。每买一份，按当时最低的有货价格付款。某一价位售罄，下一份就要按更高的价格购买。
        </p>
        <aside>
          <h4>示例</h4>
          <p>
            图中{terms.oil}在 <em>3 电币</em>
            一栏有三份。若一次买四份，第四份要付 <em>4 电币</em>，共付{' '}
            <em>3 × 3 ＋ 4 ＝ 13 电币</em>。
          </p>
        </aside>
        <h4>仓储与混燃</h4>
        <p>
          每座电厂只收能使用的燃料，最多储存一次用量的<em>两倍</em>
          。可以在自己的电厂之间免费转存，<mark>不能转给其他玩家</mark>。
        </p>
        <p>
          {terms.hybrid}的{terms.coal}和{terms.oil}共用仓位。5
          号电厂每次消耗两份，可以全用{terms.coal}、全用{terms.oil}
          或各用一份。环保电厂和 50 号聚变电厂不耗燃料，也没有仓位。
        </p>
        <h4>运行供电</h4>
        <p>
          每座电厂每轮<em>最多运行一次</em>。必须一次投入足额燃料，
          <mark>不能只烧一半来减少发电量</mark>。已消耗的燃料退回供应区。
        </p>
        <p>
          供电数最多等于发电量和已接入城市数中较小的一项。可以主动少供，多余电力作废，已经消耗的燃料不退回。
        </p>
        <h4>供电收入</h4>
        <p>
          按供电城市数领取电币。即使没有供电，也能领取 <em>10 电币</em>
          。供电达到 <em>20 城</em>后，收入不再增加。
        </p>
        <table>
          <thead>
            <tr>
              {[0, 7, 14].map((n) => (
                <Fragment key={n}>
                  <th>城市</th>
                  <th>电币</th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <tr key={i}>
                {[i, i + 7, i + 14].map((n) => (
                  <Fragment key={n}>
                    <th>{n}</th>
                    <td>{income(n)}</td>
                  </Fragment>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </>
    ),
  },
  {
    label: '建城',
    title: '城市建设与终局胜负',
    lead: (
      <>
        每人可以建设任意多座负担得起的城市，也可以不建。接入一座新城市的费用为
        <em>占位费 ＋ 连接费</em>。
      </>
    ),
    body: (
      <>
        <h4>占位费</h4>
        <p>
          第一、第二、第三步每城分别容纳<em>一、二、三家</em>
          不同的公司。依次支付
          <em>10、15、20 电币</em>。即使到了第三步，空城的首位玩家仍只付{' '}
          <em>10 电币</em>。自己<mark>不能重复占同一座城</mark>。
        </p>
        <h4>连接费</h4>
        <p>
          第一座城任选，不收连接费。以后从自己的任一城市出发，支付到新城的最低路线费用。本回合刚建好的城市也能作为起点。
        </p>
        <p>
          线路只能经过选定区域。途中可以经过空城、别人的城市或已满的城市，不必占位。不能借别人的网络减免费用，曾经付过的路段也不会永久免费。
        </p>
        <aside>
          <h4>示例</h4>
          <p>
            第二步时，你在基尔有一座房屋，想接入已有一家的不来梅。经汉堡的两段线路分别要付
            <em>8 电币</em>和 <em>11 电币</em>。无需在汉堡占位，共付{' '}
            <em>15 ＋ 8 ＋ 11 ＝ 34 电币</em>。
          </p>
        </aside>
        <h4>终局胜负</h4>
        <p>
          有人达到“流程”表中的终局城市数，等最后一位玩家建完，直接比较各人用现有电厂和燃料能供电的最多城市数。
          <mark>不能再买燃料</mark>。
        </p>
        <p>
          供电数最多者获胜。并列时，先比<b>剩余现金</b>，再比<b>接入城市数</b>
          ，较多者胜。仍相同则共同获胜。
        </p>
        <p data-rule-block="note">
          TableMax
          自动选择达到最大供电数所需燃料最少的方案，扣除燃料，省去最后一次收入和补给。
        </p>
      </>
    ),
  },
  {
    label: '市场',
    title: '市场更新与发展步骤',
    lead: (
      <>
        每轮都有五个<dfn>阶段</dfn>
        。第一步、第二步、第三步则表示整局的三个发展时期，决定每城容量、
        {terms.current}和燃料补给。
      </>
    ),
    body: (
      <>
        <h4>电厂淘汰</h4>
        <p>
          每次建城或补牌后，若市场中有电厂编号不高于场上最多的城市数，移除该厂并补牌，直到所有编号都更高。玩家已买的电厂不受影响。
        </p>
        <h4>第二步</h4>
        <p>
          有人接入的城市达到第二步门槛，等全体建完，移除编号最小的市场电厂并补一张。本轮就按第二步补给燃料，
          <b>下次建设</b>才开放每城第二个位置。
        </p>
        <h4>第三步</h4>
        <p>
          抽到{terms.step}
          时，洗匀剩余牌堆。移除{terms.step}
          和市场中编号最小的电厂，不补牌。具体时机如下。
        </p>
        <dl>
          <dt>竞拍中抽到</dt>
          <dd>
            暂把{terms.step}
            排在最后。竞拍全部结束后再移除两张牌，从采购阶段进入第三步。
          </dd>
          <dt>建城时抽到</dt>
          <dd>
            立即移除两张牌，剩余建设仍用原来的城市容量。从本轮运行供电起进入第三步。
          </dd>
          <dt>轮末更新时抽到</dt>
          <dd>立即移除两张牌。最后一次按第二步补给，下一轮开始进入第三步。</dd>
        </dl>
        <p data-rule-block="special">
          第三步可以直接接在第一步之后。若进入第二步时补出{terms.step}，TableMax
          从本轮运行供电起按第三步处理。
        </p>
        <h4>轮末更新</h4>
        <p>
          前两步把市场编号最大的电厂放到牌堆底，再补一张。第三步改为移除最小的电厂并补牌，通常有六座电厂可拍。牌堆空后不再补牌。
        </p>
        <h4>燃料补给</h4>
        <p>
          每格依次列出{terms.coal}、{terms.oil}、{terms.garbage}、
          {terms.uranium}
          的补给份数。从最高价空位开始填，供应区不足或市场已满就停止补充该种燃料。
        </p>
        <table>
          <thead>
            <tr>
              <th>人数</th>
              <th>第一步</th>
              <th>第二步</th>
              <th>第三步</th>
            </tr>
          </thead>
          <tbody>
            {counts.map((n) => (
              <tr key={n}>
                <th>{n}</th>
                {([1, 2, 3] as const).map((step) => {
                  const s = replenishment(n, step);
                  return (
                    <td key={step}>
                      {[s.coal, s.oil, s.garbage, s.uranium].join(' / ')}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <small>
          采用经典版德国地图及 2009
          年规则，第三步转换按经典版问答与上述线上约定处理。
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
        <h4>竞拍资格</h4>
        <p>
          <strong>我发起的竞拍被别人赢了。下一座电厂由谁选？</strong>
        </p>
        <p>
          仍由<b>你</b>
          选。输掉这一场不会失去本轮资格。若在发起时选择“本轮跳过”，本轮就不能再买厂。
        </p>
        <h4>第二个位置</h4>
        <p>
          <strong>
            我刚建到第二步的门槛，排在我后面的人现在能进同一座城吗？
          </strong>
        </p>
        <p>
          <mark>本轮还不能</mark>。等所有人建完才进入第二步。新的位置从
          <b>下一次建设</b>起开放。
        </p>
        <h4>燃料与胜负</h4>
        <p>
          <strong>
            我接入了 17 座城市，电厂的总容量也有 17 城，为什么只算 14 城？
          </strong>
        </p>
        <p>
          终局只计算<b>现有燃料能支持的供电数</b>。若有一座供应 <em>3 城</em>
          的电厂缺少燃料，其余电厂合计只能供应 <em>14 城</em>。终局
          <mark>不能再采购</mark>。
        </p>
      </>
    ),
  },
];
export default chapters;
