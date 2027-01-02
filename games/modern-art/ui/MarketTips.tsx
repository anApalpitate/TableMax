import { Cash, AuctionBadge } from './Notation';
import { useEffect, useState } from 'react';

const tips = [
  '第 5 幅上拍，立即结算且不成交',
  '数量相同，市场左侧画家优先',
  '前三名兑现历史加本轮增值',
  '跌出前三兑 0，历史价值保留',
  '双重拍卖补到第 5 幅，两幅不成交',
  '别人补画，接任拍卖师收款',
  '收藏每轮清空，手牌跨轮保留',
  '前三名增值 30／20／10',
];

export function MarketTips() {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const restart = () => {
      clearInterval(timer);
      if (!document.hidden && !hovered)
        timer = setInterval(() => setIndex((n) => (n + 1) % tips.length), 7000);
    };
    restart();
    document.addEventListener('visibilitychange', restart);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', restart);
    };
  }, [hovered]);
  return (
    <div
      className="ma-market-tips"
      aria-label="拍卖提示"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span aria-hidden="true">◇</span>
      <p key={index} title={tips[index]}>
        {index === 7 ? (
          <>
            前三名增值 <Cash>30／20／10</Cash>
          </>
        ) : index === 4 ? (
          <>
            <AuctionBadge kind="double" />
            补到第 5 幅，两幅不成交
          </>
        ) : (
          tips[index]
        )}
      </p>
    </div>
  );
}
