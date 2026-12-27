/* eslint-disable react-refresh/only-export-components -- Lazy adapters expose one platform client object. */
import { useId, useState, useRef, type CSSProperties } from 'react';
import { useCollectionFlight } from '../ui/useCollectionFlight';
import type { JsonValue } from '@tablemax/game-sdk';
import type { Action, ModernArtView } from '../ui/view';
import {
  AuctionStage,
  MarketBoard,
  MarketHistory,
  Museums,
  PublicLog,
  RoundResult,
  SavedAction,
} from '../ui/public';
import { PlayerControls } from '../ui/player';
import { SaleRecord } from '../ui/SaleRecord';
import '../ui/style.css';
import '../ui/public/avatars.css';
import '../ui/player-wide.css';
import '../ui/viewport.css';
import '../ui/management.css';
import '../ui/bidding.css';
import '../ui/gallery.css';
import '../ui/records.css';
import '../ui/salon.css';
import { MenuIcon, RulebookIcon } from '@tablemax/web-host';
import type { GameClient, GameHost as RoomSession } from '@tablemax/web-host';
import { ScreenLink } from '@tablemax/web-host';
import { SessionFeedback } from '@tablemax/web-host';
import { OverlayPanel } from '@tablemax/web-host';
import { RoomManagement } from '@tablemax/web-host';
import { Settings } from '@tablemax/web-host';
import { PlayModeBadge } from '@tablemax/web-host';
import { PlayModeControl } from '@tablemax/web-host';
import { avatarFor } from '@tablemax/web-host';
import { PaintingSortControl } from '../ui/painting-display';
import type { PaintingSort } from '../ui/sorting';
import { useDecisionClock } from '@tablemax/web-host';
import { DecisionProgress } from '../ui/DecisionProgress';
import { ModernArtSoundControl } from '../ui/audio';
import { useAudioOutput } from '@tablemax/web-host';
import { modernArtRulebook } from '../ui/RulesGuide';
import { RulesGuide } from '@tablemax/web-host';
import { useAuctionEntrance } from '../ui/AuctionEntrance';
import { tableWorkspace, useViewportSnapshot } from '@tablemax/web-host';

function ModernArtScreen({ session }: { session: RoomSession }) {
  const viewportId = useId();
  const viewport = useViewportSnapshot(
    `[data-ma-viewport="${viewportId}"]`,
    '--ma-safe-',
  );
  const { role, view, connected, command, locked, canControl, motion } =
    session;
  const game = view?.gameView as ModernArtView | null;
  // In the short two-column layout the hand can replace the whole stage.
  // Keep a single accessible sale receipt outside that switch.
  const footerSale =
    role === 'player' &&
    game?.phase === 'offer' &&
    viewport.available.width >= 640 &&
    viewport.available.width < 960 &&
    game.latest?.verb === 'sale' &&
    game.latest.winner &&
    game.latest.amount !== null
      ? game.latest
      : null;
  const stage = useRef<HTMLElement>(null);
  useCollectionFlight(stage, session, game);
  const opening = useAuctionEntrance(
    session.feedback,
    game,
    view?.playMode === 'test' || view?.paused || !connected,
    role === 'player',
  );
  const frame = tableWorkspace(
    viewport.available,
    role === 'player',
    role === 'player' ? { height: 1000, max: 1.9 } : { max: 1.8 },
  );
  const clock =
    connected && game?.phase === 'auction'
      ? (view?.decisionClock ?? null)
      : null;
  const remainingMs = useDecisionClock(clock);
  const canPlay = useAudioOutput();
  const [panel, setPanel] = useState<
    'menu' | 'museums' | 'market' | 'rules' | 'log' | null
  >(null);
  const [collectionSort, setCollectionSort] = useState<PaintingSort>('artist');
  const names = Object.fromEntries(
    view?.seats.map((seat) => [seat.id, seat.name]) ?? [],
  );
  const portraits = Object.fromEntries(
    view?.seats.map((seat) => [seat.id, avatarFor(seat.avatarId)]) ?? [],
  );
  const nextRound = view?.lifecycleActions.find(
    (action) => (action as Action).type === 'next-round',
  ) as Action | undefined;
  const choose = (action: Action) => {
    if (view?.decisionId)
      command({
        type: 'game',
        decisionId: view.decisionId,
        action: action as JsonValue,
      });
  };
  const saved = view?.playMode !== 'test' && motion.length > 0;
  const ended = view?.status === 'ended' && game?.phase === 'ended';
  const activityMessage = !connected
    ? '正在重新连接'
    : view?.status === 'ended'
      ? '游戏已结束'
      : view?.paused
        ? '游戏已暂停'
        : view?.botError
          ? '等待恢复游戏'
          : undefined;
  const emptyFinalMuseums =
    ended &&
    game.seatOrder.every((seat) => game.players[seat]?.collection.length === 0);
  const managementTable = role !== 'player' && Boolean(game && view);
  const bidMode =
    game?.phase === 'auction' &&
    (game.auction?.kind === 'open' || game.auction?.kind === 'sealed')
      ? game.auction.kind
      : undefined;
  const bidFeedback = Boolean(bidMode && role === 'player' && game?.self);
  const mergedPausedOffer =
    role === 'player' && view?.paused === true && game?.phase === 'offer';
  const notice =
    view &&
    game &&
    (view.paused ||
      view.botError ||
      (view.status === 'ended' && game.phase !== 'ended')) ? (
      <div
        className={`ma-notice ${mergedPausedOffer ? 'ma-notice--with-clock' : ''}`}
        role="status"
      >
        <span
          title={activityMessage}
          className={
            mergedPausedOffer && (view.restored || view.botError)
              ? 'ma-notice__explanation'
              : undefined
          }
        >
          {view.botError ||
            (view.status === 'ended'
              ? view.endReason || '对局已结束'
              : view.restored
                ? '存档已恢复，等待房主继续'
                : mergedPausedOffer
                  ? '已暂停'
                  : '游戏已暂停')}
        </span>
        {canControl && view.status === 'playing' && (
          <button disabled={locked} onClick={() => command({ type: 'resume' })}>
            恢复游戏
          </button>
        )}
        {canControl && view.status === 'ended' && (
          <button disabled={locked} onClick={() => command({ type: 'replay' })}>
            再玩一局
          </button>
        )}
      </div>
    ) : null;
  const playerStage =
    game && view ? (
      <div className="ma-center">
        {game.phase === 'round-result' || game.phase === 'ended' ? (
          <RoundResult view={game} names={names} portraits={portraits} />
        ) : (
          <AuctionStage
            receiptInFooter={Boolean(footerSale)}
            opening={opening?.title}
            key={`${view.instanceId}:${view.branch}`}
            view={game}
            names={names}
            portraits={portraits}
            management={role === 'host'}
            activityMessage={activityMessage}
            waitingNotice={mergedPausedOffer ? notice : undefined}
            countdown={
              clock && (
                <DecisionProgress
                  id={clock.id}
                  remainingMs={remainingMs}
                  durationSeconds={view.countdownSeconds}
                  running={clock.running}
                />
              )
            }
          />
        )}
        {canControl &&
          !view.paused &&
          game.phase === 'round-result' &&
          nextRound && (
            <button
              className="ma-next-round"
              disabled={locked}
              onClick={() =>
                command({
                  type: 'lifecycle',
                  action: nextRound as JsonValue,
                })
              }
            >
              开始下一轮
            </button>
          )}
        {canControl && view.status === 'ended' && game.phase === 'ended' && (
          <button
            className="ma-next-round"
            disabled={locked}
            onClick={() => command({ type: 'replay' })}
          >
            原班人马再玩一局
          </button>
        )}
      </div>
    ) : null;
  return (
    <main
      data-player-table={role === 'player' ? 'landscape' : undefined}
      className={`ma-screen ${role} ${saved ? 'ma-saved' : ''}`}
      data-ma-viewport={viewportId}
      ref={stage}
      data-ma-world
      data-player-min-wide={role === 'player' ? '640x320' : undefined}
      style={
        {
          '--ma-viewport-height': `${viewport.viewport.height}px`,
          '--ma-net-width': `${viewport.available.width}px`,
          '--ma-work-width': frame.width + 'px',
          '--ma-work-height': frame.height + 'px',
          '--ma-gallery-unit': frame.scale + 'px',
          '--ma-safe-top': 'env(safe-area-inset-top, 0px)',
          '--ma-safe-right': 'env(safe-area-inset-right, 0px)',
          '--ma-safe-bottom': 'env(safe-area-inset-bottom, 0px)',
          '--ma-safe-left': 'env(safe-area-inset-left, 0px)',
        } as CSSProperties
      }
      data-play-mode={view?.playMode ?? 'play'}
      data-player-layout-contract={role === 'player' ? 'three-v1' : undefined}
    >
      <header className="ma-toolbar">
        <ScreenLink
          className="button secondary ma-back-link"
          href={`/${role}`}
          aria-label="返回盒子"
        >
          <span aria-hidden="true">‹</span>
          <span className="ma-box-label">盒子</span>
        </ScreenLink>
        <div className="ma-brand">
          <svg viewBox="0 0 42 36" aria-hidden="true">
            <path fill="#166358" d="M1 34V2l16 16L33 2v32h-9V21l-7 7-7-7v13Z" />
            <circle fill="#c64a28" cx="35" cy="8" r="7" />
            <path fill="#dda32b" d="m16 2 7 7-6 6-7-7Z" />
          </svg>
          <strong>MODERN ART</strong>
          <span>现代艺术</span>
        </div>
        <span className="ma-round" data-save-obstacle>
          <span>第 </span>
          {game?.round ?? 1} / 4<span> 轮</span>
        </span>
        <span
          className={`connection ${connected ? 'online' : ''}`}
          role="status"
        >
          {connected ? '本地已连接' : '正在连接'}
        </span>

        <PlayModeBadge mode={view?.playMode} />
        <div className="ma-toolbar-tools">
          {role === 'player' && (
            <button
              className="secondary ma-market-entry"
              onClick={() => setPanel('market')}
            >
              行情
            </button>
          )}
          <ModernArtSoundControl
            feedback={session.feedback}
            game={game}
            errorId={session.errorId}
            disabled={view?.playMode === 'test' || view?.paused || !connected}
            canPlay={canPlay}
            localOnly={role === 'player'}
            timer={
              clock && view
                ? {
                    key: `${view.instanceId}:${view.branch}:modern-art-time-elapsed:${clock.id}`,
                    remainingMs,
                    running: clock.running,
                  }
                : null
            }
          />
          <button
            className="secondary game-rulebook-entry ma-toolbar-icon"
            aria-label="规则"
            title="规则"
            onClick={() => setPanel('rules')}
          >
            <RulebookIcon />
          </button>
          <button
            className="secondary ma-menu-entry ma-toolbar-icon"
            aria-label="菜单"
            title="菜单"
            onClick={() => setPanel('menu')}
          >
            <MenuIcon />
          </button>
          <RoomManagement session={session} lifecycleLabel="开始下一轮" />
        </div>
        <SessionFeedback session={session} mode="toolbar-save" />
      </header>
      {!managementTable && !bidFeedback && (
        <SessionFeedback session={session} mode="messages" />
      )}
      {!game || !view ? (
        <div className="ma-unavailable">
          <h1>等待拍卖开始</h1>
          <p>{connected ? '回到盒子入座并准备。' : '正在恢复本地牌桌。'}</p>
          <ScreenLink className="button" href={`/${role}`}>
            回到盒子
          </ScreenLink>
        </div>
      ) : (
        <>
          {role === 'player' && !mergedPausedOffer && notice}
          <div
            data-phase={game.phase}
            data-bid-mode={bidMode}
            data-auction-active={
              role !== 'player' &&
              connected &&
              view.status === 'playing' &&
              !view.paused &&
              !view.botError &&
              (game.phase === 'auction' || game.phase === 'double')
                ? true
                : undefined
            }
            data-hand-action={
              (view.actions as Action[]).some((action) => 'cardId' in action) ||
              undefined
            }
            className={`ma-table ${managementTable ? 'ma-table--management' : ''}`}
          >
            <MarketBoard
              view={game}
              showHistory={() => setPanel('market')}
              compact={role === 'player'}
              management={managementTable}
            />
            {role !== 'player' && playerStage}
            {managementTable && (
              <div className="ma-table-footer">
                {!ended && <SavedAction view={game} names={names} />}
                {notice}
                <SessionFeedback session={session} mode="messages" />
              </div>
            )}
            {role === 'player' && game.self && (
              <PlayerControls
                stage={playerStage}
                feedback={
                  bidFeedback && (
                    <SessionFeedback session={session} mode="messages" />
                  )
                }
                view={game}
                actions={(view.actions ?? []) as Action[]}
                locked={locked || view.paused || view.status !== 'playing'}
                selectionKey={`${view.instanceId}:${view.branch}:${game.auction?.id ?? view.selectionToken ?? 'none'}`}
                names={names}
                activityMessage={activityMessage}
                choose={choose}
              />
            )}
            {role !== 'player' && !emptyFinalMuseums && (
              <Museums
                view={game}
                names={names}
                portraits={portraits}
                selfId={null}
                management
                inactive={Boolean(activityMessage)}
              />
            )}
            {role === 'player' && (
              <div className="ma-player-footer">
                {!ended && !footerSale && (
                  <SavedAction view={game} names={names} />
                )}
                {!ended && footerSale && (
                  <SaleRecord
                    key={footerSale.id}
                    className="ma-sale-receipt ma-hand-receipt"
                    gallery={{
                      artists: game.artists,
                      seatOrder: game.seatOrder,
                    }}
                    names={names}
                    sale={footerSale}
                  >
                    <strong>
                      {game.self?.seatId === footerSale.winner
                        ? '你'
                        : names[footerSale.winner!]}
                      以 {footerSale.amount} 千元 拍得
                    </strong>
                  </SaleRecord>
                )}
                <button
                  className="secondary ma-record-control"
                  onClick={() => setPanel('log')}
                >
                  记录
                </button>
                <button
                  className="secondary ma-museums-control"
                  onClick={() => setPanel('museums')}
                >
                  各家收藏
                </button>
              </div>
            )}
          </div>
        </>
      )}
      {panel && (
        <OverlayPanel
          navigation={panel === 'menu'}
          {...(panel === 'log' ? { back: () => setPanel('menu') } : {})}
          title={
            panel === 'museums' ? (
              '各家博物馆'
            ) : panel === 'market' ? (
              '历轮行情'
            ) : panel === 'log' ? (
              '已保存的拍卖记录'
            ) : panel === 'rules' ? (
              <>
                <span className="rules-guide__title-part">现代艺术</span>
                <span className="rules-guide__title-part">图文规则</span>
              </>
            ) : (
              '拍卖行菜单'
            )
          }
          close={() => setPanel(null)}
        >
          {panel === 'rules' ? (
            <RulesGuide {...modernArtRulebook} />
          ) : panel === 'museums' && game ? (
            <div className="ma-screen ma-panel">
              <div className="ma-hand-tools">
                <span>公开收藏</span>
                <PaintingSortControl
                  value={collectionSort}
                  change={setCollectionSort}
                  label="各家公开收藏排序"
                />
              </div>
              <Museums
                view={game}
                names={names}
                portraits={portraits}
                selfId={game.self?.seatId ?? null}
                sort={collectionSort}
              />
            </div>
          ) : panel === 'market' && game ? (
            <div className="ma-screen ma-panel">
              <MarketBoard view={game} showHistory={() => setPanel(null)} />
              <MarketHistory view={game} />
            </div>
          ) : panel === 'log' && game ? (
            <div className="ma-screen ma-panel">
              <PublicLog view={game} names={names} />
            </div>
          ) : (
            <>
              <div className="dialog-actions game-menu-settings">
                <Settings session={session} />
              </div>
              {game && (
                <button
                  type="button"
                  className="game-menu-entry"
                  onClick={() => setPanel('log')}
                >
                  拍卖记录
                </button>
              )}
            </>
          )}
        </OverlayPanel>
      )}
      {opening?.spotlight}
      <PlayModeControl session={session} />
    </main>
  );
}

export const client: GameClient = {
  table: {
    theme: 'salon',
    ambience: 'gallery',
    lifecycleLabel: '开始下一轮',
    scene: () => import('../table/index'),
    guide: () => import('../table/guide'),
  },
  turnPrompt(view, seat) {
    const g = view as ModernArtView;
    return (
      (g.phase === 'offer' &&
        g.turnSeat === seat &&
        g.latest?.verb !== 'sale' &&
        g.latest?.verb !== 'deal') ||
      (g.phase === 'auction' &&
        g.auction?.kind === 'once' &&
        g.auction.actingSeats.length === 1 &&
        g.auction.actingSeats[0] === seat &&
        (g.latest?.verb === 'bid' || g.latest?.verb === 'pass'))
    );
  },
  Screen: ModernArtScreen,
  savedChanges: (before, after) => {
    const previous = before as ModernArtView;
    const next = after as ModernArtView;
    return previous.latest?.id !== next.latest?.id && next.latest
      ? [`modern-art:${next.latest.id}`]
      : [];
  },
  motionDuration: 500,
};
