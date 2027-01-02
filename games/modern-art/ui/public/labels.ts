import type { AuctionKind } from '../view';

export const auctionNames: Record<AuctionKind, string> = {
  open: '公开拍卖',
  once: '顺序拍卖',
  sealed: '暗标拍卖',
  fixed: '一口价',
  double: '双重拍卖',
};
export const auctionMarks: Record<AuctionKind, string> = {
  open: '↗',
  once: '①',
  sealed: '✉',
  fixed: '$',
  double: 'Ⅱ',
};
export const money = (amount: number) =>
  `${amount.toLocaleString('zh-CN')} 千元`;

export const entranceThemes: Record<
  AuctionKind,
  { color: string; line: string }
> = {
  open: { color: '#dc782c', line: '自由加价，一锤定音' },
  once: { color: '#3094c4', line: '顺时针出价，每人一次机会' },
  sealed: { color: '#9361c5', line: '秘密落笔，同时揭标' },
  fixed: { color: '#cf9e32', line: '拍卖师定价，顺时针询问' },
  double: { color: '#33826d', line: '同一画家，两幅联拍' },
};
