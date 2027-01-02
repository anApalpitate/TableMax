import { PlayerMark } from '@tablemax/web-host';
import { useState, type CSSProperties } from 'react';
import { paintingImage } from '../../../assets/games/modern-art/catalog';
import { Cash, AuctionBadge } from '../ui/Notation';
import { ArtistMark } from '../ui/painting-display';
import { getArtist } from '../data/catalog';
import type { ArtistId, CardFace } from '../ui/view';
import { sortPaintings } from '../ui/sorting';
import { cardName, numberOf, pigments, owned, seatStatus } from './catalogue';
import { useMuseum } from './cabinet';

export function Seat({ id, full = false }: { id: string; full?: boolean }) {
  const { view, game, avatarFor } = useMuseum();
  const seat = view.seats.find((s) => s.id === id)!;
  return (
    <>
      <PlayerMark
        className="ma-paddle"
        image={avatarFor?.(seat.avatarId)}
        name={seat.name}
        number={numberOf(game, id)}
        tint="#a82c26"
      />
      {full && (
        <span className="ma-name" data-player-name>
          {seat.name}
        </span>
      )}
    </>
  );
}

export function Painter({
  id,
  short = false,
}: {
  id: ArtistId;
  short?: boolean;
}) {
  const artist = getArtist(id);
  return (
    <span className="ma-artist" style={{ color: pigments[id] }}>
      <ArtistMark artistId={id} />
      {short ? artist.name.split(' ')[0] : artist.name}
    </span>
  );
}

export function Print({ card }: { card: CardFace }) {
  const { url } = paintingImage(card.artistId, card.artIndex);
  const i = card.artIndex - 1;
  const [lost, failed] = useState('');
  return (
    <span
      className="ma-print"
      data-work={card.id}
      role="img"
      aria-label={cardName(card)}
      style={{ '--ma-pigment': pigments[card.artistId] } as CSSProperties}
    >
      {!url || lost === url ? (
        <span>{card.title}</span>
      ) : (
        <img
          src={url}
          alt=""
          draggable={false}
          onError={() => failed(url)}
          style={{
            left: -(i % 4) * 100 + '%',
            top: -Math.floor(i / 4) * 100 + '%',
          }}
        />
      )}
    </span>
  );
}

export function Works({
  cards,
  choose,
  chosen,
  paired = false,
}: {
  cards: CardFace[];
  choose?: (card: CardFace) => void;
  chosen?: string | undefined;
  paired?: boolean;
}) {
  const { open, order, game } = useMuseum();
  return (
    <div className="ma-hang">
      {sortPaintings(cards, order).map((card) => {
        const selected = chosen === card.id;
        return (
          <button
            type="button"
            key={card.id}
            className="ma-work"
            style={{ borderColor: pigments[card.artistId] }}
            aria-label={(choose ? '预选 ' : '查看 ') + cardName(card)}
            aria-pressed={choose ? selected : undefined}
            data-join={paired}
            onClick={() => (choose ? choose(card) : open(card))}
          >
            <Print card={card} />
            <Painter id={card.artistId} short />
            <span className="ma-method">
              <span
                className="ma-signature"
                style={{ color: pigments[card.artistId] }}
              >
                <ArtistMark artistId={card.artistId} />
              </span>
              <AuctionBadge kind={card.auctionKind} />
              {game.roundResult && (
                <b>
                  <Cash>+{game.roundResult.values[card.artistId]}</Cash>
                </b>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function OrderPicker() {
  const { order, sort } = useMuseum();
  return (
    <select
      aria-label="画作排序"
      value={order}
      onChange={(e) => sort(e.target.value as typeof order)}
    >
      <option value="artist">按画家</option>
      <option value="auction">按拍法</option>
      <option value="original">原顺序</option>
    </select>
  );
}

export function Patrons() {
  const { view, game, open, finished } = useMuseum();
  const live = !view.paused && !view.botError && !finished;
  return (
    <div className="ma-rail" aria-label="竞拍席">
      {game.seatOrder.map((id) => {
        const person = view.seats.find((s) => s.id === id)!;
        const active =
          (game.auction?.actingSeats.includes(id) ?? game.turnSeat === id) &&
          live;
        const work = owned(game, id);
        const status = active || live ? seatStatus(game, id) : '候场';
        const brief = work.slice(-4);
        return (
          <div
            role="group"
            key={id}
            data-buyer={id}
            data-table-hint={person.name}
            className="ma-patron"
            data-speaking={active}
            data-self={game.self?.seatId === id}
            data-leading={game.auction?.highBidder === id}
            aria-label={
              numberOf(game, id) +
              ' 号玩家 ' +
              person.name +
              ' ' +
              (typeof status === 'string'
                ? status
                : status.label + ' ' + status.amount) +
              ' 手牌 ' +
              game.players[id]!.handCount +
              ' 幅 馆藏 ' +
              work.length +
              ' 幅'
            }
          >
            <button
              type="button"
              className="ma-portrait"
              aria-label={'查看' + person.name + '的馆藏'}
              onClick={() => open({ seat: id })}
            >
              <Seat id={id} />
            </button>
            <div className="ma-identity">
              <span className="ma-name" data-player-name>
                {person.name}
              </span>
              {game.self?.seatId === id && <span>我</span>}
            </div>
            <strong className="ma-ticket">
              <Seat id={id} />
              {typeof status !== 'string' ? (
                <>
                  {status.label} <Cash>{status.amount}</Cash>
                </>
              ) : (
                status
              )}
            </strong>
            <div className="ma-gallery">
              <div>
                {brief.map((card) => (
                  <Print card={card} key={card.id} />
                ))}
              </div>
              <span>藏 {work.length}</span>
              <span>手 {game.players[id]!.handCount}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
