import { WinTrack } from '../ui/WinTrack';
/* eslint-disable react-refresh/only-export-components -- Lazy adapters expose one platform client object. */
import { useState } from 'react';
import type { JsonValue } from '@tablemax/game-sdk';
import type { PokemonView } from '../rules/project';
import { SeatResult, PublicLog } from '../ui/public';
import { GameTable } from '../ui/table';
import { Settlement } from '../ui/Settlement';
import { SoundControl } from '../ui/audio';
import { SavedMotion, savedChanges, savedMotionDuration } from '../ui/motion';
import { MenuIcon, RulebookIcon } from '@tablemax/web-host';
import type { GameClient, GameHost as RoomSession } from '@tablemax/web-host';
import { useAudioOutput } from '@tablemax/web-host';
import '../ui/legacy.css';
import '../ui/layout.css';
import '../ui/field-guide.css';
import './garden.css';
import './scene.css';
import { GardenScene } from './GardenScene';
import { avatarFor } from '@tablemax/web-host';
import { ScreenLink } from '@tablemax/web-host';
import { SessionFeedback } from '@tablemax/web-host';
import { OverlayPanel } from '@tablemax/web-host';
import { RoomManagement } from '@tablemax/web-host';
import { PlayModeControl } from '@tablemax/web-host';
import { PlayModeBadge } from '@tablemax/web-host';
import { RulesGuide } from '@tablemax/web-host';
import { pokemonRulebook } from '../ui/RulesGuide';
import { Settings } from '@tablemax/web-host';
import { BeginnerGuidanceSetting } from '@tablemax/web-host';
import { useGuidancePreference } from '@tablemax/web-host';
import Preferences from '../table/preferences';
import { usePokemonViewport } from '../ui/usePokemonViewport';

function PokemonScreen({ session }: { session: RoomSession }) {
  const {
    view,
    role,
    self,
    canControl,
    locked,
    command,
    connected,
    feedback,
    errorId,
    motion,
  } = session;
  const game = view?.gameView as PokemonView | null;
  const canPlay = useAudioOutput();
  const [guidanceEnabled] = useGuidancePreference('pokemon-encounters');
  const [panel, setPanel] = useState<
    'menu' | 'friends' | 'rules' | 'history' | null
  >(null);
  const viewport = usePokemonViewport(role === 'player');
  const [ruleChapter, setRuleChapter] = useState<string | null>(null);
  const names = Object.fromEntries(
    view?.seats.map((seat) => [seat.id, seat.name]) ?? [],
  );
  const portraits = Object.fromEntries(
    view?.seats.map((seat) => [seat.id, avatarFor(seat.avatarId)]) ?? [],
  );
  const choose = (action: JsonValue) => {
    if (view?.decisionId)
      command({ type: 'game', decisionId: view.decisionId, action });
  };
  const actions = (view?.actions ?? []) as readonly JsonValue[];
  const seats = (
    view?.seats.filter(
      (seat) => game?.roundResult || role !== 'player' || seat.id === self?.id,
    ) ?? []
  ).map((seat) => ({
    ...seat,
    portrait: avatarFor(seat.avatarId),
    ...(seat.botDifficulty
      ? {
          botLabel: `${{ default: '默认', doubao: '豆包', juewu: '绝悟', mischief: '捣蛋王' }[seat.botDifficulty]}人机`,
        }
      : {}),
  }));
  return (
    <SavedMotion.Provider value={view?.playMode === 'test' ? [] : motion}>
      <main
        data-player-table={role === 'player' ? 'landscape' : undefined}
        data-garden
        data-pokemon-viewport={viewport.id}
        className={`pokemon-screen game-screen ${role} ${view?.playMode !== 'test' && feedback?.events.at(-1)?.kind === 'round-result' && motion.length ? 'saved-result' : ''}`}
        data-play-mode={view?.playMode ?? 'play'}
        data-layout={viewport.layout}
        data-below-minimum={viewport.belowMinimum || undefined}
        data-net-width={viewport.width}
        data-net-height={viewport.height}
        style={viewport.style}
      >
        {game && !game.roundResult && (
          <GardenScene
            compact={
              role === 'player' &&
              (viewport.width < 980 || viewport.height < 580)
            }
            player={role === 'player'}
            deck={game.deckCount}
            discard={game.discardCount}
          />
        )}
        <div className="pokemon-workspace">
          <header
            className="game-toolbar"
            data-interaction-dock={role === 'player' || undefined}
          >
            <ScreenLink
              className="button secondary back-to-box"
              href={`/${role}`}
              aria-label="返回盒子"
            >
              <span aria-hidden="true">‹</span>
              <span className="back-to-box-label">盒子</span>
            </ScreenLink>
            <h1>{view?.game?.name ?? '朋友们的牌桌'}</h1>
            <span
              className={`connection ${connected ? 'online' : ''}`}
              role="status"
              aria-label={connected ? '本地连接已就绪' : '正在连接本地服务'}
              title={connected ? '本地连接已就绪' : '正在连接本地服务'}
            >
              {role === 'player' ? (
                <span className="toolbar-connection-mark" aria-hidden="true" />
              ) : connected ? (
                '本地连接已就绪'
              ) : (
                '正在连接本地服务'
              )}
            </span>

            {role === 'player' && (
              <>
                <button
                  className="secondary toolbar-friends"
                  aria-label="看看朋友的牌桌"
                  onClick={() => setPanel('friends')}
                >
                  朋友
                </button>
                {viewport.layout !== 'P' && (
                  <button
                    className="secondary toolbar-history"
                    aria-label="查看操作记录"
                    onClick={() => setPanel('history')}
                  >
                    记录
                  </button>
                )}
              </>
            )}
            {role !== 'player' && <PlayModeBadge mode={view?.playMode} />}
            {role !== 'player' && (
              <SoundControl
                compact
                iconOnly
                disabled={view?.playMode === 'test'}
                paused={view?.paused ?? false}
                feedback={feedback}
                errorId={errorId}
                game={game}
                canPlay={canPlay}
              />
            )}
            <button
              className="secondary game-rulebook-entry toolbar-icon-button"
              aria-label="规则"
              title="规则"
              onClick={() => {
                setRuleChapter(null);
                setPanel('rules');
              }}
            >
              <RulebookIcon />
            </button>
            <button
              className="secondary toolbar-menu toolbar-icon-button"
              aria-label="菜单"
              title="菜单"
              data-tooltip="菜单"
              onClick={() => setPanel('menu')}
            >
              <MenuIcon />
            </button>
            <RoomManagement session={session} />
          </header>
          <SessionFeedback session={session} mode="messages" />
          {viewport.belowMinimum && (
            <p className="pokemon-layout-warning" role="status">
              当前区域小于此布局的支持尺寸，可滚动访问全部操作。
              {role === 'player'
                ? '可旋转设备或切换横竖布局。'
                : '请最大化或使用菜单中的全屏。'}
            </p>
          )}
          {!game || !view ? (
            <div className="table-unavailable">
              <h2>{connected ? '牌桌还没有开始' : '等待重新连接'}</h2>
              <p>
                {connected
                  ? role === 'player'
                    ? '回到盒子加入并准备，开局后会自动进入。'
                    : '朋友们用手机扫码入座并准备，由房主开始游戏。'
                  : '重新连接后恢复本人授权的最新牌桌。'}
              </p>
              <ScreenLink className="button" href={`/${role}`}>
                回到盒子
              </ScreenLink>
            </div>
          ) : (
            <>
              {(view.paused ||
                view.botError ||
                (view.status === 'ended' && !game.matchWinners.length)) && (
                <div className="table-notice" role="status">
                  <span>
                    {view.botError ||
                      (view.status === 'ended'
                        ? view.endReason || '对局已结束'
                        : view.restored
                          ? '已读取存档，等待房主恢复'
                          : '游戏已暂停')}
                  </span>
                  {canControl && view.status === 'playing' && (
                    <button
                      disabled={locked}
                      onClick={() => command({ type: 'resume' })}
                    >
                      恢复游戏
                    </button>
                  )}
                  {canControl && view.status === 'ended' && (
                    <button
                      disabled={locked}
                      onClick={() => command({ type: 'replay' })}
                    >
                      再玩一局
                    </button>
                  )}
                </div>
              )}
              {game.roundResult ? (
                <Settlement
                  key={`${view.instanceId}:${view.branch}:${game.roundNumber}:${self?.id}`}
                  game={game}
                  seats={seats}
                  selfId={self?.id ?? null}
                  player={role === 'player'}
                  layout={viewport.layout}
                  locked={locked}
                  showHistory={() => setPanel('history')}
                  nextRound={
                    canControl && !view.paused && view.lifecycleActions.length
                      ? () =>
                          command({
                            type: 'lifecycle',
                            action: view.lifecycleActions[0] as {
                              type: 'next-round';
                            },
                          })
                      : undefined
                  }
                  playAgain={
                    canControl && view.status === 'ended'
                      ? () => command({ type: 'replay' })
                      : undefined
                  }
                />
              ) : (
                <GameTable
                  playerLayout={viewport.layout}
                  game={game}
                  seats={seats}
                  selfId={self?.id ?? null}
                  names={names}
                  portraits={portraits}
                  player={role === 'player'}
                  actions={actions}
                  locked={locked}
                  paused={view.paused}
                  playing={view.status === 'playing'}
                  playMode={view.playMode}
                  feedback={feedback}
                  selectionKey={`${view.instanceId}:${view.branch}:${view.selectionToken ?? 'none'}`}
                  motionKey={`${view.instanceId}:${view.branch}:${feedback?.revision ?? 'sync'}`}
                  choose={choose}
                  showRules={(chapter) => {
                    setRuleChapter(chapter);
                    setPanel('rules');
                  }}
                  showFriends={() => setPanel('friends')}
                  friendsInToolbar={role === 'player'}
                  guidanceEnabled={guidanceEnabled}
                  {...(canControl && view.status === 'ended'
                    ? { playAgain: () => command({ type: 'replay' }) }
                    : {})}
                  {...(canControl &&
                  !view.paused &&
                  view.lifecycleActions.length
                    ? {
                        nextRound: () =>
                          command({
                            type: 'lifecycle',
                            action: view.lifecycleActions[0] as {
                              type: 'next-round';
                            },
                          }),
                      }
                    : {})}
                />
              )}
            </>
          )}
        </div>
        {panel && (
          <OverlayPanel
            navigation={panel === 'menu'}
            {...(panel === 'history' &&
            role === 'player' &&
            viewport.layout === 'P'
              ? { back: () => setPanel('menu') }
              : {})}
            {...(panel === 'friends'
              ? { className: 'pokemon-friends-panel' }
              : {})}
            title={
              panel === 'rules' ? (
                <>
                  <span className="rules-guide__title-part">宝可梦奇遇</span>
                  <span className="rules-guide__title-part">图文规则</span>
                </>
              ) : panel === 'menu' ? (
                '牌桌菜单'
              ) : panel === 'history' ? (
                '操作记录'
              ) : (
                '朋友的牌桌'
              )
            }
            close={() => setPanel(null)}
          >
            {panel === 'rules' ? (
              <RulesGuide {...pokemonRulebook} initialChapter={ruleChapter} />
            ) : panel === 'friends' ? (
              <div
                className={`pokemon-screen pokemon-panel pokemon-friends ${role}`}
              >
                {view?.seats
                  .filter((seat) => seat.id !== self?.id)
                  .map((seat) => (
                    <section key={seat.id} className="friend-board">
                      <h3 className="seat-title">
                        <span>{seat.name}</span>
                        {game && (
                          <WinTrack wins={game.winsBySeat[seat.id] ?? 0} />
                        )}
                      </h3>
                      {game && <SeatResult view={game} seatId={seat.id} />}
                    </section>
                  ))}
              </div>
            ) : panel === 'history' ? (
              <div
                className={`pokemon-screen pokemon-panel pokemon-history ${role}`}
              >
                {game && <PublicLog view={game} names={names} expanded />}
              </div>
            ) : (
              <>
                {role === 'player' && (
                  <div className="pokemon-mobile-menu-controls">
                    <PlayModeBadge mode={view?.playMode} />
                  </div>
                )}
                <div className="dialog-actions game-menu-settings">
                  <Settings session={session}>
                    <BeginnerGuidanceSetting gameId="pokemon-encounters" />
                  </Settings>
                </div>

                {game &&
                  (role === 'player' && viewport.layout === 'P' ? (
                    <button
                      type="button"
                      className="game-menu-entry"
                      onClick={() => setPanel('history')}
                    >
                      操作记录
                    </button>
                  ) : (
                    <div className={`pokemon-screen pokemon-panel ${role}`}>
                      <PublicLog view={game} names={names} />
                    </div>
                  ))}
              </>
            )}
          </OverlayPanel>
        )}
        <PlayModeControl session={session} />
      </main>
    </SavedMotion.Provider>
  );
}

export const client: GameClient = {
  table: {
    scene: () => import('../table/index'),
    guide: () => import('../table/guide'),
    Preferences,
    theme: 'meadow',
    ambience: 'grove',
    hideSaveReceipt: true,
  },
  Screen: PokemonScreen,
  savedChanges: (before, after) =>
    savedChanges(before as PokemonView, after as PokemonView),
  motionDuration: (view) => savedMotionDuration(view as PokemonView),
};
export const clientsByVariant = {
  original: client,
};
