import opening from '../../../assets/games/modern-art/rules/illustrations-v2/hand-to-auction.webp?url';
import open from '../../../assets/games/modern-art/rules/illustrations-v2/auction-open.webp?url';
import once from '../../../assets/games/modern-art/rules/illustrations-v2/auction-once.webp?url';
import sealed from '../../../assets/games/modern-art/rules/illustrations-v2/auction-sealed.webp?url';
import fixed from '../../../assets/games/modern-art/rules/illustrations-v2/auction-fixed.webp?url';
import pair from '../../../assets/games/modern-art/rules/illustrations-v2/auction-double.webp?url';
import trigger from '../../../assets/games/modern-art/rules/illustrations-v2/round-trigger.webp?url';
import value from '../../../assets/games/modern-art/rules/illustrations-v2/history-value.webp?url';
import closing from '../../../assets/games/modern-art/rules/illustrations-v2/settlement.webp?url';

const guide: [string, string, string][] = [
  [
    opening,
    '轮流拍卖',
    '3 至 5 人各有 100 现金，最多拍四轮。最后现金最多的人赢。从首席开始，从手牌选一幅上拍，角标决定拍法。得主收画，付款给拍卖师。拍卖师自购时付给银行。下一位从拍卖师左手边顺时针找，跳过无手牌者。空手仍能竞拍。',
  ],
  [
    open,
    '公开拍卖',
    '随时加价，必须高于当前价。其余人都选「不加价」后，出价最高的人买下画。有人加价，刚才放弃的人也能重新出价。无人出价则拍卖师免费取画。进度条只作提醒。',
  ],
  [
    once,
    '一轮拍卖',
    '从拍卖师左手边起，每人只有一次机会。可以加价或放弃，拍卖师最后报价。最高者得画，无人出价则拍卖师免费收下。报价须用整数，不能超过手头现金。',
  ],
  [
    sealed,
    '暗标拍卖',
    '每人密封一个金额，0 表示不投。提交后不能改，全员提交才一起揭晓。同为最高时，优先拍卖师，再顺时针找第一位。全是 0 时拍卖师免费收下。',
  ],
  [
    fixed,
    '定价拍卖',
    '拍卖师挂出一个自己付得起的价格，允许定为 0。从左手边顺时针问，第一位同意者买走。全都放弃，拍卖师必须按标价向银行自购。',
  ],
  [
    pair,
    '双拍卖',
    '拍卖师可先添一幅同画家、非双拍的画。放弃后顺时针询问。补画者接任拍卖师，按新画的方式把两幅一起拍，独收全部货款，下一次从其左侧出画。没人加入则原拍卖师免费取画。',
  ],
  [
    trigger,
    '第五幅立刻封馆',
    '任一画家本轮第 5 幅一上拍就结算，不成交。首幅触发则不能再补，补画触发则两幅都计热度、都不成交。所有手牌耗尽时，最后一组也不成交，结算并结束。',
  ],
  [
    value,
    '画作如何估价',
    '有画上拍才参与排名，按本轮上拍数从高到低，同数按行情表从上往下优先。前三名分别增加 30、20、10。入围才兑付累计价值。例如前轮加 20，本轮第二则每幅兑付 40。本轮落榜兑付 0，旧价值保留。',
  ],
  [
    closing,
    '清算和补画',
    '每轮收藏按每幅兑付换成现金并移出，手牌保留。3、4、5 人开局各拿 10、9、8 幅，第二及第三轮分别补 6、4、3 幅，第四轮不补。终局才公开各席现金，最高者共同获胜。画作是 TableMax 原创演绎。',
  ],
];
export default guide;
