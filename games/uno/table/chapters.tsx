import type { GuideChapter } from '@tablemax/web-host';
import { KIND_LABELS } from '../data/catalog';
import example0 from '../../../assets/games/uno/rules/play-examples/turn.jpg?url';
import example1 from '../../../assets/games/uno/rules/play-examples/challenge.jpg?url';
import './guide.css';
export const terms = {
  skip: (
    <span data-rule-object="uno:skip" data-symbol="⊘">
      {KIND_LABELS.skip}
    </span>
  ),
  reverse: (
    <span data-rule-object="uno:reverse" data-symbol="⇄">
      {KIND_LABELS.reverse}
    </span>
  ),
  two: (
    <span data-rule-object="uno:two" data-symbol="＋">
      {KIND_LABELS['draw-two']}
    </span>
  ),
  wild: (
    <span data-rule-object="uno:wild" data-symbol="◆">
      {KIND_LABELS.wild}
    </span>
  ),
  four: (
    <span data-rule-object="uno:four" data-symbol="✦">
      {KIND_LABELS['wild-draw-four']}
    </span>
  ),
};
const chapters: GuideChapter[] = [
  {
    label: '流程',
    title: '游戏流程',
    lead: (
      <>
        每小局先出完手牌的人得分。最先累计达到 <em>500 分</em> 的玩家赢得大局。
      </>
    ),
    figure: {
      src: example0,
      alt: '开局红 6，手牌中能出的红 3 和红 8 亮起。',
      caption: '开局牌是红 6。手中的红 3 和红 8 都能出，绿 8 不能出。',
      wide: true,
    },
    body: (
      <>
        <h4>游戏准备</h4>
        <p>
          使用 <em>108 张牌</em>。每人抽一张，<b>数字最大者</b>发牌，行动牌算{' '}
          <em>0</em>。洗回全部牌后，从发牌者左手边开始，顺时针每人发{' '}
          <em>7 张</em>。
        </p>
        <p>
          余牌组成<dfn>牌库</dfn>
          。翻开顶牌，作为弃牌堆的第一张牌。通常由发牌者左手边的玩家先出，再按顺时针方向轮流行动。若翻出行动牌，先按“行动牌”处理。
        </p>
        <h4>回合流程</h4>
        <ol>
          <li>
            <b>出一张牌</b>
            。所出的牌须与当前<b>颜色</b>、<b>数字</b>或<b>符号</b>
            中的一项相同，也可以按规则打出{terms.wild}或 {terms.four}。
          </li>
          <li>
            <b>或摸一张牌</b>
            。即使有牌可出也可以摸牌。若摸到的牌能出，可以立即打出，也可以保留。摸牌后本回合
            <mark>不能改出原有的手牌</mark>。
          </li>
          <li>
            结清行动牌的效果，轮到当前方向的下一位玩家。
            <mark>出牌后只剩一张手牌时，必须喊 UNO</mark>。
          </li>
        </ol>
        <p data-rule-block="note">
          牌库用尽时，留下弃牌堆顶的一张，把其余弃牌洗成新牌库。若仍不够摸，只取实际可取的张数。
        </p>
      </>
    ),
  },
  {
    label: '行动牌',
    title: '行动牌',
    lead: (
      <>
        数字牌只决定下一张牌能接什么。行动牌还会改变出牌方向、颜色或下一位玩家的行动。
      </>
    ),
    body: (
      <>
        <h4>{terms.skip}</h4>
        <p>
          下一位玩家<mark>失去一个回合</mark>。
        </p>
        <h4>{terms.reverse}</h4>
        <p>顺时针改为逆时针，逆时针改为顺时针。</p>
        <h4>{terms.two}</h4>
        <p>
          下一位玩家摸<em>两张</em>并失去本回合。若开启<dfn>补牌传递</dfn>
          ，可按“补牌与质疑”接牌。
        </p>
        <h4>{terms.wild}</h4>
        <p>
          轮到自己出牌时，即使有同色牌也可以打出，指定接下来的颜色，也可以选原来的颜色。
        </p>
        <h4>{terms.four}</h4>
        <p>
          指定颜色，下一位玩家摸<em>四张</em>并失去本回合。只有出牌前手中
          <b>没有当前颜色的牌</b>才合规。下家有权质疑。
        </p>
        <p data-rule-block="special">
          两人对局时，打出<b>{terms.skip}</b>或<b>{terms.reverse}</b>
          后，仍由出牌者继续行动。对方接受罚牌并失去回合后，也由出牌者继续。
        </p>
        <h4>开局牌</h4>
        <dl>
          <dt>
            {terms.skip}或 {terms.two}
          </dt>
          <dd>
            由发牌者左手边的玩家承受效果。开启补牌传递时，开局的 {terms.two}{' '}
            也可传递。
          </dd>
          <dt>{terms.reverse}</dt>
          <dd>发牌者先出，然后逆时针进行。</dd>
          <dt>{terms.wild}</dt>
          <dd>首位玩家指定颜色，接着由他出牌。</dd>
          <dt>{terms.four}</dt>
          <dd>重新翻一张开局牌，把 {terms.four} 洗回牌库。</dd>
        </dl>
      </>
    ),
  },
  {
    label: '补牌与质疑',
    title: '补牌与质疑',
    lead: (
      <>
        只有面对{terms.four}的下一位玩家可以质疑。判定时看的是
        <b>出牌前的颜色</b>和出牌者当时的手牌。
      </>
    ),
    figure: {
      src: example1,
      alt: '上一家用 +4 把黄色改为红色，下家面对补牌或质疑。',
      caption: '2 号玩家把黄色改为红色。3 号玩家可补四张，也可质疑。',
      wide: true,
    },
    body: (
      <>
        <h4>质疑</h4>
        <p>
          出 {terms.four}
          的人可以冒险诈唬。只有数字或符号相同，颜色不同，不算违规。质疑时，
          <b>只有质疑者</b>能查看当时的手牌证据。
        </p>
        <ul>
          <li>
            <b>接受</b>。下家摸足累计张数并失去本回合。
          </li>
          <li>
            <b>质疑成功</b>
            。出牌者有原颜色的牌，由他承担全部罚牌。质疑者照常出牌。
          </li>
          <li>
            <b>质疑失败</b>。质疑者除累计张数外再摸 <em>2 张</em>
            ，并失去本回合。
          </li>
        </ul>
        <aside>
          <h4>示例</h4>
          <p>
            图中原来是黄色。2 号玩家出 {terms.four} 改为红色，手里还留着黄色
            {terms.skip}。3 号玩家质疑成功，2 号玩家摸<em>四张</em>，3
            号玩家按红色出牌。
          </p>
        </aside>
        <h4>补牌传递</h4>
        <p data-rule-block="note">
          经典规则中不能用另一张牌抵罚。TableMax 默认开启“<dfn>补牌传递</dfn>
          ”，开局前可以关闭。
        </p>
        <p>
          面对{terms.two}，可接任意颜色的 {terms.two}，也可接 {terms.four}{' '}
          并选色。面对 {terms.four}，<mark>只能再接 {terms.four}</mark>
          。每接一张，把张数累加后传给下一家。接牌即<mark>
            放弃质疑
          </mark>上一张 {terms.four} 的机会。
        </p>
        <p>
          质疑只查最后一张 {terms.four}。例如 {terms.two} 后接 {terms.four}
          ，累计<em>六张</em>。质疑成功，最后出 {terms.four}
          的人摸<em>六张</em>。质疑失败，质疑者摸<em>八张</em>。
        </p>
        <p data-rule-block="special">
          有人出完手牌就<mark>停止传递</mark>。末张是 {terms.two}{' '}
          时，下家直接补足累计张数。末张是 {terms.four}
          时，下家仍可接受或质疑。
        </p>
      </>
    ),
  },
  {
    label: '结算',
    title: 'UNO 宣告与分数结算',
    lead: (
      <>
        打出<b>倒数第二张牌</b>时<mark>要喊 UNO</mark>
        。若被其他玩家先抓到漏喊，罚摸 <em>2 张</em>。
      </>
    ),
    body: (
      <>
        <h4>宣告与抓漏</h4>
        <p>
          出牌后本人可以<b>立即补喊</b>。其他玩家要等<b>抓漏倒计时结束</b>
          才可抓漏。补喊和抓漏以<b>先被确认</b>的一方为准。
        </p>
        <p>
          下一次<b>主动出牌、摸牌或回应罚牌</b>时，<mark>抓漏机会结束</mark>
          。自动补牌<b>不结束</b>这次机会。若无人抓漏，<mark>不会自动处罚</mark>
          。
        </p>
        <p data-rule-block="note">
          抓漏默认等待 <em>0.5 秒</em>。开局前可设为 <em>0 至 5 秒</em>
          。下家不必等倒计时结束才行动。
        </p>
        <h4>小局得分</h4>
        <p>
          先出完手牌的人赢得小局。<b>先结清末张牌引起的罚摸</b>
          ，再把其他玩家的手牌点数<b>全部计给赢家</b>。
        </p>
        <dl>
          <dt>数字牌</dt>
          <dd>
            按<b>牌面数字</b>计分。
          </dd>
          <dt>
            {terms.skip}、{terms.reverse}、{terms.two}
          </dt>
          <dd>
            每张 <em>20 分</em>。
          </dd>
          <dt>
            {terms.wild}、{terms.four}
          </dt>
          <dd>
            每张 <em>50 分</em>。
          </dd>
        </dl>
        <h4>大局胜负</h4>
        <p>
          有人累计达到 <em>500 分</em>{' '}
          即获胜。否则顺时针换下一位玩家发牌，开始下一小局。
        </p>
        <small>以 Mattel G7942 经典版为准，TableMax 支持 2 至 6 人。</small>
      </>
    ),
  },
  {
    label: 'Q&A',
    title: 'Q&A',
    lead: null,
    body: (
      <>
        <h4>质疑依据</h4>
        <p>
          <strong>
            当前是黄 6。上家有红 6，却没有黄牌。他打出 {terms.four}，算违规吗？
          </strong>
        </p>
        <p>
          不算。质疑只检查<b>出牌前的颜色</b>
          ，不检查数字或符号。若只有这一次罚牌，质疑失败的下家须摸 <em>
            6 张
          </em>{' '}
          并失去本回合。
        </p>
        <h4>补牌传递</h4>
        <p>
          <strong>
            我在 {terms.four} 后又接了一张 {terms.four}，下家可以质疑第一张吗？
          </strong>
        </p>
        <p>
          <mark>只能质疑最后一张</mark>。若这两张是全部罚牌，质疑成功由你摸{' '}
          <em>8 张</em>，失败则由下家摸 <em>10 张</em>。
        </p>
        <h4>末张行动牌</h4>
        <p>
          <strong>
            开启补牌传递后，我用最后一张 {terms.two} 出完手牌，下家还能接牌吗？
          </strong>
        </p>
        <p>
          不能。下家先摸足累计张数，再计算小局得分。若末张是 {terms.four}
          ，下家仍可质疑，但也<mark>不能再传递</mark>。
        </p>
        <h4>抓漏时机</h4>
        <p>
          <strong>下家已开始出牌，抓漏倒计时还没结束，我还能抓漏吗？</strong>
        </p>
        <p>
          不能。倒计时只决定<b>最早何时可以抓漏</b>
          ，不会延长机会。下家主动出牌或摸牌后，上一人的抓漏机会就结束了。
        </p>
      </>
    ),
  },
];
export default chapters;
