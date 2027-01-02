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
          使用 108 张牌。每人抽一张，数字最大者发牌，行动牌算
          0。洗回全部牌后，从发牌者左手边开始，顺时针每人发 7 张。
        </p>
        <p>
          余牌组成<dfn>牌库</dfn>
          。翻开顶牌，作为弃牌堆的第一张牌。通常由发牌者左手边的玩家先出，再按顺时针方向轮流行动。若翻出行动牌，先按“行动牌”处理。
        </p>
        <h4>回合流程</h4>
        <ol>
          <li>
            <b>出一张牌</b>
            。所出的牌须与当前颜色、数字或符号中的一项相同，也可以按规则打出变色或
            +4。
          </li>
          <li>
            <b>或摸一张牌</b>
            。即使有牌可出也可以摸牌。若摸到的牌能出，可以立即打出，也可以保留。摸牌后本回合
            <mark>不能改出原有的手牌</mark>。
          </li>
          <li>
            结清行动牌的效果，轮到当前方向的下一位玩家。出牌后只剩一张手牌时，必须喊
            UNO。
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
        <p>下一位玩家失去一个回合。</p>
        <h4>{terms.reverse}</h4>
        <p>顺时针改为逆时针，逆时针改为顺时针。</p>
        <h4>{terms.two}</h4>
        <p>
          下一位玩家摸两张并跳过回合。若开启补牌传递，可按“补牌与质疑”接牌。
        </p>
        <h4>{terms.wild}</h4>
        <p>
          轮到自己出牌时，即使有同色牌也可以打出，指定接下来的颜色，也可以选原来的颜色。
        </p>
        <h4>{terms.four}</h4>
        <p>
          指定颜色，下一位玩家摸四张并跳过回合。只有出牌前手中
          <b>没有当前颜色的牌</b>才合规。下家有权质疑。
        </p>
        <p data-rule-block="special">
          两人对局时，打出跳过或反转后，仍由出牌者继续行动。对方接受罚牌并跳过回合后，也由出牌者继续。
        </p>
        <h4>开局牌</h4>
        <dl>
          <dt>跳过或 +2</dt>
          <dd>
            由发牌者左手边的玩家承受效果。开启补牌传递时，开局的 +2 也可传递。
          </dd>
          <dt>反转</dt>
          <dd>发牌者先出，然后逆时针进行。</dd>
          <dt>变色</dt>
          <dd>首位玩家指定颜色，接着由他出牌。</dd>
          <dt>+4</dt>
          <dd>重新翻一张开局牌，把 +4 洗回牌库。</dd>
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
          出 +4
          的人可以冒险诈唬。只有数字或符号相同，颜色不同，不算违规。质疑时，只有质疑者能查看当时的手牌证据。
        </p>
        <ul>
          <li>
            <b>接受</b>。下家摸足累计张数并跳过回合。
          </li>
          <li>
            <b>质疑成功</b>
            。出牌者有原颜色的牌，由他承担全部罚牌。质疑者照常出牌。
          </li>
          <li>
            <b>质疑失败</b>。质疑者除累计张数外再摸 <em>2 张</em>，并跳过回合。
          </li>
        </ul>
        <aside>
          <h4>示例</h4>
          <p>
            图中原来是黄色。2 号玩家出 +4 改为红色，手里还留着黄色跳过。3
            号玩家质疑成功，2 号玩家摸四张，3 号玩家按红色出牌。
          </p>
        </aside>
        <h4>补牌传递</h4>
        <p data-rule-block="note">
          经典规则中不能用另一张牌抵罚。TableMax
          默认开启“补牌传递”，开局前可以关闭。
        </p>
        <p>
          面对{terms.two}，可接任意颜色的 +2，也可接 +4 并选色。面对 +4，
          <mark>只能再接 +4</mark>
          。每接一张，把张数累加后传给下一家。接牌即放弃质疑上一张 +4 的机会。
        </p>
        <p>
          质疑只查最后一张 +4。例如 +2 后接 +4，累计六张。质疑成功，最后出 +4
          的人摸六张。质疑失败，质疑者摸八张。
        </p>
        <p data-rule-block="special">
          有人出完手牌就停止传递。末张是 +2 时，下家直接补足累计张数。末张是 +4
          时，下家仍可接受或质疑。
        </p>
      </>
    ),
  },
  {
    label: '分数结算',
    title: 'UNO 宣告与分数结算',
    lead: (
      <>
        打出倒数第二张牌时要喊 UNO。若被其他玩家先抓到漏喊，罚摸 <em>2 张</em>。
      </>
    ),
    body: (
      <>
        <h4>宣告与抓漏</h4>
        <p>
          出牌后本人可以立即补喊。其他玩家要等抓漏倒计时结束才可抓漏。补喊和抓漏以先被确认的一方为准。
        </p>
        <p>
          下一次主动出牌、摸牌或回应罚牌时，抓漏机会结束。自动补牌不结束这次机会。若无人抓漏，不会自动处罚。
        </p>
        <p data-rule-block="note">
          默认等待 0.5 秒。开局前可设为 0 至 5 秒。下家不必等倒计时结束才行动。
        </p>
        <h4>小局得分</h4>
        <p>
          先出完手牌的人赢得小局。先结清末张牌引起的罚摸，再把其他玩家的手牌点数全部计给赢家。
        </p>
        <dl>
          <dt>数字牌</dt>
          <dd>按牌面数字计分。</dd>
          <dt>跳过、反转、+2</dt>
          <dd>每张 20 分。</dd>
          <dt>变色、+4</dt>
          <dd>每张 50 分。</dd>
        </dl>
        <h4>大局胜负</h4>
        <p>
          有人累计达到 500 分即获胜。否则顺时针换下一位玩家发牌，开始下一小局。
        </p>
        <small>以 Mattel G7942 经典版为准，TableMax 支持 2 至 6 人。</small>
      </>
    ),
  },
];
export default chapters;
