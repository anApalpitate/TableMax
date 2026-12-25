import { PlatformGame } from '../session/gameHostAdapter';
import type { GameClient } from '../game-clients/registry';
import type { RoomSession } from '../session/useRoomSession';
import { gameCover } from '../assets/game-covers';
import { ScreenLink } from '../components/ScreenLink';

export function GameScreen({
  session,
  client,
  error,
  retry,
}: {
  session: RoomSession;
  client: GameClient | null;
  error: string;
  retry(): void;
}) {
  if (client && session.view?.game) {
    return <PlatformGame session={session} client={client} />;
  }
  const cover =
    import.meta.env?.MODE === 'scene-trial' &&
    gameCover(session.view?.game?.id);
  return (
    <main
      data-box-world={import.meta.env?.MODE === 'scene-trial' || undefined}
      className="shell game-loading"
      aria-busy={!error && Boolean(session.view?.game)}
    >
      <ScreenLink className="button secondary" href={`/${session.role}`}>
        ‹ 盒子
      </ScreenLink>
      {cover && (
        <img
          className="game-loading__cover"
          src={cover}
          alt=""
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
      <h1>{session.view?.game?.name ?? 'TableMax'}</h1>
      <p role="status">
        {error ||
          (session.view?.game
            ? '正在加载游戏…'
            : session.connected
              ? '请在盒子选择游戏。'
              : '正在重新连接本地服务…')}
      </p>
      {error && (
        <button type="button" onClick={retry}>
          重新加载
        </button>
      )}
    </main>
  );
}
