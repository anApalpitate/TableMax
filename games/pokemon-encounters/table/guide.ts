import setup from '../../../assets/games/pokemon-encounters/rules/illustrations-v1/setup-v1.webp?url';
import turn from '../../../assets/games/pokemon-encounters/rules/illustrations-v1/turn-v1.webp?url';
import mew from '../../../assets/games/pokemon-encounters/rules/illustrations-v1/mew-v1.webp?url';
import rocket from '../../../assets/games/pokemon-encounters/rules/illustrations-v1/rocket-v1.webp?url';
import zapdos from '../../../assets/games/pokemon-encounters/rules/illustrations-v1/zapdos-v1.webp?url';
import snorlax from '../../../assets/games/pokemon-encounters/rules/illustrations-v1/snorlax-v1.webp?url';
import charizard from '../../../assets/games/pokemon-encounters/rules/illustrations-v1/charizard-v1.webp?url';
import ditto from '../../../assets/games/pokemon-encounters/rules/illustrations-v1/ditto-v1.webp?url';
import match from '../../../assets/games/pokemon-encounters/rules/illustrations-v1/match-v1.webp?url';

const guide: [string, string, string][] = [
  [
    setup,
    '每人六张，先翻一张',
    '2 至 6 人使用 56 张牌。随机决定首位，每人面朝下摆两行三列，另翻一张作弃牌堆的顶牌。每人选自己的一张翻开，起始弃牌和初次翻牌都不发动能力。小局总分越低越好。',
  ],
  [
    turn,
    '顺时针取一张',
    '从牌库取牌，可以直接弃掉或换入自己的任意一格。从弃牌顶取牌，必须换入。取到的牌立即公开，换入朝上，换出的牌翻开置于弃牌顶。牌库用完又要摸牌时，重洗整堆弃牌。三种强制能力优先执行。',
  ],
  [
    mew,
    '梦幻换牌（2 分）',
    '必须用梦幻换走一位朋友场地上的一张明牌或暗牌。你再用得到的牌换入自己的任意一格，把换出的牌公开放到弃牌顶。两步都由你选位，转移的牌不发动能力。',
  ],
  [
    rocket,
    '火箭队掷币（12 分）',
    '取到时立即掷币。喵喵面须把火箭队换入自己的场地。皮卡丘面由你选一格，全员同一格的牌和新摸的火箭队都放到弃牌底。从你开始顺时针补入明牌，补牌不发动能力。',
  ],
  [
    zapdos,
    '闪电鸟接力（10 分）',
    '必须先换入自己场地，把换出的牌传给顺时针下一位。其余每人各接一次，自己选位换入，继续传出旧牌。最后一人换出的牌放在弃牌底。传来的牌不发动能力。',
  ],
  [
    snorlax,
    '卡比兽交换（10 分）',
    '本回合新取到并换入卡比兽后，可以交换自己场地上的任意两张牌，也可以放弃。可以选刚放入的卡比兽。交换时明牌仍是明牌，暗牌仍是暗牌。',
  ],
  [
    charizard,
    '喷火龙私看（10 分）',
    '本回合新取到并换入喷火龙后，可以私下看一张自己的暗牌，也可以放弃。看完收起，牌仍然朝下，不会公开。没有暗牌时跳过。',
  ],
  [
    ditto,
    '逐列计分与百变怪',
    '同列两张分值相同就整列计零，否则两张相加。百变怪复制同一行左边或右边紧邻的分值，可经另一张百变怪找到数字。系统同时考虑所有复制与配对，自动选取六张牌合计最低的方案。',
  ],
  [
    match,
    '最低分得星，先拿三颗获胜',
    '回合和能力全部处理完，若有人六张全明，立即公开所有牌并结算，不再补回合。最低分者各得一星，下局先手从他们中随机选出。先得到三颗星的人获胜，同时达成则共同获胜。',
  ],
];
export default guide;
