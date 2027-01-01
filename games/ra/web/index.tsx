/* eslint-disable react-refresh/only-export-components -- Lazy adapter exports a GameClient. */
import { useId, useState, type CSSProperties } from 'react';
import {
  RulebookIcon,
  SoundIcon,
  useSoundPreference,
} from '@tablemax/web-host';
import {
  Settings,
  avatarFor,
  OverlayPanel,
  RoomManagement,
  RulesGuide,
  ScreenLink,
  SessionFeedback,
  SettingHelp,
  sceneAxis,
  tableWorkspace,
  useViewportSnapshot,
  useAudioOutput,
  type GameClient,
  type GameHost,
} from '@tablemax/web-host';
import type { Action, RaView } from '../rules';
import { tileNames } from '../rules/data';
import { holdingsBreakdown, scoreDelta } from '../rules/scoring';
import { SunDisk, TableArt, TileFace } from './art';
import { RaPresentation, RaSetupSettings } from './presentation';
import { scoreCategories, type SettlementTable } from './settlement';
import { RaEffects } from './effects';
import { liveRaFeedback } from './feedback';
import {
  PlayerBoard,
  PlayerSummary,
  AuctionBadge,
  LotInspection,
} from './player-board';
import { Horizon } from './horizon';
import { TempleScene } from './TempleScene';
import { AuctionRecap, AuctionRecordPanel } from './auction-recap';
import { DecisionControls, type Exchange } from './decision-controls';
import { raRulebook } from './rules-guide';
import RaPreferences from '../table/preferences';
import { finalRanks } from '../table/domain';
import './ra.css';
import './table-details.css';
import './player-wide.css';
import './temple.css';
import './era.css';
import { WingedSun } from './WingedSun';
import './nile.css';
import './short-table.css';
import './scene.css';

const causes = {
  drawRa: '抽到拉',
  invokeFull: '满行呼唤拉',
  invokeOpen: '呼唤拉',
};
const pushBoatPreference = 'tablemax:ra:auction-push-boat';

function RaScreen({ session }: { session: GameHost }) {
  const viewportId = useId();
  const viewport = useViewportSnapshot(
    `[data-ra-viewport="${viewportId}"]`,
    '--ra-safe-',
  );
  const player = session.role === 'player';
  const frame = tableWorkspace(viewport.available, player);
  const canPlay = useAudioOutput();
  const [soundEnabled, setSoundEnabled] = useSoundPreference();
  const quiet =
    !session.connected ||
    session.view?.playMode !== 'play' ||
    !!session.view?.paused ||
    !!session.view.botError;
  const audioEnabled = canPlay && soundEnabled && !quiet;
  const boatSettingId = useId();
  const [pushBoat, setPushBoat] = useState(() => {
    try {
      return localStorage.getItem(pushBoatPreference) === '1';
    } catch {
      return false;
    }
  });
  const [ignoredPush, setIgnoredPush] = useState('');
  const feedback = liveRaFeedback(session);
  const pushKey = feedback?.events.some((event) => event.kind === 'ra-invoke')
    ? `${feedback.instanceId}:${feedback.branch}:${feedback.revision}`
    : '';
  const [topPanel, setTopPanel] = useState<'rules'>();
  const [detailPanel, setDetailPanel] = useState<'record' | 'opponents'>();
  const [showScores, setShowScores] = useState<{
    seat: string;
    boundary: string;
  }>();
  const [exchange, setExchange] = useState<{
    key: string;
    target?: Exchange;
  }>();
  const game = session.view?.gameView as RaView | null;
  const name = (id: string) =>
    session.view?.seats.find((seat) => seat.id === id)?.name ?? id;
  const portrait = (id: string) => {
    const seat = session.view?.seats.find((entry) => entry.id === id);
    return seat && avatarFor(seat.avatarId);
  };
  const acting =
    session.connected && !session.view?.paused ? game?.actor : null;
  const ownBoard =
    session.role === 'player'
      ? game?.players.find((player) => player.seat === session.self?.id)
      : undefined;
  const projectedParts =
    ownBoard?.private &&
    game &&
    !game.pending &&
    game.phase !== 'ended' &&
    game.phase !== 'settlement'
      ? holdingsBreakdown(
          ownBoard.held.map((tile) => tile.id),
          game.players.map((player) => player.held.map((tile) => tile.id)),
          game.epoch,
        )
      : null;
  const projection =
    projectedParts && ownBoard?.private
      ? {
          parts: projectedParts,
          delta: scoreDelta(ownBoard.private.score, projectedParts),
        }
      : null;
  const decisionKey = session.view?.decisionId
    ? `${session.view.instanceId}:${session.view.branch}:${session.view.decisionId}`
    : '';
  const exchangeOptions = ((session.view?.actions ?? []) as Action[]).filter(
    (action): action is Exchange => action.type === 'spendGod',
  );
  const currentExchange = exchange?.key === decisionKey ? exchange : undefined;
  const exchangeTarget = exchangeOptions.find(
    (option) =>
      option.slot === currentExchange?.target?.slot &&
      option.tileId === currentExchange.target.tileId &&
      option.godId === currentExchange.target.godId,
  );
  const godMode =
    exchangeOptions.length > 0 &&
    (game?.phase === 'godChain' || Boolean(currentExchange));
  const auction = game?.auction;
  // Keep normal submission progress mounted at its original anchor through
  // the change of actor. Only actionable failures belong beside the disks.
  const bidError = Boolean(
    session.messageKind === 'error' &&
    auction &&
    ownBoard &&
    session.view?.decisionId &&
    session.view.actions.length,
  );
  const feedbackMessages = (
    <SessionFeedback session={session} mode="messages" />
  );
  const highestBid = auction?.bids.filter((bid) => bid.disk !== null).at(-1);
  const auctionStatus = (seat: string) =>
    auction
      ? {
          caller: seat === auction.caller ? causes[auction.cause] : undefined,
          bid: auction.bids.find((bid) => bid.seat === seat)?.disk,
          highest: highestBid?.seat === seat,
        }
      : undefined;
  const ranks = game?.phase === 'ended' ? finalRanks(game) : [];
  const boundary = `${session.view?.instanceId}:${session.view?.branch}`;
  const scoreDetails = ranks.find(
    (result) =>
      result.seat === showScores?.seat && boundary === showScores.boundary,
  );
  const lastAuction = game?.lastAuction;
  const seatCards = (settlementTable?: SettlementTable) => (
    <section
      className="ra-seats ra-public-seats"
      aria-label={ranks.length ? '终局排名' : '玩家摘要'}
    >
      {game?.players.map((player) => (
        <PlayerSummary
          key={player.seat}
          player={player}
          name={name(player.seat)}
          portrait={portrait(player.seat)}
          active={player.seat === acting}
          auction={auctionStatus(player.seat)}
          table
          score={
            game.publicScoring
              ? game.publicScores?.find((entry) => entry.seat === player.seat)
                  ?.total
              : undefined
          }
          result={ranks.find((result) => result.seat === player.seat)}
          showScores={() => setShowScores({ seat: player.seat, boundary })}
          settlementTable={settlementTable}
        />
      ))}
    </section>
  );
  return (
    <main
      data-player-table={player ? 'landscape' : undefined}
      className="ra-table shell"
      data-ra-viewport={viewportId}
      data-ra-world
      data-epoch={game?.epoch}
      style={
        {
          '--ra-work-width': frame.width + 'px',
          '--ra-work-height': frame.height + 'px',
          '--ra-display-unit': frame.scale + 'px',
        } as CSSProperties
      }
      data-role={session.role}
      data-players={game?.players.length}
    >
      <Horizon epoch={game?.epoch} />
      {game && (
        <TempleScene
          epoch={game.epoch}
          player={player}
          compact={
            player &&
            (viewport.available.width < 1000 || viewport.available.height < 580)
          }
        />
      )}
      <header className="ra-header">
        <ScreenLink
          className="button secondary ra-home"
          href={`/${session.role}`}
          aria-label="返回盒子"
          title="返回盒子"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 12H4m6 6-6-6 6-6" />
          </svg>
          <span>返回盒子</span>
        </ScreenLink>
        <div className="ra-heading">
          <h1 data-save-obstacle>
            <span className="ra-brand-mark" aria-hidden="true">
              <SunDisk />
            </span>
            太阳神
          </h1>
        </div>
        <div className="ra-toolbar-controls">
          {session.role === 'host' && (
            <button
              type="button"
              className="secondary ra-sound"
              disabled={quiet}
              aria-pressed={soundEnabled && !quiet}
              aria-label={
                quiet
                  ? '当前暂停提示音'
                  : soundEnabled
                    ? '提示音已开启，点击静音'
                    : '提示音已静音，点击开启'
              }
              onClick={() => setSoundEnabled(!soundEnabled)}
            >
              <SoundIcon enabled={soundEnabled && !quiet} />
            </button>
          )}
          <button
            type="button"
            className="secondary ra-rule-control"
            aria-label="规则"
            aria-haspopup="dialog"
            title="规则"
            onClick={() => setTopPanel('rules')}
          >
            <RulebookIcon />
          </button>
          {session.role !== 'public' && (
            <Settings
              session={session}
              iconOnly
              localGamePreferences={
                <div className="display-settings-choice ra-push-setting">
                  <SettingHelp
                    id={boatSettingId}
                    label="玩家拍卖推船"
                    hint="主动开拍时，太阳船短暂前探后归位。此项仅适用于当前设备。"
                  />
                  <button
                    type="button"
                    className="secondary"
                    role="switch"
                    aria-checked={pushBoat}
                    aria-labelledby={boatSettingId}
                    onClick={() => {
                      setIgnoredPush(pushKey);
                      setPushBoat(!pushBoat);
                      try {
                        localStorage.setItem(
                          pushBoatPreference,
                          pushBoat ? '0' : '1',
                        );
                      } catch {
                        // The setting still works for this page without storage.
                      }
                    }}
                  >
                    <span
                      className={`settings-switch${pushBoat ? ' settings-switch--on' : ''}`}
                      aria-hidden="true"
                    />
                    {pushBoat ? '已开启' : '已关闭'}
                  </button>
                </div>
              }
            />
          )}
          <RoomManagement session={session} lifecycleLabel="进入下一时代" />
        </div>
        <SessionFeedback session={session} mode="toolbar-save" />
      </header>
      {topPanel === 'rules' && (
        <OverlayPanel
          title="太阳神规则"
          className="ra-rules-panel"
          close={() => setTopPanel(undefined)}
        >
          <RulesGuide {...raRulebook} />
        </OverlayPanel>
      )}
      <div className="ra-feedback-slot">{!bidError && feedbackMessages}</div>
      <RaEffects session={session} game={game} audioEnabled={audioEnabled} />
      {game && (
        <>
          <div className="ra-player-layout">
            <div className="ra-player-table">
              <section className="ra-board" aria-label="公共牌桌">
                <div className="ra-status">
                  <WingedSun />
                  <h2>
                    {game.epoch < 3 && (
                      <TableArt
                        piece={
                          game.epoch === 1 ? 'epoch-first' : 'epoch-second'
                        }
                        className="ra-epoch-art"
                      />
                    )}
                    第 {game.epoch} 时代
                  </h2>
                  <strong>
                    {game.winner
                      ? `${name(game.winner)}获胜`
                      : !session.connected
                        ? '正在重新连接'
                        : session.view?.paused
                          ? '游戏已暂停'
                          : game.actor
                            ? `${name(game.actor)}行动`
                            : '对局结束'}
                  </strong>
                  <span className="ra-central-disk">
                    <span className="ra-center-label">中央盘</span>{' '}
                    <SunDisk value={game.center} />
                  </span>
                </div>
                <RaTrack
                  key={game.epoch}
                  drawn={game.raDrawn}
                  limit={game.limit}
                  pushKey={pushBoat && pushKey !== ignoredPush ? pushKey : ''}
                />
                <ol className="ra-lot" aria-label="拍卖行">
                  {game.lot.map((tile, index) => {
                    const target = godMode
                      ? exchangeOptions.find((action) => action.slot === index)
                      : undefined;
                    return (
                      <li
                        key={index}
                        data-occupied={tile !== null}
                        data-god-blocked={
                          Boolean(godMode && tile && !target) || undefined
                        }
                        aria-label={`第 ${index + 1} 格 ${tile ? tileNames[tile.face] : '空'}`}
                      >
                        {tile &&
                          (target ? (
                            <button
                              type="button"
                              className="ra-lot-target"
                              aria-label={`换取第 ${index + 1} 格 ${tileNames[tile.face]}`}
                              aria-pressed={exchangeTarget?.tileId === tile.id}
                              disabled={session.locked}
                              onClick={() =>
                                setExchange(
                                  exchangeTarget?.tileId === tile.id
                                    ? { key: decisionKey }
                                    : { key: decisionKey, target },
                                )
                              }
                            >
                              <TileFace tile={tile} decorative />
                            </button>
                          ) : godMode ? (
                            <TileFace tile={tile} decorative />
                          ) : (
                            <LotInspection
                              key={`${session.view?.instanceId}:${session.view?.branch}:${tile.id}`}
                              tile={tile}
                              slot={index + 1}
                            />
                          ))}
                      </li>
                    );
                  })}
                </ol>
                <TableArt piece="auction-board" className="ra-board-ornament" />
                <div className="ra-board-note" role="status">
                  {game.pending ? (
                    <strong className="ra-pending">
                      <TileFace tile={game.pending.tile} />
                      {name(game.pending.owner)}处理灾难
                    </strong>
                  ) : auction ? (
                    <div className="ra-lot-status">
                      <span>拍品 {game.lot.filter(Boolean).length} 块</span>
                      <strong
                        title={highestBid ? name(highestBid.seat) : undefined}
                      >
                        {highestBid
                          ? `最高出价 ${highestBid.disk}`
                          : '尚无人出价'}
                      </strong>
                      {highestBid && (
                        <span className="ra-leader">
                          {name(highestBid.seat)}
                        </span>
                      )}
                    </div>
                  ) : game.phase === 'ended' ? (
                    game.lot.some(Boolean) ? (
                      '剩余拍品不计分'
                    ) : (
                      '第三时代已结算'
                    )
                  ) : game.phase === 'settlement' ? (
                    session.view?.lifecycleActions.some(
                      (a) => (a as Action).type === 'nextEpoch',
                    ) ? (
                      <button
                        disabled={session.locked}
                        onClick={() =>
                          session.command({
                            type: 'lifecycle',
                            action: { type: 'nextEpoch' },
                          })
                        }
                      >
                        进入下一时代
                      </button>
                    ) : (
                      '等待房主或管理员继续'
                    )
                  ) : game.epoch > 1 ? (
                    `第 ${game.epoch - 1} 时代已结算`
                  ) : null}
                </div>
              </section>
              {ownBoard && !ranks.length && (
                <section
                  className="ra-compact-auction"
                  data-auction={Boolean(auction)}
                  aria-label={auction ? '各席竞拍状态' : '同桌玩家'}
                  style={{
                    gridTemplateColumns: `repeat(${game.players.length}, minmax(0, 1fr))`,
                  }}
                >
                  <h2 className="ra-wide-seats-title">
                    {auction ? '竞价席位' : '同桌玩家'}
                  </h2>
                  {game.players.map((player) => {
                    const status = auctionStatus(player.seat);
                    const label =
                      status?.bid === null
                        ? '跳过'
                        : status?.highest
                          ? '最高'
                          : status?.bid !== undefined
                            ? '出价'
                            : status?.caller
                              ? '发起'
                              : undefined;
                    return (
                      <article
                        key={player.seat}
                        data-active={player.seat === acting}
                      >
                        <img
                          className="ra-seat-portrait"
                          src={portrait(player.seat)}
                          alt=""
                          draggable={false}
                        />
                        <span
                          className="ra-auction-seat-name"
                          title={name(player.seat)}
                        >
                          {player.seat === ownBoard.seat
                            ? '我'
                            : name(player.seat)}
                        </span>
                        <div className="ra-player-seat-status">
                          <AuctionBadge status={status} />
                          {label && (
                            <span
                              className="ra-wide-seat-label"
                              aria-hidden="true"
                            >
                              {label}
                            </span>
                          )}
                        </div>
                        {viewport.available.width >= 1000 &&
                          viewport.available.height >= 580 && (
                            <div
                              className="ra-public-wallet"
                              role="group"
                              aria-label="本时代太阳盘"
                            >
                              {player.disks.map((value) => (
                                <SunDisk key={value} value={value} />
                              ))}
                              {Array.from({ length: player.spent }, (_, i) => (
                                <SunDisk key={'back-' + i} />
                              ))}
                            </div>
                          )}
                      </article>
                    );
                  })}
                </section>
              )}
              {ownBoard && lastAuction && !ranks.length && (
                <div className="ra-wide-recap">
                  <AuctionRecap
                    record={lastAuction}
                    name={name}
                    open={() => setDetailPanel('record')}
                  />
                </div>
              )}
              {ownBoard && ranks.length > 0 && (
                <section className="ra-phone-ranking" aria-label="终局排名">
                  <ol>
                    {ranks.map(({ seat, rank, total }) => (
                      <li key={seat} data-rank={rank}>
                        <button
                          type="button"
                          className="ra-rank-review"
                          onClick={() => setShowScores({ seat, boundary })}
                          aria-label={`第 ${rank} 名，${name(seat)}，${total} 分，查看时代计分`}
                        >
                          <span>
                            第 {rank} 名 {name(seat)}
                          </span>
                          <b>{total} 分</b>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </div>
            <div className="ra-player-self">
              {ownBoard && (
                <DecisionControls
                  decisionKey={decisionKey}
                  session={session}
                  feedback={bidError && feedbackMessages}
                  game={game}
                  player={ownBoard}
                  exchange={exchangeTarget}
                  godMode={godMode}
                  enterGod={() => setExchange({ key: decisionKey })}
                  exitGod={() => setExchange(undefined)}
                  clearTarget={() => setExchange({ key: decisionKey })}
                  savedFeedback={Boolean(feedback)}
                />
              )}
              {ownBoard && (
                <PlayerBoard
                  player={ownBoard}
                  name={name(ownBoard.seat)}
                  active={ownBoard.seat === acting}
                  ended={game.phase === 'ended'}
                  epoch={game.epoch}
                  projection={projection}
                  primary
                  footer={
                    <nav className="ra-player-board-nav" aria-label="牌桌明细">
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => setDetailPanel('opponents')}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <circle cx="9" cy="8" r="3" />
                          <path d="M3 19v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 5a3 3 0 0 1 0 6m2 2a4 4 0 0 1 3 4v2" />
                        </svg>
                        其他玩家
                      </button>
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => setDetailPanel('record')}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 4h12v16H6zM9 8h6m-6 4h6m-6 4h4" />
                        </svg>
                        拍卖记录
                      </button>
                    </nav>
                  }
                />
              )}
            </div>
          </div>
          {!ownBoard &&
            (session.role === 'host' ? (
              <RaPresentation
                key={[
                  session.view?.instanceId,
                  session.view?.branch,
                  session.view?.paused,
                  session.view?.playMode,
                  session.connected,
                ].join(':')}
                session={session}
                game={game}
                audioEnabled={audioEnabled}
              >
                {seatCards}
              </RaPresentation>
            ) : (
              seatCards()
            ))}
          {!ownBoard && lastAuction && (
            <AuctionRecap
              record={lastAuction}
              name={name}
              open={() => setDetailPanel('record')}
            />
          )}
          {ownBoard && detailPanel === 'opponents' && (
            <OverlayPanel
              title="其他玩家"
              className="ra-detail-panel ra-detail-panel--player"
              close={() => setDetailPanel(undefined)}
            >
              <div className="ra-opponent-list">
                {game.players
                  .filter((player) => player.seat !== ownBoard.seat)
                  .map((player) => (
                    <PlayerSummary
                      key={player.seat}
                      player={player}
                      name={name(player.seat)}
                      portrait={portrait(player.seat)}
                      active={player.seat === acting}
                      auction={auctionStatus(player.seat)}
                    />
                  ))}
              </div>
            </OverlayPanel>
          )}
          {detailPanel === 'record' && (
            <AuctionRecordPanel
              record={lastAuction ?? null}
              name={name}
              player={Boolean(ownBoard)}
              close={() => setDetailPanel(undefined)}
            />
          )}
          {scoreDetails && (
            <OverlayPanel
              title={`${name(scoreDetails.seat)}的时代计分`}
              close={() => setShowScores(undefined)}
              className="ra-epoch-paper"
            >
              <div className="ra-final-summary">
                <span>第 {scoreDetails.rank} 名</span>
                <strong>{scoreDetails.total} 分</strong>
              </div>
              {scoreDetails.tied && (
                <p>
                  同分比较最高圆盘 <b>{scoreDetails.highest}</b>
                </p>
              )}
              <table
                className="ra-score-table ra-record-list"
                aria-label="各时代计分明细"
              >
                <thead>
                  <tr>
                    <th scope="col">类别</th>
                    {scoreDetails.scores.map((s) => (
                      <th key={s.epoch} scope="col">
                        时代 {s.epoch}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {scoreCategories.map(([kind, title]) => (
                    <tr key={kind} data-category={kind}>
                      <th scope="row">{title}</th>
                      {scoreDetails.scores.map((s) => {
                        const deferred =
                          s.epoch < 3 &&
                          (kind === 'monument' || kind === 'disks');
                        const points = s.parts[kind];
                        return (
                          <td
                            key={s.epoch}
                            data-sign={
                              deferred || !points
                                ? 'none'
                                : points > 0
                                  ? 'plus'
                                  : 'minus'
                            }
                          >
                            {deferred
                              ? '—'
                              : points > 0
                                ? '+' + points
                                : points}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">本次变动</th>
                    {scoreDetails.scores.map((s) => (
                      <td key={s.epoch}>
                        {s.delta > 0 ? '+' : ''}
                        {s.delta}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">累计</th>
                    {scoreDetails.scores.map((s) => (
                      <td key={s.epoch}>{s.total}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
              <p>起始 10 分，累计最低为 0 分。横线表示该时代不计此项。</p>
            </OverlayPanel>
          )}
        </>
      )}
    </main>
  );
}

function RaTrack({
  drawn,
  limit,
  pushKey,
}: {
  drawn: number;
  limit: number;
  pushKey: string;
}) {
  const position = drawn
    ? (sceneAxis(0, 100, limit)?.project(drawn - 0.5) ?? 0)
    : 0;
  return (
    <div className="ra-track">
      <span>
        拉轨{' '}
        <b>
          {drawn}／{limit}
        </b>
      </span>
      <div
        className="ra-track-slots"
        role="progressbar"
        aria-label="拉轨"
        aria-valuenow={drawn}
        aria-valuemin={0}
        aria-valuemax={limit}
      >
        {Array.from({ length: limit }, (_, index) => (
          <span
            key={index}
            className="ra-track-step"
            data-filled={index < drawn}
            data-current={index + 1 === drawn}
            data-terminal={index + 1 === limit}
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
            </svg>
          </span>
        ))}
        <span
          className="ra-track-token"
          data-active={drawn > 0}
          style={{ left: `${position}%` }}
          aria-hidden="true"
        >
          <TableArt
            key={pushKey}
            piece="sun-boat"
            className={
              pushKey ? 'ra-track-boat ra-track-nudge' : 'ra-track-boat'
            }
          />
        </span>
      </div>
    </div>
  );
}

export const client: GameClient = {
  Screen: RaScreen,
  table: {
    scene: () => import('../table/index'),
    guide: () => import('../table/guide'),
    Preferences: RaPreferences,
    theme: 'papyrus',
    ambience: 'desert',
    lifecycleLabel: '进入下一时代',
  },
  SetupSettings: RaSetupSettings,
  savedChanges: () => [],
  motionDuration: 0,
};
