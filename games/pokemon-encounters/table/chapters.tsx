import type { GuideChapter } from '@tablemax/web-host';
import draw from '../../../assets/games/pokemon-encounters/rules/play-examples/draw.jpg?url';
import score from '../../../assets/games/pokemon-encounters/rules/play-examples/score.jpg?url';
import { AbilityEntry, CardName, powerPictures } from './RuleCards';
import { TrioMatte } from './Pieces';
import { original } from '../variants/original';

const chapters: GuideChapter[] = [
  {
    label: '游戏流程',
    title: '游戏流程',
    lead: (
      <>
        每人面前有两行三列共六张场地牌。小局结束时，<b>总分最低</b>
        的玩家获得一颗星。先集齐 <em>{original.winningRounds} 颗星</em>{' '}
        的玩家赢得大局。
      </>
    ),
    figure: {
      src: draw,
      alt: '左侧是牌库和弃牌堆顶的胖丁，右侧场地只翻开了左上角的皮卡丘',
      caption: '玩家可选择弃牌堆顶的胖丁，或从左侧牌库摸一张牌。',
      wide: true,
    },
    body: (
      <>
        <h4>游戏准备</h4>
        <p>
          首局随机决定先手。洗匀 <em>{original.cardCount} 张牌</em>，每人发
          <em>六张</em>，面朝下摆好。余牌叠成<dfn>牌库</dfn>
          ，翻开顶牌建立<dfn>弃牌堆</dfn>
          ，不发动能力。每人选自己的一张牌翻开，<mark>不得偷看</mark>
          其余五张牌。
        </p>
        <h4>回合流程</h4>
        <p>
          从先手玩家开始，按<b>玩家编号</b>的顺序轮流行动。末号玩家之后轮到 1
          号玩家。
        </p>
        <ol>
          <li>
            <b>摸牌</b>。 从牌库顶摸一张，或拿走弃牌堆顶的明牌。摸到
            <CardName id="special-mew" />、<CardName id="special-team-rocket" />
            或<CardName id="special-zapdos" />
            时，直接按“特殊能力”处理，跳过普通替换。
          </li>
          <li>
            <b>替换</b>。
            选自己的一张明牌或暗牌，把新牌正面朝上放在原位。换出的牌翻到正面，放上弃牌堆顶。若从牌库摸来的是普通牌、
            <CardName id="special-ditto" />
            或可选发动的能力牌，也可以不做替换，直接弃掉新牌。 从弃牌堆拿的牌
            <mark>不能直接弃掉</mark>。
          </li>
          <li>
            <b>特殊效果</b>。 若刚换入
            <CardName id="special-charizard" />或
            <CardName id="special-snorlax" />
            ，决定是否使用能力。传牌、补牌或查看暗牌都要处理完，才检查小局是否结束。
          </li>
        </ol>
        <h4>小局结算</h4>
        <p>
          本回合的所有效果处理完后，只要有一人场上的<b>六张牌全部翻开</b>
          ，小局就结束。 其余玩家
          <mark>不再行动</mark>。
          翻开所有暗牌，按“分数结算”计算各自的总分。并列最低者各得一颗星。
        </p>
        <h4>大局胜负</h4>
        <p data-rule-block="special">
          若多人同时集齐<em>三颗星</em>
          ，他们共同获胜。若无人达标，收齐全部牌重新洗牌，由本小局赢家先手。赢家有多人时，从中随机选一人。
        </p>
        <p data-rule-block="note">
          四人局从 3 号玩家开始时，行动顺序为 3 号、4 号、1 号、2 号。六人局为
          TableMax 扩展玩法。
        </p>
      </>
    ),
  },
  {
    label: '分数结算',
    title: '分数结算',
    lead: (
      <>
        <strong>同一列</strong>的两张牌分值相同即为<dfn>配对</dfn>，整列计{' '}
        <em>0 分</em>
        。配对只比分值，不限宝可梦的种类。未配对的两张牌分值相加，负分照算。三列之和为场地总分。
      </>
    ),
    figure: {
      src: score,
      alt: '上排 3、9、7，下排 8、百变怪、9。百变怪复制右边的 9，三列分别得 11、0、16 分。',
      caption: '下排中间是百变怪。牌角的 9 是它这次复制的分值。',
    },
    body: (
      <>
        <h4>
          <CardName id="special-ditto" />
          计分
        </h4>
        <p>
          <CardName id="special-ditto" />
          只能复制<b>同一行相邻</b>
          的一张牌。若相邻的牌也是
          <CardName id="special-ditto" />
          ，可沿同一行继续复制，直到取得分值。结算时，系统为场上的
          <CardName id="special-ditto" />
          选出
          <b>总分最低</b>的组合。
        </p>
        <h4>示例</h4>
        <p>
          左列 3 加 8 得 <em>11 分</em>，右列 7 加 9 得 <em>16 分</em>
          。<CardName id="special-ditto" />
          位于下排中间，可复制左边的 8 或右边的 9。
        </p>
        <dl>
          <dt>复制左边的 8</dt>
          <dd>
            中列是 9 和 8，得 <em>17 分</em>。合计 <em>11＋17＋16＝44 分</em>。
          </dd>
          <dt>复制右边的 9</dt>
          <dd>
            中列两个 9 配对，得 <em>0 分</em>。合计 <em>11＋0＋16＝27 分</em>。
          </dd>
        </dl>
        <p>
          <CardName id="special-ditto" />
          复制 9，与上方的 9 配对，总分减少 <em>17 分</em>。
        </p>
      </>
    ),
  },
  {
    label: '特殊能力',
    title: '特殊能力',
    lead: (
      <>
        玩家在自己的回合从牌库或弃牌堆顶摸到能力牌时，按下列规则处理。
        传来、换来和补入的牌<mark>不连锁发动</mark>。
      </>
    ),
    pictures: powerPictures,
    body: (
      <>
        <TrioMatte id="pk-guide-matte" />
        <h4>强制能力</h4>
        <AbilityEntry id="special-team-rocket" />
        <AbilityEntry id="special-mew" />
        <AbilityEntry id="special-zapdos" />
        <p data-rule-block="note">
          四人局中，3 号玩家发动
          <CardName id="special-zapdos" />
          ，4 号、1 号、2 号依次接牌。若 3 号玩家发动
          <CardName id="special-team-rocket" />
          并掷出皮卡丘面，则由 3 号、4 号、1 号、2 号依次补牌。
        </p>
        <h4>可选能力</h4>
        <AbilityEntry id="special-charizard" />
        <AbilityEntry id="special-snorlax" />
        <h4>结算能力</h4>
        <AbilityEntry id="special-ditto" />
      </>
    ),
  },
  {
    label: 'Q&A',
    title: 'Q&A',
    lead: null,
    body: (
      <>
        <h4>弃牌堆取牌</h4>
        <p>
          <strong>被替换到弃牌堆的能力牌，再次从堆顶拿到时还能发动吗？</strong>
        </p>
        <p>
          可以。玩家在自己的回合从弃牌堆顶取牌，仍须按该牌的时机处理，
          <mark>不能直接弃掉</mark>。
        </p>
        <ul>
          <li>
            <b>强制能力</b>在摸到时<mark>必须执行</mark>。
          </li>
          <li>
            <b>可选能力</b>在换入后可以发动。若换入
            <CardName id="special-charizard" />
            后已没有暗牌，则跳过查看。
          </li>
          <li>
            <b>结算能力</b>只在计分时生效。
            <CardName id="special-ditto" />
            换入时不复制分值。
          </li>
        </ul>
        <h4>传牌与补牌</h4>
        <p>
          <strong>
            <CardName id="special-zapdos" />
            传牌过程中，换入的卡牌能发动特殊能力吗？
          </strong>
        </p>
        <p>
          <mark>不能。</mark>接到的牌、
          <CardName id="special-mew" />
          换来的牌和
          <CardName id="special-team-rocket" />
          补入的牌都不发动主动能力。
          <CardName id="special-ditto" />
          在结算时仍按规则计分。
        </p>
        <h4>小局结束时机</h4>
        <p>
          <strong>传牌时已有玩家的六张牌全部翻开，还要继续传牌吗？</strong>
        </p>
        <p>
          <b>要。</b>最后一人把换出的牌放到弃牌堆底后，才检查小局是否结束。用
          <CardName id="special-mew" />
          换开对方最后一张暗牌，也要先完成自己场地上的第二次替换。
        </p>
        <h4>牌库耗尽</h4>
        <p>
          <strong>牌库耗尽重新洗牌时，还需要保留弃牌堆顶的明牌吗？</strong>
        </p>
        <p>
          <mark>不留。</mark>
          下次需要从空牌库取牌时，把整个弃牌堆洗匀，作为新的牌库。
        </p>
      </>
    ),
  },
];
export default chapters;
