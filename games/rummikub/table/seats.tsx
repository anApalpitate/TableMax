import { TableValue } from '@tablemax/web-host';
import type { TableProps } from '@tablemax/web-host';
import type { RummikubView } from '../types';
import { scoreLabel } from '../ui/labels';
import { Jester } from './pieces';

export type Scene = { game: RummikubView; host: TableProps };
export function name({ host, game }: Scene, id: string) {
  return (
    host.view.seats.find((seat) => seat.id === id)?.name ??
    game.seatOrder.indexOf(id) + 1 + ' 号'
  );
}
export function Medal({ scene, id }: { scene: Scene; id: string }) {
  const index = scene.game.seatOrder.indexOf(id);
  const seat = scene.host.view.seats.find((s) => s.id === id);
  const image = seat && scene.host.avatarFor?.(seat.avatarId);
  return (
    <span className="rm-medal" data-seat-number={index + 1}>
      {image ? <img src={image} alt="" draggable={false} /> : <Jester small />}
      <b>{index + 1}</b>
    </span>
  );
}
function SignedScore({ value }: { value: number }) {
  return (
    <span data-positive={value > 0}>
      {value > 0 ? '+' : ''}
      {scoreLabel(value)}
    </span>
  );
}

export function Seats({ scene }: { scene: Scene }) {
  const { game } = scene;
  return (
    <div className="rm-seats" aria-label="各家牌架">
      {game.seatOrder.map((id) => {
        const player = game.players[id]!;
        return (
          <div
            role="group"
            aria-label={name(scene, id)}
            className="rm-seat"
            title={name(scene, id)}
            key={id}
            data-rm-seat={id}
            data-active={game.turnSeat === id}
          >
            <span className="rm-seated">
              <Medal scene={scene} id={id} />
              <span className="rm-seat-line">
                <strong data-player-name>{name(scene, id)}</strong>
                <span>
                  <b>{player.rackCount} 张</b>{' '}
                  {player.opened ? '已首出' : '未首出'}
                </span>
              </span>
            </span>
            <span className="rm-backs" aria-hidden="true">
              {Array.from({ length: player.rackCount }, (_, i) => (
                <i key={i} />
              ))}
            </span>
            <span className="rm-foot">
              <span>
                {game.turnSeat === id ? '行动中' : player.wins + ' 胜'}
              </span>
              <span>
                <SignedScore value={player.score} /> 分
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function Ledger({
  scene,
  result = false,
}: {
  scene: Scene;
  result?: boolean;
}) {
  const { game } = scene;
  const ended = result ? game.results.at(-1) : undefined;
  const order = game.seatOrder.slice();
  if (ended)
    order.sort((a, b) => {
      const x = game.players[a]!,
        y = game.players[b]!;
      return game.phase === 'ended'
        ? y.wins - x.wins || y.score - x.score
        : ended.scores[b]! - ended.scores[a]!;
    });
  return (
    <table className="rm-ledger">
      <thead>
        <tr>
          <th scope="col">玩家</th>
          <th scope="col">{ended ? '余牌分' : '手牌'}</th>
          <th scope="col">{ended ? '本局' : '首出'}</th>
          <th scope="col">胜局</th>
          <th scope="col">累计分</th>
        </tr>
      </thead>
      <tbody>
        {order.map((id) => {
          const p = game.players[id]!;
          return (
            <tr
              key={id}
              data-winning={ended?.winners.includes(id)}
              data-active={game.turnSeat === id}
            >
              <th scope="row">
                <div>
                  <Medal scene={scene} id={id} />
                  <span>
                    <bdi data-player-name>{name(scene, id)}</bdi>
                    {id === game.self?.seatId && '（我）'}
                  </span>
                </div>
              </th>
              <td>
                {ended ? (
                  ended.rackValues[id]
                ) : (
                  <>
                    <TableValue kind="cards">{p.rackCount} 张</TableValue>
                    {game.turnSeat === id && (
                      <b className="rm-now">
                        {id === game.self?.seatId ? '轮到你' : '行动中'}
                      </b>
                    )}
                  </>
                )}
              </td>
              <td>
                {ended ? (
                  <SignedScore value={ended.scores[id]!} />
                ) : p.opened ? (
                  <span className="rm-opened">已完成</span>
                ) : (
                  <span className="rm-not-opened">待首出</span>
                )}
              </td>
              <td>
                <TableValue kind="trophy" label="胜局">
                  {p.wins}
                </TableValue>
              </td>
              <td>
                <SignedScore value={p.score} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function Honours({ scene }: { scene: Scene }) {
  const { game } = scene;
  const result = game.results.at(-1)!;
  const final = game.phase === 'ended';
  const winners = (final ? game.winners : result.winners).map((id) => (
    <span key={id}>
      <Medal scene={scene} id={id} />{' '}
      <bdi data-player-name>{name(scene, id)}</bdi>
    </span>
  ));
  return (
    <section className="rm-honours">
      <header>
        <Jester />
        <div>
          <strong>
            {winners}
            {final ? ' 赢得整场' : ' 赢得本局'}
          </strong>
          <span>
            {final ? (
              <span className="rm-ranking">先比胜局，同胜局比累计分</span>
            ) : null}
            {final && (
              <span className="rm-last-winner">
                本局{' '}
                {result.winners.map((id) => (
                  <Medal key={id} scene={scene} id={id} />
                ))}{' '}
                胜
              </span>
            )}
            <span className="rm-end-reason">
              {result.reason === 'blocked'
                ? '堵局，余牌点数最低者胜'
                : '清空牌架'}
            </span>
          </span>
        </div>
      </header>
      <Ledger scene={scene} result />
    </section>
  );
}
