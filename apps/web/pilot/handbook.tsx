import { useEffect, useState } from 'react';
import type { PilotGame } from './contract';
import boat from '../../../assets/games/manila/boat-portrait-v2.webp?url';
import silk from '../../../assets/games/manila/cargo-silk-v2.webp?url';
import pirate from '../../../assets/games/manila/site-pirate-v2.webp?url';
import pilot from '../../../assets/games/manila/site-pilot-v2.webp?url';
import yard from '../../../assets/games/manila/site-shipyard-v2.webp?url';
import insurance from '../../../assets/games/manila/site-insurance-v2.webp?url';
import sun from '../../../assets/games/ra/sun-03.svg?url';
import ra from '../../../assets/games/ra/tiles/ra.webp?url';
import god from '../../../assets/games/ra/tiles/god.webp?url';
import earthquake from '../../../assets/games/ra/tiles/earthquake.webp?url';
import nile from '../../../assets/games/ra/tiles/nile.webp?url';
import pharaoh from '../../../assets/games/ra/tiles/pharaoh.webp?url';

/** Only the first voyage and the first epoch, in the order the choices arise. */
type Notes = [string, string, string][];
const extraBooks = import.meta.glob<{ default: Notes }>(
  '../../../games/*/table/guide.ts',
);
const notes: Partial<Record<PilotGame, Notes>> = {
  manila: [
    [
      silk,
      '争港务长',
      '每人从 30 比索和两张秘密股份开始。轮到你，抬高报价或退出本次竞价。最高者付款，全过则前任留任。缺现金时由本人挑股份质押，每张借 12，赎回付 15 并公开这张股。',
    ],
    [
      boat,
      '选货与派遣',
      '港务长可买一张股票，按行情付钱，最低 5。四种货选三种，每船起点在 0 至 5 之间，三船合计 9。港务长先派人，每次一名。三人局首掷前派两轮，其余每次掷骰前一轮。放弃派遣就不再参加本航次后续派遣。',
    ],
    [
      pirate,
      '第 13 格',
      '每艘船按对应骰子前进，超过 13 进港。第二掷后刚好在 13，可从海盗船长起依次免费登上有空位的货船，也可留守。第三掷后停在 13，若有海盗就由他们分红，原船员失去收益，海盗船长决定送港还是送修。没有海盗则直接进港。',
    ],
    [
      pilot,
      '最后领航',
      '最后一次派遣后，小领航可把一船前移或后退 1 格，再由大领航移动一船至多 2 格，或两船各 1 格。可少用或不用。领航停在 13 不触发海盗，超过 13 直接进港。',
    ],
    [
      yard,
      '谁能分到钱',
      '普通进港船的同伙平分钱。肉豆蔻 24、丝绸 30、人参 18、翡翠 36。港口和船坞按实际抵达数量依次启用 A、B、C，岗位分别收入 6、8、15。实际进港的货物行情升一档。',
    ],
    [
      insurance,
      '保险与交接',
      '保险免派遣费，先收 10。结清其他收益后，承担每艘送修船的费用，无人占位也要赔，自己的坞位免自付。现金不足先由本人质押，授信用尽仍不足由银行补齐。首航结清后可看下一航次的起点。',
    ],
  ],
  ra: [
    [
      ra,
      '抽石板，或喊拉',
      '持有最高太阳盘的玩家先手，不算中央盘。普通石板放入最左空位。抽到拉就推进拉轨，未到尽头时开拍。也可主动喊拉开拍，不推进拉轨。八格全满时不能再抽。',
    ],
    [
      sun,
      '只交出赢家的盘',
      '从发起者的下一席起，每人只出一次，须高于当前最高价，也可跳过。发起者最后出价。最高者收下整行石板，把出价盘交到中央，拿走原中央盘并翻面停用。落败者保留出价盘。下一手从发起者的下家起算，跳过无盘者。',
    ],
    [
      ra,
      '没人出价时',
      '主动喊拉且未满行，其他人都过，发起者必须出。满行主动喊拉后全过就清空整行。抽到拉开拍而全过，石板全部保留。后两种情形都不换中央盘。',
    ],
    [
      god,
      '神明换取石板',
      '花一枚自己的神明，可取走行中一枚非神明石板，不消耗太阳盘。每次拿完先处理可能遇到的灾难，随后可继续使用神明，也可结束这次行动。',
    ],
    [
      earthquake,
      '先处理灾难',
      '同批石板先全部入手，再从左到右处理灾难。战争弃文明，地震弃纪念物，葬礼弃法老，旱灾先弃洪水再弃尼罗河。每次最多弃两枚，存在会影响结果的选择就由本人决定。',
    ],
    [
      nile,
      '时代结束',
      '2、3、4、5 人分别在第 6、8、9、10 枚拉时直接结算，不再开拍。最后一枚可用盘用尽也会结算，须先处理完灾难。只剩一人有盘时仍可继续行动。',
    ],
    [
      pharaoh,
      '分数与去留',
      '每人从 10 分开始。法老最多加 5、最少减 2，全部相同不计。每枚未用神明加 2、黄金加 3。至少有一枚洪水才计算洪水与尼罗河总数。文明按种类数从 0 至 5 种分别计 −5、0、0、5、10、15。总分最低为 0。法老、尼罗河和纪念物留下，其余弃置。所有盘恢复可用，最高盘持有人接手。',
    ],
  ],
};
export function Handbook({ game }: { game: PilotGame }) {
  const [extra, load] = useState<{ id: PilotGame; items: Notes }>();
  useEffect(() => {
    const book = extraBooks['../../../games/' + game + '/table/guide.ts'];
    if (!book) return;
    let live = true;
    void book()
      .then(({ default: items }) => {
        if (live) load({ id: game, items });
      })
      .catch(() => {
        if (live) load({ id: game, items: [] });
      });
    return () => {
      live = false;
    };
  }, [game]);
  const pages = notes[game] ?? (extra?.id === game ? extra.items : undefined);
  if (!pages) return <p role="status">正在取游戏说明…</p>;
  if (!pages.length) return <p role="alert">未能打开本地说明，请重新进入。</p>;
  return (
    <div className="pilot-guide">
      {pages.map(([icon, heading, copy]) => (
        <section key={heading}>
          <img src={icon} alt="" />
          <div>
            <h3>{heading}</h3>
            <p>{copy}</p>
          </div>
        </section>
      ))}
    </div>
  );
}
