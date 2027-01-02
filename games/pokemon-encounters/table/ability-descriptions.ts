import { abilityMark } from '../ui/ability-mark';
import type { Face } from './field';

export function abilityTiming(card: Face) {
  if (card.categoryId === 'special-ditto') return '结算时复制';
  return abilityMark(card)?.kind === 'optional' ? '可选发动' : '必须发动';
}

// Keep the reference album and the illustrated guide in sync.
export const abilityDescriptions = {
  'special-mew':
    '必须用梦幻换走另一位玩家场地上的一张明牌或暗牌。你再用得到的牌换入自己的任意一格，把换出的牌公开放到弃牌堆顶。两步都由你选位，转移的牌不发动能力。',
  'special-team-rocket':
    '摸到后立即掷硬币。喵喵面，须把火箭队换入自己的场地。皮卡丘面，由你选一格，全员同一格的牌和火箭队均放到弃牌堆底。从你本人开始按编号递增各补一张明牌，末号后回到 1 号。补牌不发动能力。',
  'special-zapdos':
    '将闪电鸟换入自己的场地，把换出的牌传给下一号玩家。按编号递增传牌，末号后回到 1 号。其余每人各接一次，自己选位换入，继续传出旧牌。最后一人换出的牌放在弃牌堆底。传来的牌不发动能力。',
  'special-snorlax':
    '本回合新取到并换入卡比兽后，可以交换自己场地上的任意两张牌，也可以放弃。可以选刚放入的卡比兽。交换时明牌仍是明牌，暗牌仍是暗牌。',
  'special-charizard':
    '本回合新取到并换入喷火龙后，可以私下看一张自己的暗牌，也可以放弃。看完收起，牌仍然朝下，不会公开。没有暗牌时跳过。',
  'special-ditto':
    '同列两张分值相同就整列计零，否则两张相加。百变怪复制同一行左边或右边紧邻的分值，可经另一张百变怪找到数字。系统同时考虑所有复制与配对，自动选取六张牌合计最低的方案。',
} as const;
