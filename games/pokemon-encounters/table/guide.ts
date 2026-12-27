import { abilityDescriptions } from './ability-descriptions';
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
  [mew, '梦幻换牌（2 分）', abilityDescriptions['special-mew']],
  [rocket, '火箭队掷币（12 分）', abilityDescriptions['special-team-rocket']],
  [zapdos, '闪电鸟接力（10 分）', abilityDescriptions['special-zapdos']],
  [snorlax, '卡比兽交换（10 分）', abilityDescriptions['special-snorlax']],
  [charizard, '喷火龙私看（10 分）', abilityDescriptions['special-charizard']],
  [ditto, '逐列计分与百变怪', abilityDescriptions['special-ditto']],
  [
    match,
    '最低分得星，先拿三颗获胜',
    '回合和能力全部处理完，若有人六张全明，立即公开所有牌并结算，不再补回合。最低分者各得一星，下局先手从他们中随机选出。先得到三颗星的人获胜，同时达成则共同获胜。',
  ],
];
export default guide;
