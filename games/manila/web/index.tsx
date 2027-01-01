/* eslint-disable react-refresh/only-export-components -- The lazy game entry exports the platform client. */
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { JsonValue } from '@tablemax/game-sdk';
import { MenuIcon, RulebookIcon } from '@tablemax/web-host';
import {
  Settings,
  OverlayPanel,
  PlayModeBadge,
  PlayModeControl,
  RoomManagement,
  RulesGuide,
  ScreenLink,
  SessionFeedback,
  avatarFor,
  useViewportSnapshot,
  type GameClient,
  type GameHost,
} from '@tablemax/web-host';
import { HarborLookout } from '../ui/HarborLookout';
import type { Action, CargoId, ManilaView } from '../rules/view';
import {
  HarborBoard,
  Market,
  MerchantRack,
  Players,
  RevealedShares,
} from '../ui/Board';
import { PlayerControls } from '../ui/PlayerControls';
import { Finance } from '../ui/Finance';
import { phaseNames } from '../ui/labels';
import { manilaRulebook } from '../ui/RulesGuide';
import { DetailButton, ManilaInteraction } from '../ui/interaction';
import { ManilaEffects } from '../ui/ManilaEffects';
import { savedChanges } from '../ui/presentation';
import {
  CopperMark,
  ReceiptDetail,
  ShareCertificates,
  VoyageDetail,
} from '../ui/Theme';
import '../ui/style.css';
import '../ui/theme.css';
import '../ui/host-layout.css';
import '../ui/harbor-layout.css';
import '../ui/stage.css';
import { useBoardAnchor } from '../ui/useBoardAnchor';
import { tableWorkspace } from '@tablemax/web-host';
import { useActionGuidance } from '../ui/useActionGuidance';
import { VoyageResultCard } from '../ui/VoyageResult';
import '../ui/voyage-layout.css';
import '../ui/label-layout.css';
import '../ui/player-layout.css';
import '../ui/stock-layout.css';
import '../ui/viewport-layout.css';
import '../ui/harbor-finish.css';
import '../ui/miniature.css';
import '../ui/harbor-world.css';
import '../ui/phone-harbor.css';
import '../ui/market-board.css';

function ManilaScreen({ session }: { session: GameHost }) {
  const { view, role, command, connected, locked, canControl } = session;
  const net = useViewportSnapshot('.mn-screen[data-mn-layout]', '--mn-inset-');
  const minWide = { width: 900, height: 601 };
  const wide =
    net.available.width >= minWide.width &&
    net.available.height >= minWide.height;
  const frame =
    role === 'player' && !wide
      ? undefined
      : tableWorkspace(net.available, role === 'player', {
          max: role === 'player' ? 2 : 1.8,
        });
  // On wide tables the status joins the header's grid. Keep it inside the
  // toolbar so the host measures its text and avatar when placing the receipt.
  const statusInToolbar = role !== 'player' || wide;
  const game = view?.gameView as ManilaView | null;
  const [panel, setPanel] = useState<
    'menu' | 'rules' | 'ledger' | 'lookout' | null
  >(null);
  const [inspected, setInspected] = useState<CargoId | null>(null);
  const observe = (cargo: CargoId | null) => {
    setInspected(cargo);
    setPanel('lookout');
  };
  const [financeBoundary, setFinanceBoundary] = useState<string | null>(null);
  const [selection, setSelection] = useState<{
    boundary: string;
    action: Action | null;
  } | null>(null);
  const boundary = `${view?.instanceId}:${view?.branch}:${view?.decisionId ?? 'waiting'}`;
  const actions = role === 'player' ? ((view?.actions ?? []) as Action[]) : [];
  const draft =
    selection?.boundary === boundary &&
    selection.action &&
    actions.some(
      (action) => JSON.stringify(action) === JSON.stringify(selection.action),
    )
      ? selection.action
      : null;
  const select = (action: Action | null) => setSelection({ boundary, action });
  const live = useRef(session);
  useLayoutEffect(() => {
    live.current = session;
  });
  const scrollRef = useRef<HTMLDivElement>(null);
  const showStart = useBoardAnchor(
    scrollRef,
    [boundary, view?.revision, JSON.stringify(draft), locked].join('|'),
  );
  // The market and the fleet have different anchors. Do not carry an old
  // auction button's scroll position into a newly revealed set of boats.
  const fleet = Boolean(game?.boats.length);
  const hadFleet = useRef(fleet);
  useLayoutEffect(() => {
    if (fleet !== hadFleet.current) showStart();
    hadFleet.current = fleet;
  }, [fleet, showStart]);
  const choose = (action: Action) => {
    const current = live.current;
    const latest = current.view;
    const latestBoundary = `${latest?.instanceId}:${latest?.branch}:${latest?.decisionId ?? 'waiting'}`;
    if (
      boundary !== latestBoundary ||
      current.role !== 'player' ||
      !latest?.decisionId ||
      current.locked ||
      !current.connected ||
      latest.paused ||
      latest.botError ||
      latest.status !== 'playing' ||
      !latest.actions.some(
        (candidate) => JSON.stringify(candidate) === JSON.stringify(action),
      )
    )
      return;
    current.command({
      type: 'game',
      decisionId: latest.decisionId,
      action: action as unknown as JsonValue,
    });
  };
  const names = Object.fromEntries(
    view?.seats.map((seat) => [seat.id, seat.name]) ?? [],
  );
  const nameText = (text: string) =>
    Object.entries(names).reduce(
      (result, [id, name]) => result.replaceAll(id, name),
      text,
    );
  const active =
    connected && view?.status === 'playing' && !view.paused && !view.botError;
  const guidance = useActionGuidance({
    boundary,
    enabled: Boolean(
      role === 'player' &&
      active &&
      !locked &&
      view?.decisionId &&
      ((game?.phase === 'financing' &&
        game.payment?.seatId === game.self?.seatId) ||
        actions.some(
          (action) =>
            !['mortgage', 'repay', 'next-voyage'].includes(action.type),
        )),
    ),
    revision: view?.revision,
    scrollRef,
  });
  const { goToAction } = guidance;
  const saved =
    session.motion.length > 0 && view?.playMode !== 'test' && active;
  const notice = !connected
    ? '正在重新连接'
    : (view?.botError ??
      (view?.paused
        ? view.restored
          ? '存档已恢复，等待房主继续'
          : '游戏已暂停'
        : view?.status === 'ended' && game?.phase !== 'ended'
          ? (view.endReason ?? '对局已结束')
          : ''));
  const nextVoyage = view?.lifecycleActions.find(
    (action) => (action as Action).type === 'next-voyage',
  ) as Action | undefined;
  const playerNextVoyage = actions.find(
    (action) => action.type === 'next-voyage',
  );
  const actor =
    game && !['round-result', 'ended', 'auction'].includes(game.phase)
      ? view?.seats.find((seat) => seat.id === game.turnSeat)
      : undefined;
  const actionJump = game &&
    role === 'player' &&
    game.phase !== 'financing' &&
    game.phase !== 'round-result' &&
    game.phase !== 'ended' &&
    actions.length > 0 && (
      <button
        className="mn-action-link"
        onClick={goToAction}
        disabled={!guidance.highlighted}
        data-mn-action-visible={guidance.actionVisible || undefined}
        data-mn-guidance={
          guidance.highlighted
            ? guidance.pulsing
              ? 'pulse'
              : 'active'
            : undefined
        }
        aria-label="定位到本人操作区"
      >
        <CopperMark
          kind={
            game.phase === 'place'
              ? 'worker'
              : game.phase === 'share'
                ? 'shares'
                : 'list'
          }
        />
        <span>
          {draft
            ? '查看选择'
            : game.phase === 'setup'
              ? '装船'
              : game.phase.startsWith('pilot')
                ? '领航'
                : game.phase === 'share'
                  ? '购股'
                  : game.phase === 'place'
                    ? '派遣'
                    : game.phase === 'auction'
                      ? '竞拍'
                      : game.phase === 'board'
                        ? '登船'
                        : game.phase === 'plunder'
                          ? '掠夺'
                          : '本人操作'}{' '}
          ↓
        </span>
      </button>
    );
  const status =
    game && view ? (
      <section
        className="mn-status"
        aria-label="当前阶段"
        data-mn-phase={game.phase}
      >
        <div className="mn-current-turn">
          {actor && (
            <img
              className="mn-actor-avatar"
              src={avatarFor(actor.avatarId ?? 'avatar-1')}
              alt={`${actor.name}正在行动`}
            />
          )}
          <div className="mn-current-turn-copy">
            {role === 'player' && game.phase === 'round-result' ? (
              <span className="mn-result-heading">
                <span className="mn-mobile-voyage">第 {game.voyage} 航次</span>
                <strong className="mn-phase-name">
                  {phaseNames[game.phase]}
                </strong>
              </span>
            ) : (
              <>
                <span className="mn-mobile-voyage">第 {game.voyage} 航次</span>
                <strong className="mn-phase-name">
                  {phaseNames[game.phase]}
                </strong>
              </>
            )}
            <span className="mn-status-detail">
              {game.phase === 'round-result' ? (
                role === 'player' ? (
                  <button
                    type="button"
                    className="mn-ledger-jump"
                    onClick={() => {
                      const receipt =
                        scrollRef.current?.querySelector<HTMLButtonElement>(
                          '.mn-result-toggle',
                        );
                      if (!receipt) return;
                      if (receipt.getAttribute('aria-expanded') === 'false')
                        receipt.click();
                      showStart();
                      scrollRef.current
                        ?.querySelector('.mn-result-body')
                        ?.scrollTo({ top: 0, behavior: 'instant' });
                      receipt.focus({ preventScroll: true });
                    }}
                  >
                    查看收支
                  </button>
                ) : canControl || playerNextVoyage ? (
                  '收支已结算，可启程'
                ) : (
                  '收支已结算，等待启程'
                )
              ) : game.phase === 'auction' ? (
                actions.length ? (
                  '公开竞价'
                ) : (
                  '等待其他席位'
                )
              ) : game.turnSeat ? (
                <>
                  <span className="mn-actor-name">
                    {names[game.turnSeat] ?? '商人'}
                  </span>
                  <span className="mn-turn-hint">
                    {game.turnSeat === game.self?.seatId ? '轮到你' : '行动'}
                  </span>
                </>
              ) : game.phase === 'ended' ? (
                '一项货物达到 30，比较最终财富'
              ) : (
                '等待保存结果'
              )}
              {statusInToolbar && actionJump}
            </span>
            {game.phase === 'auction' && (
              <span className="mn-auction-standing">
                {game.auction.highBidder ? (
                  <>
                    <span className="mn-leading-bid">
                      最高 ₱{game.auction.bid}
                    </span>{' '}
                    <span className="mn-leading-player">
                      领先：{names[game.auction.highBidder] ?? '商人'}
                    </span>
                  </>
                ) : (
                  '尚无人出价'
                )}
              </span>
            )}
          </div>
        </div>
        {!statusInToolbar && actionJump}
        {game.boats.length > 0 && (
          <button
            type="button"
            className="mn-sail-log"
            onClick={() => observe(null)}
            title="观察港湾"
            aria-label={'观察港湾，航行 ' + Math.min(3, game.movement) + '/3'}
          >
            <CopperMark kind="voyage" />
            <span>航行 {Math.min(3, game.movement)}/3</span>
            <span className="mn-sail-knots" aria-hidden="true">
              {[1, 2, 3].map((step) => (
                <i key={step} data-complete={game.movement >= step} />
              ))}
            </span>
          </button>
        )}
        {!statusInToolbar && <PlayModeBadge mode={view.playMode} />}
        <div className="mn-stage-action">
          {role === 'player' &&
            game.phase === 'financing' &&
            game.payment?.seatId === game.self?.seatId && (
              <button
                className="mn-payment-link"
                onClick={goToAction}
                disabled={!guidance.highlighted}
                data-mn-guidance={
                  guidance.highlighted
                    ? guidance.pulsing
                      ? 'pulse'
                      : 'active'
                    : undefined
                }
              >
                <span>需要付款</span>
                <strong>去处理 ↓</strong>
              </button>
            )}
          {game.phase === 'round-result' &&
            ((canControl && nextVoyage) || playerNextVoyage) && (
              <button
                className="mn-primary mn-next-voyage"
                disabled={locked || !active}
                onClick={() =>
                  canControl && nextVoyage
                    ? command({
                        type: 'lifecycle',
                        action: nextVoyage as unknown as JsonValue,
                      })
                    : playerNextVoyage && choose(playerNextVoyage)
                }
              >
                <CopperMark kind="voyage" />
                <span>下一航次</span>
              </button>
            )}
          {canControl && game.phase === 'ended' && (
            <button
              className="mn-primary"
              disabled={locked}
              onClick={() => command({ type: 'replay' })}
            >
              再玩一局
            </button>
          )}
        </div>
      </section>
    ) : null;
  return (
    <main
      data-player-table={role === 'player' ? 'landscape' : undefined}
      className={`manila-screen mn-screen mn-screen--${role}${role === 'player' && wide ? ' mn-wide' : ''}`}
      data-mn-layout={role !== 'player' ? 'H' : wide ? 'L' : 'P'}
      data-mn-world
      data-player-min-wide={
        role === 'player' ? minWide.width + 'x' + minWide.height : undefined
      }
      style={
        {
          '--mn-viewport-width': `${net.viewport.width}px`,
          ...(frame && {
            '--mn-work-width': frame.width + 'px',
            '--mn-work-height': frame.height + 'px',
            '--mn-unit': frame.scale + 'px',
            '--mn-piece-scale': Math.min(frame.scale, 1.6),
          }),
          '--mn-viewport-height': `${net.viewport.height}px`,
          '--mn-safe-top': `${net.safeInsets.top}px`,
          '--mn-safe-bottom': `${net.safeInsets.bottom}px`,
          '--mn-safe-left': `${net.safeInsets.left}px`,
          '--mn-safe-right': `${net.safeInsets.right}px`,
        } as CSSProperties
      }
      data-phase={game?.phase}
      data-financing-self={
        game?.phase === 'financing' &&
        game.payment?.seatId === game.self?.seatId
          ? 'true'
          : 'false'
      }
      data-play-mode={view?.playMode ?? 'play'}
      data-saved-motion={saved ? 'true' : 'false'}
      data-mn-guidance-arrived={guidance.arrived || undefined}
      data-motion={
        saved && session.motion.includes('manila:sail') ? 'sail' : ''
      }
    >
      <header className="mn-toolbar">
        <ScreenLink className="button" href={`/${role}`} aria-label="返回盒子">
          ‹ <span className="mn-box-label">盒子</span>
        </ScreenLink>
        <div className="mn-brand">
          <svg viewBox="0 0 44 44" aria-hidden="true" className="mn-compass">
            <circle
              cx="22"
              cy="22"
              r="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M22 1 26 18 43 22 26 26 22 43 18 26 1 22 18 18Z"
              fill="currentColor"
            />
            <path
              d="M22 3 22 22 25 18ZM4 22H22L18 19ZM22 41V22L19 26ZM40 22H22L26 25Z"
              fill="#fff1b9"
            />
            <circle cx="22" cy="22" r="3" fill="#dfaf60" />
          </svg>
          <strong>MANILA</strong>
          <span>马尼拉经典版</span>
        </div>
        {statusInToolbar && status}
        <div className="mn-toolbar-tools">
          <ManilaEffects session={session} />
          {(statusInToolbar || !status) && (
            <PlayModeBadge mode={view?.playMode} />
          )}
          <button
            className="game-rulebook-entry mn-copper-button mn-toolbar-icon"
            aria-label="规则"
            title="规则"
            onClick={() => setPanel('rules')}
          >
            <RulebookIcon />
          </button>
          {role === 'player' && (
            <button
              className="mn-copper-button mn-toolbar-icon"
              aria-label="账本"
              title="账本"
              onClick={() => setPanel('ledger')}
            >
              <CopperMark kind="ledger" />
            </button>
          )}
          <button
            className="mn-copper-button mn-toolbar-icon"
            aria-label="菜单"
            title="菜单"
            onClick={() => setPanel('menu')}
          >
            <MenuIcon />
          </button>
          <RoomManagement session={session} lifecycleLabel="开始下一航次" />
        </div>
        <SessionFeedback session={session} mode="toolbar-save" />
      </header>
      {!statusInToolbar && status}
      <div className="mn-screen-feedback">
        <SessionFeedback session={session} mode="messages" />
        {notice && (
          <div className="mn-notice" role="status">
            <span>{notice}</span>
            {canControl && connected && view?.paused && (
              <button
                disabled={locked}
                onClick={() => command({ type: 'resume' })}
              >
                继续航行
              </button>
            )}
          </div>
        )}
      </div>
      <div
        ref={scrollRef}
        className={
          role === 'player' ? 'mn-player-scroll' : 'mn-display-content'
        }
      >
        {!game || !view ? (
          <section className="mn-empty">
            <h1>等待商人齐聚港湾</h1>
            <p>{connected ? '回到盒子入座并准备。' : '正在恢复港湾沙盘。'}</p>
            <ScreenLink className="button" href={`/${role}`}>
              回到盒子
            </ScreenLink>
          </section>
        ) : (
          <>
            {role === 'player' && game.self && (
              <section
                className="mn-private"
                data-mn-wallet={game.self.seatId}
                aria-label="本人财富与秘密股份"
              >
                <div className="mn-wallet-summary">
                  <div className="mn-cash">
                    <CopperMark kind="coin" />
                    <span>
                      现金<strong>{game.self.cash} ₱</strong>
                    </span>
                  </div>
                  <button
                    className="mn-credit"
                    type="button"
                    aria-label="股份抵押与赎回"
                    aria-haspopup="dialog"
                    aria-expanded={financeBoundary === boundary}
                    disabled={
                      !active ||
                      locked ||
                      !actions.some(
                        (action) =>
                          action.type === 'mortgage' || action.type === 'repay',
                      )
                    }
                    onClick={() => setFinanceBoundary(boundary)}
                  >
                    <CopperMark kind="credit" />
                    <span>
                      抵押可借<strong>{game.self.availableCredit} ₱</strong>
                    </span>
                  </button>
                </div>
                <DetailButton
                  title="查看股票"
                  className="mn-secret-entry"
                  detail={
                    <ShareCertificates
                      shares={game.self.shares}
                      publicView={game.phase === 'ended'}
                      compact
                    />
                  }
                >
                  <span className="mn-sealed-contract" aria-hidden="true">
                    <CopperMark kind="shares" />
                    <i />
                  </span>
                  <span className="mn-secret-label">查看股票</span>
                </DetailButton>
                {game.latest && (
                  <DetailButton
                    title="最新已保存结果"
                    className="mn-receipt-button"
                    detail={
                      <ReceiptDetail
                        voyage={game.voyage}
                        text={nameText(game.latest)}
                      />
                    }
                  >
                    <CopperMark kind="receipt" />
                    <span className="mn-receipt-label">回执</span>
                  </DetailButton>
                )}
              </section>
            )}
            <ManilaInteraction
              boundary={boundary}
              game={game}
              actions={actions}
              draft={draft}
              select={select}
              locked={locked || !active}
            >
              <div
                className={`mn-layout${game.result ? ' mn-layout--result' : ''}`}
              >
                {game.result && (
                  <VoyageResultCard
                    key={`${view.instanceId}:${view.branch}:${game.result.voyage}`}
                    game={game}
                    seats={view.seats}
                  />
                )}
                <div className="mn-main">
                  <HarborBoard
                    compactHeading={role !== 'player'}
                    observe={observe}
                    game={game}
                    names={names}
                    actions={actions}
                    draft={draft}
                    select={select}
                    locked={locked || !active}
                    market={
                      <Market
                        game={game}
                        headingAction={
                          role !== 'player' && (
                            <button
                              type="button"
                              className="mn-copper-button mn-market-ledger"
                              aria-label="账本"
                              title="账本"
                              onClick={() => setPanel('ledger')}
                            >
                              <CopperMark kind="receipt" />
                            </button>
                          )
                        }
                      />
                    }
                  >
                    {role === 'player' &&
                      game.self &&
                      game.phase !== 'round-result' &&
                      game.phase !== 'ended' && (
                        <PlayerControls
                          boundary={
                            game.phase === 'auction'
                              ? `${view?.instanceId}:${view?.branch}:${game.voyage}:auction`
                              : boundary
                          }
                          game={game}
                          actions={actions}
                          locked={locked || !active}
                          draft={draft}
                          select={select}
                          choose={choose}
                        />
                      )}
                  </HarborBoard>
                </div>
                <MerchantRack game={game} seats={view.seats} />
              </div>
            </ManilaInteraction>
          </>
        )}
      </div>
      {panel && (
        <OverlayPanel
          navigation={panel === 'menu'}
          className={`mn-overlay mn-theme mn-overlay--${panel}`}
          title={
            panel === 'lookout'
              ? '港湾全景'
              : panel === 'rules'
                ? '马尼拉图文规则'
                : panel === 'ledger'
                  ? '商人账本'
                  : '港湾菜单'
          }
          close={() => setPanel(null)}
        >
          {panel === 'lookout' ? (
            game?.boats.length ? (
              <HarborLookout
                key={[view?.instanceId, view?.branch, game.voyage].join(':')}
                game={game}
                initial={inspected}
              />
            ) : (
              <p>本航次尚未装船</p>
            )
          ) : panel === 'rules' ? (
            <RulesGuide {...manilaRulebook} />
          ) : panel === 'ledger' && game ? (
            <div className="mn-ledger">
              <header className="mn-ledger-heading">
                <CopperMark kind="ledger" />
                <strong>商人公账</strong>
                <span>第 {game.voyage} 航次</span>
              </header>
              <Players game={game} seats={view?.seats ?? []} />
              <Market game={game} />
              <DetailButton
                title="航次与岗位说明"
                detail={<VoyageDetail game={game} />}
              >
                航行 {Math.min(game.movement, 3)}/3 ⓘ
              </DetailButton>
              {game.latest && (
                <ReceiptDetail
                  voyage={game.voyage}
                  text={nameText(game.latest)}
                />
              )}
              {game.result && (
                <VoyageResultCard game={game} seats={view?.seats ?? []} />
              )}
              {game.phase === 'ended' && (
                <section className="mn-ledger-final">
                  <h2>终局股份与财富</h2>
                  <p>现金 ＋ 股份市值 − 每张抵押股份 15 ₱；财富相同并列。</p>
                  <ul className="mn-log">
                    {game.seatOrder.map((id) => (
                      <li key={id}>
                        <div className="mn-ledger-total">
                          <strong>{names[id]}</strong>
                          <b>{game.scores?.[id]} ₱</b>
                        </div>
                        <RevealedShares
                          shares={game.players[id]!.revealedShares}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          ) : (
            <>
              {!!game?.boats.length && (
                <button
                  type="button"
                  className="mn-survey-entry"
                  onClick={() => observe(null)}
                >
                  观察港湾
                </button>
              )}
              <div className="dialog-actions game-menu-settings">
                <Settings session={session} />
              </div>
            </>
          )}
        </OverlayPanel>
      )}
      {financeBoundary === boundary &&
        role === 'player' &&
        game &&
        connected &&
        !view?.paused && (
          <OverlayPanel
            title="股份抵押与赎回"
            close={() => setFinanceBoundary(null)}
          >
            <div className="mn-stock-finance">
              <Finance
                game={game}
                actions={actions}
                locked={locked}
                choose={choose}
              />
            </div>
          </OverlayPanel>
        )}
      <PlayModeControl session={session} />
    </main>
  );
}

export const client: GameClient = {
  table: {
    scene: () => import('../table/official'),
    guide: () => import('../table/guide'),
    lifecycleLabel: '开始下一航次',
    theme: 'harbor',
    ambience: 'harbor',
  },
  turnPrompt(view, seat) {
    const g = view as ManilaView;
    return (
      g.turnSeat === seat && g.phase !== 'auction' && g.phase !== 'financing'
    );
  },
  Screen: ManilaScreen,
  savedChanges,
  motionDuration: 1400,
};
