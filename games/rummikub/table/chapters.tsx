import type { GuideChapter } from '@tablemax/web-host';

import example0 from '../../../assets/games/rummikub/rules/play-examples/opening.jpg?url';
import example1 from '../../../assets/games/rummikub/rules/play-examples/group.jpg?url';
import './guide.css';
export const terms = {
  run: (
    <span data-rule-object="rummikub:run" data-symbol="↗">
      顺子
    </span>
  ),
  group: (
    <span data-rule-object="rummikub:group" data-symbol="◆">
      同数组
    </span>
  ),
  joker: (
    <span data-rule-object="rummikub:joker" data-symbol="★">
      百搭
    </span>
  ),
};
const chapters: GuideChapter[] = [
  {
    label: '游戏流程',
    title: '游戏流程',
    lead: (
      <>
        将牌架上的牌拼成合法的组合。<b>最先出完</b>
        的人赢得小局。大局先比赢得的小局数，再比累计得分。
      </>
    ),
    figure: {
      src: example0,
      alt: '红色 6 至 9 的顺子，百搭代替 7，首出 30 点。',
      caption: '百搭代替红 7。四张牌合计 30 点，正好可以首出。',
      wide: true,
    },
    body: (
      <>
        <h4>游戏准备</h4>
        <p>
          2 至 4 人使用 106 张牌。四种颜色各有两套 1 至 13，另有两张
          {terms.joker}
          。每人抽一张牌，数字最大者先手。抽到百搭须重抽，最大数字相同的人也要重抽。
        </p>
        <p>
          把抽出的牌放回，洗匀。每人取 14 张放在自己的<dfn>牌架</dfn>
          上，其余组成牌池。只有本人能看自己的牌。
        </p>
        <h4>回合流程</h4>
        <p>从先手开始，顺时针轮流行动。轮到你时，选择下列一项。</p>
        <ol>
          <li>
            <b>出牌</b>。从牌架上打出至少一张牌。首次出牌称为<dfn>首出</dfn>
            ，所出的组合合计须达到 <em>30 点</em>。此后才可以利用桌上的牌。
          </li>
          <li>
            <b>摸牌</b>
            。不能出牌或不想出牌时，从牌池取一张，立即结束回合。新摸的牌要等到自己的下个回合才能用。
          </li>
        </ol>
        <p data-rule-block="special">
          牌池已空时，有牌可出就必须出。确实无牌可出才可跳过。若所有人连续跳过一回合，小局以堵局结束。
        </p>
        <h4>小局结束</h4>
        <p>
          有人出完牌或出现堵局时，按“分数结算”记分。下一小局重新抽牌决定先手。
        </p>
        <p data-rule-block="note">
          TableMax 按人数决定小局数。三人对局共打三小局，不限每回合的思考时间。
        </p>
      </>
    ),
  },
  {
    label: '组合规则',
    title: '组合规则',
    lead: <>每张牌只能属于一个组合。可用的组合有两种。</>,
    figure: {
      src: example1,
      alt: '黑、蓝、橙三个 10 与代替红 10 的百搭。',
      caption: '黑、蓝、橙三个 10 已占用三种颜色。百搭只能代表红 10。',
      wide: true,
    },
    body: (
      <>
        <h4>{terms.group}</h4>
        <p>
          数字相同、颜色各异的三张或四张牌。即使手里有两张完全相同的牌，
          <mark>也不能放进同一组</mark>。
        </p>
        <h4>{terms.run}</h4>
        <p>
          同色且数字连续的三张或更多牌。1 只能排在最前面。12、13、1
          不能组成顺子。
        </p>
        <h4>首出</h4>
        <p>
          只用自己牌架上的牌，可以同时打出多组。按各牌的数字计算点数，百搭算它所代表的数字。首出当回合
          <mark>不能拆用桌上的牌，也不能往已有组合里加牌</mark>。
        </p>
        <aside>
          <h4>示例</h4>
          <p>
            三张不同颜色的 6 共 18 点，蓝色 3、4、5 共 12 点。两组同时打出，合计{' '}
            <em>30 点</em>，首出成立。
          </p>
        </aside>
      </>
    ),
  },
  {
    label: '重组',
    title: '重组与百搭',
    lead: (
      <>
        首出后的回合，可以拆分、合并或延长桌上的组合。提交时，原来在桌上的牌必须全部留在桌上。
      </>
    ),
    body: (
      <>
        <h4>重组</h4>
        <p>
          只要最后每组都成立，就可以同时改动多组。你必须从自己的牌架上
          <b>至少打出一张牌</b>，不能只调整桌上的牌。
        </p>
        <aside>
          <h4>示例</h4>
          <p>
            桌上有红色 3 至 8 的顺子，手里有蓝 6 和黑 6。取走红 6 后只剩红 7、8
            两张，不成顺子。若还能补上红 9，就能留下红 3 至 5、红 7 至
            9，再拼出三个 6。
          </p>
        </aside>
        <h4>百搭</h4>
        <p>
          {terms.joker}
          可以代表任意颜色和数字。三张牌的同数组中，百搭可代表任一尚未出现的颜色。
        </p>
        <p>
          可以用手牌或桌上的牌换下百搭，也可以通过拆组腾出百搭。原组其余牌必须能合法重组，换下的百搭
          <mark>必须在本回合组成新组</mark>，不能拿回牌架。
        </p>
        <p data-rule-block="note">
          同一回合可以换下两张百搭。新打出的手牌不必与百搭同组。试拼时可暂时留下散牌，提交回合前要全部拼好。
        </p>
      </>
    ),
  },
  {
    label: '分数结算',
    title: '分数结算',
    lead: (
      <>
        牌架上的数字牌按面值计算。未打出的每张{terms.joker}计 <em>30 点</em>。
      </>
    ),
    body: (
      <>
        <h4>清空牌架</h4>
        <p>其余玩家各扣自己牌架上的总点数，赢家得到大家所扣分数的总和。</p>
        <h4>堵局</h4>
        <p>
          剩余点数最少的人获胜。其余玩家各扣自己与最低点数的差额，赢家得到全部差额。
        </p>
        <aside>
          <h4>示例</h4>
          <p>
            三人的剩余点数分别为 8、12、19。后两人各扣 4 分和 11 分，第一人得{' '}
            <em>15 分</em>。
          </p>
        </aside>
        <p data-rule-block="note">
          TableMax
          中，最低点数并列的玩家各记一胜，平分其他玩家所扣的分数，保留小数。
        </p>
        <h4>大局胜负</h4>
        <p>
          赢得小局最多的人获胜。若并列，累计分较高者获胜。仍相同则共同获胜。
        </p>
        <small>采用 Rummikub Classic 2025 年版，限 2 至 4 人。</small>
      </>
    ),
  },
];
export default chapters;
