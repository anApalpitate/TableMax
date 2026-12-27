import board from '../../../assets/games/ra/table/auction-board.webp?url';
import boat from '../../../assets/games/ra/table/sun-boat.webp?url';
import eye from '../../../assets/games/ra/table/rulebook-illustration.webp?url';
import ra from '../../../assets/games/ra/tiles/ra.webp?url';
import god from '../../../assets/games/ra/tiles/god.webp?url';
import earthquake from '../../../assets/games/ra/tiles/earthquake.webp?url';
import flood from '../../../assets/games/ra/tiles/flood.webp?url';
import temple from '../../../assets/games/ra/tiles/temple.webp?url';

const guide: [string, string, string][] = [
  [
    board,
    '三个时代，积累最多分',
    '2–5 人，各从 10 分开始。持最高太阳盘者先手，中央盘不参与。抽一枚石板、喊拉开拍，或用神明取走拍品。有可用盘才进入行动轮次。拍卖行八格满时无法再抽。',
  ],
  [
    boat,
    '出价盘与中央盘交换',
    '由发起者的下一席开始，依序每人一次出价机会，发起者最后。出价须超过当前最高价，也可跳过。赢家收下整行石板，将出价盘放到中央，并收回原中央盘，本时代停用。其他玩家不失去太阳盘。下一轮从发起者的下一席起数。',
  ],
  [
    ra,
    '无人出价与拉轨尽头',
    '抽到拉开拍且全过，石板留在原位。满行喊拉后全过，整行弃置。未满时主动喊拉，若其他人全过，发起者必须出盘。2、3、4、5 人分别在第 6、8、9、10 枚拉时直接结算。',
  ],
  [
    god,
    '神明可换取一枚非神明',
    '花掉一枚自己持有的神明，取走一枚非神明拍品，原槽留空。可以接续消耗更多神明。每次换牌遇到灾难时，先处理灾难再决定是否继续。',
  ],
  [
    earthquake,
    '灾难依拍品顺序处理',
    '拿齐成交牌后，从左至右处理灾难。战争弃文明，地震弃纪念物，葬礼弃法老，旱灾优先弃洪水再弃尼罗河。每次最多两枚，刚拿到的也在候选中。需要选择时由本人确认。',
  ],
  [
    flood,
    '结算后交接石板和太阳盘',
    '拉轨到尽头或全部可用盘耗尽时，先处理完灾难再结算。法老、尼罗河和纪念物带入下一时代，其他板块弃置。所有个人太阳盘恢复可用，中央盘留在原位，新首席由最高个人盘决定。',
  ],
  [
    eye,
    '每个时代结算法老、神明、黄金、河流与文明',
    '法老数量最多加 5、最少减 2，并列同奖同罚，全等不计。未用神明每枚加 2，黄金每枚加 3。至少有一枚洪水时，洪水和尼罗河每枚加 1。文明按不同种类计分，0 至 5 种依次为 −5、0、0、5、10、15。累计分最低为 0。',
  ],
  [
    temple,
    '第三时代加计纪念物和太阳盘',
    '1 至 6 种纪念物每种 1 分，7 或 8 种加 10 或 15。同种达到 3、4、5 枚另加 5、10、15。比较各席全部个人盘值总和，最高加 5、最低减 5，全等不计。总分相同按个人最高单枚盘决定，中央盘除外。开局可选择公开计分，终局公开名次。',
  ],
];

export default guide;
