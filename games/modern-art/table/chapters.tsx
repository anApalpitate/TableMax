import type { GuideChapter } from '@tablemax/web-host';
import offer from '../../../assets/games/modern-art/rules/play-examples/offer.jpg?url';
import pair from '../../../assets/games/modern-art/rules/play-examples/pair.jpg?url';
import market from '../../../assets/games/modern-art/rules/play-examples/market.jpg?url';
import { AuctionBadge, Cash } from '../ui/Notation';

const chapters: GuideChapter[] = [
  {
    label: '流程',
    title: '游戏流程',
    lead: (
      <>
        每位玩家经营一家美术馆，拍卖手中的画作，并在每轮结束时将<dfn>收藏</dfn>
        卖给银行。经过 <em>四轮</em> 拍卖，<b>现金最多</b>的玩家获胜。
      </>
    ),
    figure: {
      src: offer,
      alt: '1 号玩家选中 Rafael 的第 16 号作品，画下方标有双重拍卖',
      caption: '1 号玩家选中 Rafael 16。画框下方的符号表示双重拍卖。',
    },
    body: (
      <>
        <h4>游戏准备</h4>
        <p>
          每人领取 <Cash>100</Cash> 现金。钞票捆图标表示金额。洗匀五位画家的{' '}
          <em>70 幅</em>画，按玩家人数发牌。手牌是待拍的作品，
          <mark>不能直接算作收藏</mark>
          。手牌张数和收藏公开，手牌内容保密。
        </p>
        <p>
          三人局每人发 <em>10 张</em>，四人局发 <em>9 张</em>，五人局发{' '}
          <em>8 张</em>。由房间内的 <b>1 号玩家</b>担任首位<dfn>拍卖师</dfn>。
        </p>
        <p data-rule-block="note">
          对局期间，每位玩家只能查看自己的现金。成交金额和每轮收入公开。游戏结束后，公开所有玩家的最终现金。
        </p>
        <h4>拍卖流程</h4>
        <p>每轮包含多场拍卖。每场拍卖依下列顺序进行。</p>
        <ol>
          <li>
            <b>出画</b>。 拍卖师从手牌中打出一幅画。若它是同一画家本轮打出的
            <em>第五幅</em>， 本轮立即结束，这幅画<mark>不成交</mark>。
          </li>
          <li>
            <b>竞买</b>。
            按画上的符号决定拍卖方式。拍卖师也能买自己的画。报价用整数，
            <mark>不能超过自己持有的现金</mark>。
          </li>
          <li>
            <b>成交</b>。 买家收下画作，向<b>拍卖师</b>
            付款。拍卖师自己买下时，向<b>银行</b>付款。
          </li>
          <li>
            <b>交接</b>。 从实际主持拍卖的玩家<b>左侧</b>起，<b>顺时针</b>
            由下一位有手牌的人出画。手牌用完的人仍可竞买。
          </li>
        </ol>
        <h4>轮末结算</h4>
        <p>
          按<b>“拍卖升值”</b>
          中的规则计算画价。银行买下所有收藏，结算过的画和最后未成交的画都移出游戏。手牌保留，从最后一位拍卖师左侧继续。
        </p>
        <h4>补牌</h4>
        <p>
          第二轮和第三轮开始前，三人局每人各补 <em>6 张</em>，四人局各补{' '}
          <em>4 张</em>，五人局各补
          <em>3 张</em>。第四轮<mark>不补牌</mark>。
        </p>
        <h4>游戏结束</h4>
        <p>
          第四轮结算后比较现金，<b>数目最高者</b>
          获胜，并列最高者共享胜利。若所有人的手牌提前用完，最后待拍的单幅或两幅画不成交，结算后直接结束游戏。
        </p>
        <small>
          依据 CMON《Modern Art》规则书第 2–5 页。1
          号玩家先手、线上确认、零定价、并列胜利及手牌耗尽时的结算按 TableMax
          约定处理。
        </small>
      </>
    ),
  },
  {
    label: '升值',
    title: '拍卖升值',
    lead: (
      <>
        每轮结束时，银行按<dfn>历轮累计升值</dfn>与<dfn>本轮升值</dfn>之和，收购
        <b>排名前三</b>的画家的作品。其余画家本轮每幅兑付 <Cash>0</Cash>
        ，历轮升值仍保留。
      </>
    ),
    figure: {
      src: market,
      alt: '第二轮行情。Ramon 上拍五幅，旧值 10，本轮加 30，每幅兑付 40。Manuel 上拍一幅，本轮兑付为零。',
      caption: '第二轮结算时，Ramon 每幅兑付 40，Manuel 每幅兑付 0。',
      wide: true,
    },
    body: (
      <>
        <h4>画家排名</h4>
        <p>
          只有本轮有作品上拍的画家参与排名。上拍越多，名次越高。触发轮末的画也计入总数。若数量相同，
          <b>行情表中位置靠上</b>的画家优先。
        </p>
        <h4>本轮升值</h4>
        <p>
          前三名依次升值 <Cash>30</Cash>、<Cash>20</Cash>、<Cash>10</Cash>
          。图中 Ramon、Rafael 和 Sigrid 分别上拍 <em>5、4、3 幅</em>
          ，依此顺序升值。
        </p>
        <h4>收藏兑付</h4>
        <p>
          把每位画家的兑付价乘以你收藏的幅数，再把各项相加。拍卖时付出的买价已经扣过，结算时不再扣。
        </p>
        <aside>
          <h4>兑付示例</h4>
          <p>
            Ramon 上轮升值 <Cash>10</Cash>，本轮再升值 <Cash>30</Cash>，每幅兑付{' '}
            <Cash>10 ＋ 30 ＝ 40</Cash>
            。收藏两幅，共兑付 <Cash>40 × 2 ＝ 80</Cash>。
          </p>
          <p>
            Manuel 虽然已积累 <Cash>30</Cash>
            ，这轮却只上拍一幅，没进前三。因此银行本轮不为他的画付款。
          </p>
        </aside>
      </>
    ),
  },
  {
    label: '拍卖方式',
    title: '拍卖方式',
    lead: (
      <>
        每幅画上的符号决定拍卖方式。前四种方式适用于单幅画作。
        <AuctionBadge kind="double" />
        须先征询补画，再依第二幅画的符号决定拍卖方式。
      </>
    ),
    body: (
      <>
        <h4>
          <AuctionBadge kind="open" />
        </h4>
        <p>
          所有人都能参与，包括拍卖师。出价不分先后，首次出价至少为{' '}
          <Cash>1</Cash>，之后<mark>必须高于当前最高价</mark>。最终价高者得。
        </p>
        <p>
          线上由领先者自动确认，其他人可加价或确认“不加价”。确认后
          <mark>不能再对当前价加价</mark>。其余玩家都确认不加价后成交。
          有人加价后，<mark>原先的确认失效</mark>。例如你在 <Cash>12</Cash>{' '}
          时选择不加价，别人出到 <Cash>15</Cash>，你仍可出到 <Cash>16</Cash>。
        </p>
        <h4>
          <AuctionBadge kind="once" />
        </h4>
        <p>
          从拍卖师左侧起，顺时针每人只有<em>一次</em>
          出价或放弃的机会。首次出价至少为 <Cash>1</Cash>，此后都要高于当前价。
          <b>拍卖师最后决定</b>
          ，可加价买下画作并向银行付款。若拍卖师放弃且有人出价，其他玩家中价高者得。
        </p>
        <h4>
          <AuctionBadge kind="sealed" />
        </h4>
        <p>
          所有人各自秘密报价，填 <Cash>0</Cash> 表示不投标。
          <mark>提交后不得修改</mark>，<b>全员提交后一起揭标</b>
          。若最高价相同，拍卖师在其中就优先得画。否则从拍卖师左侧起，顺时针最先遇到的最高出价者得画。
        </p>
        <p data-rule-block="special">
          <strong>以上三种方式</strong>若全员均未出价，拍卖师免费取得画作。
        </p>
        <h4>
          <AuctionBadge kind="fixed" />
        </h4>
        <p>
          拍卖师报一个自己付得起的价格，线上允许定价为 <Cash>0</Cash>
          。从拍卖师左侧起顺时针逐人询问，<b>第一位接受</b>
          的玩家按原价买下。若无人接受， 拍卖师<mark>必须按原价买下</mark>
          ，向银行付款。
        </p>
        <h4>
          <AuctionBadge kind="double" />
        </h4>
        <p>
          原拍卖师先决定是否补画。没有人补画时，原拍卖师免费取得第一幅画。若有人补画，见“
          <AuctionBadge kind="double" />
          补充说明”。
        </p>
      </>
    ),
  },
  {
    label: '双重拍卖',
    title: '双重拍卖补充说明',
    lead: (
      <>
        两幅画能够开拍时，由<b>补上第二幅画的人</b>主持拍卖。两幅画必须属于
        <b>同一位画家</b>，第二幅
        <mark>
          不能再是
          <AuctionBadge kind="double" />
        </mark>
        。两幅一起卖，只报一个总价。
      </>
    ),
    figure: {
      src: pair,
      alt: 'Rafael 16 和 07 一起上拍。第二幅画把本场拍卖方式定为顺序拍卖。',
      caption:
        '2 号玩家补上 Rafael 07，接任拍卖师。第二幅画的符号决定两幅画的拍卖方式。',
    },
    body: (
      <>
        <h4>补画顺序</h4>
        <p>
          若<AuctionBadge kind="double" />
          牌已是该画家本轮的<em>第五幅</em>，<mark>不再补画</mark>
          ，这幅画不成交。否则，原拍卖师可以先补画。若他放弃，从其左侧起顺时针逐人询问，直到有人补画或全员放弃。
        </p>
        <h4>第五幅画的判定</h4>
        <p data-rule-block="special">
          若补上的第二幅恰好是<em>第五幅</em>，<mark>两幅都不成交</mark>
          ，但都计入本轮排名。例如这位画家已有三幅，打出第四幅后又补上第五幅，没人取得这两幅画，也没人收款。
        </p>
        <h4>画作与货款归属</h4>
        <dl>
          <dt>无人补画</dt>
          <dd>原拍卖师免费取得第一幅画。</dd>
          <dt>自己补画</dt>
          <dd>仍由原拍卖师主持，按第二幅的方式拍卖。</dd>
          <dt>别人补画</dt>
          <dd>
            <dfn>补画者</dfn>接任拍卖师，<b>独收全部货款</b>
            ，原拍卖师不分账。若新拍卖师自己买下，货款交给银行。
          </dd>
        </dl>
        <aside>
          <h4>成交示例</h4>
          <p>
            1 号玩家打出 Rafael 16 后放弃补画。2 号玩家补上 07，按
            <AuctionBadge kind="once" />
            合拍。若 3 号玩家以 <Cash>24</Cash> 买下这两幅画，他只向 2 号玩家付{' '}
            <Cash>24</Cash>。下一场从 3 号玩家开始。
          </p>
        </aside>
        <p>
          下一场拍卖从<b>实际拍卖师的左侧</b>
          开始。若由更远的玩家补画，原拍卖师和新拍卖师之间的玩家就跳过这次出画机会。
        </p>
      </>
    ),
  },
  {
    label: 'Q&A',
    title: 'Q&A',
    lead: null,
    body: (
      <>
        <h4>再次出价</h4>
        <p>
          <strong>我已经确认不加价，其他人又加价了。我还能出价吗？</strong>
        </p>
        <p>
          可以。
          <AuctionBadge kind="open" />
          中，“不加价”只对<b>当前最高价</b>
          有效。有人抬价后，所有人都可以重新决定。
          <AuctionBadge kind="once" />
          中，每人只有<em>一次</em>机会，放弃后不能再出价。
        </p>
        <h4>自购与付款</h4>
        <p>
          <strong>别人替我补画，我又买下了这两幅画。钱交给谁？</strong>
        </p>
        <p>
          交给<b>补画者</b>
          。他接任拍卖师，收取全部成交款。只有实际主持拍卖的人自己买下画作时，才向银行付款。
        </p>
        <h4>第五幅画</h4>
        <p>
          <strong>补上的画正好是第五幅，原先那幅还要拍卖吗？</strong>
        </p>
        <p>
          <mark>两幅都不成交</mark>
          ，也没有人收款。两幅都计入本轮上拍数量，可能改变画家排名和其他收藏的兑付价。
        </p>
        <h4>历史升值</h4>
        <p>
          <strong>
            某位画家上轮第一，这轮没进前三，收藏能按上轮的价格卖吗？
          </strong>
        </p>
        <p>
          不能。本轮每幅兑付 <Cash>0</Cash>
          。过去的升值仍保留，以后重新进入前三时再计入画价。
        </p>
      </>
    ),
  },
];
export default chapters;
