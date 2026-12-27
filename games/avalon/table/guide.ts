import cover from '../../../assets/games/avalon/cover.webp?url';
import mordred from '../../../assets/games/avalon/mordred.webp?url';
import oberon from '../../../assets/games/avalon/oberon.webp?url';
import crown from '../../../assets/games/avalon/table/crown-v1.svg?url';
import poll from '../../../assets/games/avalon/table/poll-v1.svg?url';
import cup from '../../../assets/games/avalon/table/cup-v1.svg?url';
import blade from '../../../assets/games/avalon/table/blade-v1.svg?url';

const pages: [string, string, string][] = [
  [
    cover,
    '先认身份，再看线索',
    '5 到 10 人分为亚瑟和莫德雷德两个阵营。每人在自己的屏幕查看并确认身份，途中可再点「身份」私看。盾色只代表席位。点「纪事」能查本局角色构成、每次任务人数和公开票型。',
  ],
  [
    mordred,
    '谁能看见谁',
    '梅林认得邪恶席位，但看不见莫德雷德。派西维尔只知道两位候选人中，一位是梅林，另一位是莫甘娜。忠臣没有额外线索。隐藏梅林的身份，别让刺客猜中。',
  ],
  [
    oberon,
    '奥伯伦的例外',
    '刺客、莫甘娜、爪牙和莫德雷德知道同伴的席位，无法分辨同伴的角色。7 人和 10 人局有奥伯伦，他与其他邪恶互不认识，但梅林能看见他。9 人和 10 人局有莫德雷德。',
  ],
  [
    crown,
    '戴王冠的人组队',
    '队长按任务人数点选骑士，再点可撤下。队长可选自己。确认提名后才公开队伍。由队长逆时针下一席开始发言，每人一次，队长最后。说完点「发言完成」，只有电脑管理端能跳过当前席。',
  ],
  [
    poll,
    '全员密投，过半才出发',
    '包括队长在内，每人投赞成或反对，投票后不能改。收齐后逐席揭晓，赞成必须超过总人数一半。平票也否决。被否决后下一席接任队长，重组同一次任务。连续五队被否决，邪恶立即获胜。',
  ],
  [
    cup,
    '队员匿名交牌',
    '只有出征队员交任务牌。亚瑟阵营只能交成功，邪恶可交成功或失败。通常一张失败牌就会让任务失败，唯有 7 人及以上的第四次任务需要至少两张。收齐后只公布失败牌数与结果，连续否决次数归零，下一席接任队长。',
  ],
  [
    blade,
    '刺杀与胜负',
    '任务失败三次，邪恶获胜。成功三次，公开刺客席位。刺客只能从可选席位中指认梅林，再确认刺杀。已知的邪恶同伴不能选。刺中梅林则邪恶胜，其他情况亚瑟阵营胜。最后公开全部身份。',
  ],
];
export default pages;
