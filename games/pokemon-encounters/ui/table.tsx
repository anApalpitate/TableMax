import {
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  type CSSProperties,
} from 'react';
import type { JsonValue } from '@tablemax/game-sdk';
import type { PokemonView } from '../rules/project';
import { SeatResult, TableStatus } from './public';
import { PlayerControls } from './player';
import { SavedMotion, ActionTargets, EffectTargets } from './motion';
import { SavedEffects, type TrailAnchors } from './effects';
import { ActivityFeed } from './ActivityFeed';
import { WinTrack } from './WinTrack';
import { GardenSprig } from './GardenSprig';
import type { RoomFeedback } from '@tablemax/web-host';
import { actionEffects } from './presentation-state';

export type TableSeat = {
  id: string;
  name: string;
  controller: 'human' | 'bot';
  online: boolean;
  portrait: string;
  botLabel?: string;
};
export function GameTable({
  game,
  seats,
  selfId,
  names,
  portraits = {},
  player,
  playerLayout = 'P',
  actions,
  locked,
  paused,
  playing,
  selectionKey,
  motionKey,
  choose,
  nextRound,
  playAgain,
  showFriends,
  friendsInToolbar = false,
  playMode = 'play',
  feedback = null,
  showRules,
  guidanceEnabled = false,
}: {
  game: PokemonView;
  seats: readonly TableSeat[];
  selfId: string | null;
  names: Record<string, string>;
  portraits?: Record<string, string>;
  player: boolean;
  playerLayout?: 'H' | 'P' | 'L';
  actions: readonly JsonValue[];
  locked: boolean;
  paused: boolean;
  playing: boolean;
  selectionKey: string;
  motionKey?: string;
  choose(action: JsonValue): void;
  nextRound?: () => void;
  playAgain?: () => void;
  showFriends(): void;
  showRules?: ((chapter: string) => void) | undefined;
  guidanceEnabled?: boolean;
  friendsInToolbar?: boolean;
  playMode?: 'play' | 'test';
  feedback?: RoomFeedback | null;
}) {
  const motion = useContext(SavedMotion);
  const tableElement = useRef<HTMLElement>(null);
  const trailAnchors = useRef<TrailAnchors>({});
  const anchorOwner = player ? (selfId ?? '') : null;
  const cachedOwner = useRef(anchorOwner);
  const readTrailAnchors = useCallback(
    () => (cachedOwner.current === anchorOwner ? trailAnchors.current : {}),
    [anchorOwner],
  );
  useLayoutEffect(() => {
    if (cachedOwner.current !== anchorOwner) {
      trailAnchors.current = {};
      cachedOwner.current = anchorOwner;
    }
    const capture = () => {
      const anchors: TrailAnchors = {};
      for (const [key, selector] of [
        ['held', '[data-pile-anchor="held"]'],
        ['discard', '[data-pile-anchor="discard"]'],
      ] as const) {
        const rect = tableElement.current
          ?.querySelector(selector)
          ?.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0)
          anchors[key] = {
            x: rect.x + scrollX,
            y: rect.y + scrollY,
            width: rect.width,
            height: rect.height,
          };
      }
      // A stage can hide its source after saving. Keep its last real position
      // until the next visible source provides a replacement anchor.
      trailAnchors.current = { ...trailAnchors.current, ...anchors };
    };
    const resized = () => {
      trailAnchors.current = {};
      capture();
    };
    capture();
    window.addEventListener('resize', resized);
    return () => window.removeEventListener('resize', resized);
  });
  const thinkingSeat =
    game.phase === 'initial-flip'
      ? game.seatOrder.find((id) =>
          seats.some(
            (seat) =>
              seat.id === id &&
              seat.controller === 'bot' &&
              !game.initialDone.includes(id),
          ),
        )
      : (game.actorSeat ?? game.turnSeat);
  const latestAction = game.events.at(-1)?.action;
  const effects = actionEffects(latestAction, game);
  const targets =
    latestAction?.targets.flatMap(({ seat, slots }) =>
      slots.map((slot) => `${seat}:${slot}`),
    ) ?? [];
  const winners = game.matchWinners.length
    ? game.matchWinners
    : (game.roundResult?.winners ?? []);
  const status = (
    <TableStatus
      view={game}
      names={names}
      portraits={portraits}
      drawActions={paused || locked ? [] : actions}
      onDraw={selfId ? choose : undefined}
      player={player}
      active={Boolean(selfId && actions.length && !paused && playing)}
    />
  );
  return (
    <ActionTargets.Provider value={targets}>
      <EffectTargets.Provider
        value={{
          theme: effects.theme,
          slots: motion.includes('@saved') ? effects.targets : [],
          rocketReturns: motion.includes('@saved') ? effects.rocketReturns : [],
        }}
      >
        <section
          ref={tableElement}
          className={`game-table ${game.roundResult ? 'result-table' : ''}`}
          data-seats={seats.length}
          data-layout="compact"
          data-phase={game.phase}
          style={{ '--seat-count': seats.length } as CSSProperties}
          aria-label="游戏牌桌"
        >
          {playMode === 'play' && (
            <SavedEffects
              key={motionKey ?? game.events.at(-1)?.id}
              game={game}
              feedback={feedback}
              names={names}
              trailAnchors={readTrailAnchors}
              viewerSeat={anchorOwner}
            />
          )}
          <aside className="table-side" aria-label="当前局面与最近行动">
            {!game.roundResult && (!player || playerLayout !== 'L') && status}
            {!player && <ActivityFeed game={game} names={names} />}
            {game.roundResult && (
              <section
                className={`round-banner ${motion.includes('@phase') ? 'saved-motion' : ''}`}
                aria-label="本局结果"
              >
                <span className="winner-emblem" aria-hidden="true">
                  {game.matchWinners.length ? '♛' : '✦'}
                </span>
                <div>
                  <p className="eyebrow">
                    {game.matchWinners.length
                      ? '三胜达成 大局赢家'
                      : `第 ${game.roundNumber} 小局 最低分获胜`}
                  </p>
                  <h2>{winners.map((seat) => names[seat]).join('、')}</h2>
                  <p>
                    {winners.length > 1
                      ? '并列获胜，一起记一胜。'
                      : '这一胜，属于你。'}
                  </p>
                </div>
                {nextRound && (
                  <button disabled={locked} onClick={nextRound}>
                    开始下一局
                  </button>
                )}
                {playAgain && (
                  <button disabled={locked} onClick={playAgain}>
                    再玩一局
                  </button>
                )}
              </section>
            )}
          </aside>
          <div className="game-seats">
            {seats.map((seat) => (
              <article
                key={seat.id}
                className={`seat game-seat ${playing && !paused && (game.phase === 'initial-flip' ? !game.initialDone.includes(seat.id) : seat.id === (game.actorSeat ?? game.turnSeat)) ? 'active' : ''} ${winners.includes(seat.id) ? 'winner' : ''} ${latestAction?.actor === seat.id ? 'last-actor' : ''}`}
                data-seat={seat.id}
              >
                <div className="seat-heading">
                  {import.meta.env?.MODE === 'scene-trial' && !player && (
                    <GardenSprig />
                  )}
                  {game.matchWinners.includes(seat.id) && (
                    <span
                      className="winner-crown"
                      role="img"
                      aria-label="大局赢家皇冠"
                    >
                      ♛
                    </span>
                  )}
                  <img
                    className="avatar"
                    src={seat.portrait}
                    alt=""
                    width={44}
                    height={44}
                  />
                  <div className="seat-identity">
                    <h3 className="seat-title">
                      <span className="seat-name" title={seat.name}>
                        {seat.name}
                      </span>
                      {seat.id === selfId && (
                        <span className="self-tag">你</span>
                      )}
                    </h3>
                    <div className="seat-heading-details">
                      <WinTrack
                        wins={game.winsBySeat[seat.id] ?? 0}
                        winner={
                          game.matchWinners.includes(seat.id)
                            ? 'match'
                            : game.roundResult?.winners.includes(seat.id)
                              ? 'round'
                              : undefined
                        }
                      />
                      {playing &&
                        !paused &&
                        seat.controller === 'bot' &&
                        seat.id === thinkingSeat && (
                          <span className="bot-thinking" role="status">
                            {playMode === 'test' ? '快速决策' : '正在思考'}
                            <span aria-hidden="true">···</span>
                          </span>
                        )}
                    </div>
                    <p>
                      <span className="seat-presence">
                        {seat.controller === 'bot'
                          ? (seat.botLabel ?? '人机')
                          : seat.online
                            ? '在线'
                            : '离线'}
                      </span>
                      <span className="seat-state">
                        {!paused && playing && game.phase === 'initial-flip'
                          ? game.initialDone.includes(seat.id)
                            ? '已翻初始牌'
                            : '待翻初始牌'
                          : seat.id === game.actorSeat && !paused
                            ? game.phase === 'draw'
                              ? '正在取牌'
                              : '正在选择'
                            : ''}
                      </span>
                    </p>
                  </div>
                </div>
                {seat.id === selfId &&
                !game.roundResult &&
                ((actions.length && !paused && playing) ||
                  (player && playerLayout === 'L')) ? (
                  <PlayerControls
                    key={`${selectionKey}:${seat.id}`}
                    landscape={playerLayout === 'L'}
                    status={playerLayout === 'L' ? status : undefined}
                    waiting={
                      !actions.length || paused || !playing
                        ? paused
                          ? '游戏已暂停'
                          : `等待 ${names[game.actorSeat ?? game.turnSeat] ?? '朋友'} 行动`
                        : undefined
                    }
                    view={game}
                    seatId={seat.id}
                    names={names}
                    actions={paused || !playing ? [] : actions}
                    locked={locked}
                    choose={choose}
                    showRules={showRules}
                    guidanceEnabled={guidanceEnabled}
                  />
                ) : (
                  <SeatResult view={game} seatId={seat.id} />
                )}
                {player &&
                  playerLayout !== 'L' &&
                  !actions.length &&
                  !paused &&
                  playing &&
                  !game.roundResult && (
                    <p
                      className="waiting-turn"
                      data-phase={game.phase}
                      role="status"
                    >
                      {game.phase === 'initial-flip'
                        ? '已翻牌，等待其他玩家'
                        : `轮到 ${names[game.actorSeat ?? game.turnSeat] ?? '朋友'}，看看桌上的变化。`}
                    </p>
                  )}
              </article>
            ))}
          </div>
          {player && !friendsInToolbar && (
            <button className="secondary friends-control" onClick={showFriends}>
              看看朋友的牌桌
            </button>
          )}
        </section>
      </EffectTargets.Provider>
    </ActionTargets.Provider>
  );
}
