import type { TableProps } from '@tablemax/web-host';
import type {
  Action,
  ArtistId,
  AuctionKind,
  CardFace,
  ModernArtView,
} from '../ui/view';
import { getArtist } from '../data/catalog';
import { prices } from '../rules/scoring';

export type Game = ModernArtView;
export type Lot = NonNullable<Game['auction']>;
export type Room = TableProps['view'];
export type Artist = Game['artists'][number];
export type Money = Extract<Action, { amount: number }>;
export type Sheet =
  'market' | 'collections' | 'hand' | 'record' | CardFace | { seat: string };

export const names: Record<AuctionKind, string> = {
  open: '公开',
  once: '一轮',
  fixed: '定价',
  sealed: '暗标',
  double: '双拍',
};
export const pigments: Record<ArtistId, string> = {
  manuel: '#855509',
  sigrid: '#225a9b',
  daniel: '#8a2868',
  ramon: '#176451',
  rafael: '#b13817',
};
export const auctionName = (kind: AuctionKind) =>
  kind === 'double' ? '双拍征集' : names[kind] + '拍卖';
export const cardName = (card: CardFace) =>
  getArtist(card.artistId).name +
  ' ' +
  card.title +
  ' ' +
  names[card.auctionKind];
export const signed = (n: number) => (n > 0 ? '+' + n : String(n));
export const numberOf = (game: Game, id: string) =>
  game.seatOrder.indexOf(id) + 1;
export function currentArt(game: Game, id: ArtistId) {
  return game.artists.find((artist) => artist.id === id)!;
}
export function owned(game: Game, id: string) {
  return game.roundResult?.paintings[id] ?? game.players[id]!.collection;
}

// The exact same tie order and historical increments are used for the local preview.
// The forecast never changes the authoritative market or anyone else's view.
export function preview(game: Pick<Game, 'artists'>, id: ArtistId) {
  const counts = Object.fromEntries(
    game.artists.map((artist) => [
      artist.id,
      artist.playedCount + Number(artist.id === id),
    ]),
  ) as Record<ArtistId, number>;
  const history = Object.fromEntries(
    game.artists.map((artist) => [artist.id, artist.history]),
  ) as Record<ArtistId, number[]>;
  return prices(counts, history)[id];
}
export function movePrice(raw: string, step: number, min: number, max: number) {
  const value = Number(raw);
  if (!raw.trim() || !Number.isFinite(value)) return min;
  return Math.min(
    max,
    Math.max(min, (step < 0 ? Math.ceil(value) : Math.floor(value)) + step),
  );
}
export function matchPrice(actions: Money[], raw: string) {
  if (!/^\d+$/.test(raw)) return undefined;
  return actions.find((a) => a.amount === Number(raw));
}
export function isOwn(view: Pick<Room, 'self'>, game: Pick<Game, 'self'>) {
  return (
    view.self.role === 'player' &&
    !!game.self &&
    game.self.seatId === view.self.seatId
  );
}
export function seatStatus(game: Game, id: string) {
  const a = game.auction;
  if (game.roundResult) return '收入 ' + game.roundResult.income[id];
  if (!a)
    return game.turnSeat === id
      ? '选画'
      : game.latest?.winner === id
        ? '入藏'
        : '候场';
  if (a.highBidder === id) return '出价 ' + a.currentBid;
  if (a.submitted.includes(id)) return '已投标';
  if (a.passes.includes(id)) return a.kind === 'open' ? '不加价' : '已放弃';
  if (a.actingSeats.includes(id)) {
    if (a.kind === 'fixed') return a.fixedPrice === null ? '定价' : '选购';
    return a.kind === 'double' ? '补画' : a.kind === 'sealed' ? '待投' : '报价';
  }
  if (
    a.kind === 'once' ||
    a.kind === 'double' ||
    (a.kind === 'fixed' && a.fixedPrice !== null && id !== a.seller)
  ) {
    const start =
      (game.seatOrder.indexOf(a.seller) + Number(a.kind !== 'double')) %
      game.seatOrder.length;
    const offset = (seat: string) =>
      (game.seatOrder.indexOf(seat) - start + game.seatOrder.length) %
      game.seatOrder.length;
    if (offset(id) < offset(a.actingSeats[0]!)) return '已过';
  }
  return a.seller === id ? '主拍' : '候场';
}
export function amountKind(action: Action): action is Money {
  return 'amount' in action;
}
export function salePayee(actor: string | null, winner: string | null) {
  return actor === winner ? null : actor;
}
