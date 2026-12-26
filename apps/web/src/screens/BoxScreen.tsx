import { useGameDetails } from '../game-clients/details';
import { useState, useId, type CSSProperties } from 'react';
import { tableWorkspace, useViewportSnapshot } from '@tablemax/web-host';
import { useCoverTone } from '../assets/cover-tone';
import {
  AVATAR_PRESETS,
  playerNameError,
  PLAYER_NAME_INPUT_LIMIT,
  type AvatarId,
  type BotDifficulty,
} from '@tablemax/protocol';
import { gameCover } from '../assets/game-covers';
import { avatarFor } from '../assets/avatars';
import appIcon from '../../../../assets/platform/app-icon-180.png';
import { ScreenLink } from '../components/ScreenLink';
import {
  RoomManagement,
  RoomManagementControl,
} from '../components/RoomManagement';
import { InviteFriends } from '../components/InviteFriends';
import { BoxFeedback } from '../components/BoxFeedback';
import { SaveStatus } from '../components/SaveStatus';
import { Notifications } from '../components/notifications/Notifications';
import { RoomTable } from '../components/RoomTable';
import { TabletopMark } from '../components/TabletopMark';
import {
  BoxOverlayPanel as OverlayPanel,
  BoxPanelScope,
} from '../components/BoxOverlayPanel';
import { SeatSettings } from '../components/SeatSettings';
import { GameLibrary } from '../components/GameLibrary';
import { PlayModeControl } from '../components/PlayModeControl';
import { PlayModeBadge } from '../components/PlayModeBadge';
import { AvatarPicker } from '../components/AvatarPicker';
import { AvatarUpload } from '../components/AvatarUpload';
import { GameIntroduction } from '../components/GameIntroduction';
import { Settings } from '../components/CountdownSettings';
import { BeginnerGuidanceSetting } from '@tablemax/web-host';
import { LobbyReadiness } from '../components/LobbyReadiness';
import { BotInformation } from '../components/BotInformation';
import { GameplaySelector } from '../components/GameplaySelector';
import type { RoomSession } from '../session/useRoomSession';
import { useDeviceTransfer } from '../session/useDeviceTransfer';
import { DeviceTransfer } from '../components/DeviceTransfer';
import { RepositoryLink } from '../components/RepositoryLink';
import { ApplicationUpdate } from '../components/ApplicationUpdate';
import { feedbackText } from '../content/feedback';
import { useNotifications } from '../components/notifications/context';
import { navigate } from '../navigation';
import { useSeatRemoval } from '../components/useSeatRemoval';
import {
  botDifficultyNames,
  availableBotDifficulties,
} from '../content/bot-difficulty';
import './box-refinements.css';
import './box-lobby.css';
import './box-tabletop.css';
import './scene-world.css';

type BoxPanel =
  'intro' | 'seats' | 'library' | 'bot-info' | 'avatars' | 'transfer' | null;

export function BoxScreen({ session }: { session: RoomSession }) {
  return (
    <Notifications>
      <BoxPanelScope>
        <BoxScreenContent session={session} />
      </BoxPanelScope>
    </Notifications>
  );
}

function BoxScreenContent({ session }: { session: RoomSession }) {
  const notifications = useNotifications();
  const [nameRejected, setNameRejected] = useState(false);
  const removal = useSeatRemoval(session);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('default');
  const [panel, setPanel] = useState<BoxPanel>(null);
  const [draftAvatar, setDraftAvatar] = useState<AvatarId | null>(null);
  const [draftImage, setDraftImage] = useState<string | null>(null);
  const {
    role,
    view,
    self,
    isHost,
    canControl,
    canManageSeats,
    locked,
    command,
    name,
    setName,
    credential,
    busy,
    join,
    connected,
  } = session;
  const nameError = playerNameError(name);
  const game = view?.game;
  const levels = availableBotDifficulties(game, true);
  const currentLevels = availableBotDifficulties(game);
  const hasUnsupportedLevel = view?.seats.some(
    (seat) =>
      seat.controller === 'bot' &&
      !currentLevels.includes(seat.botDifficulty ?? 'default'),
  );
  const selectedDifficulty = levels.includes(difficulty)
    ? difficulty
    : levels[0]!;
  const { details } = useGameDetails(game?.id, game?.releaseRef);
  const transfer = useDeviceTransfer(
    role === 'player' && !credential,
    (token) => {
      session.setPlayerCredential(token);
      if (view?.gameView) navigate('/player/game');
    },
  );
  const cover = gameCover(game?.id);
  const light = useCoverTone(cover);
  const boxId = useId();
  const viewport = useViewportSnapshot(
    `[data-box-viewport="${boxId}"]`,
    '--box-safe-',
  );
  const frame = tableWorkspace(viewport.available, false, {
    width: 1600,
    max: 1.85,
  });
  const owner = view?.seats.find((seat) => seat.id === view.ownerSeatId);
  const position = self
    ? view?.seats.findIndex((seat) => seat.id === self.id)
    : undefined;
  const lobby = view?.status === 'lobby';
  const chosenAvatar =
    self?.avatarId ??
    session.admissionAvatarId ??
    draftAvatar ??
    AVATAR_PRESETS.find(
      (avatar) => !view?.seats.some((seat) => seat.avatarId === avatar.id),
    )?.id ??
    null;
  const avatarAvailable = Boolean(
    draftImage ||
    session.admissionAvatarImage ||
    (chosenAvatar &&
      (chosenAvatar.startsWith('custom-') ||
        !view?.seats.some(
          (seat) => seat.avatarId === chosenAvatar && seat.id !== self?.id,
        ))),
  );
  const avatarLocked =
    locked || session.admissionPending || view?.status === 'playing';
  const everyoneReady = Boolean(
    view?.seats.length && view.seats.every((seat) => seat.ready),
  );
  const roomStatus = !view
    ? '正在同步牌桌'
    : lobby
      ? view.joinOpen
        ? '开放入座'
        : '已关闭入座'
      : view.status === 'ended'
        ? '对局已结束'
        : view.paused || view.botError
          ? '对局已暂停'
          : '对局进行中';
  const compactProgress =
    session.messageKind === 'progress' &&
    session.message === feedbackText('session.submitting') &&
    connected &&
    !session.admissionPending &&
    !session.awaitingConfirmation;
  return (
    <main
      data-box-world
      data-box-viewport={boxId}
      style={
        {
          '--box-width': frame.width + 'px',
          '--box-height': frame.height + 'px',
          '--box-unit': frame.scale + 'px',
        } as CSSProperties
      }
      className={`shell box-screen ${role}`}
      data-play-mode={view?.playMode ?? 'play'}
    >
      <header data-interaction-dock={!isHost ? '' : undefined}>
        <RepositoryLink>
          <img className="brand-mark" src={appIcon} alt="" />
          TableMax
        </RepositoryLink>
        <span
          className={`connection ${connected ? 'online' : ''}`}
          role="status"
          title={connected ? '已连接' : '正在连接'}
        >
          <span className="box-connection-copy">
            {connected ? '已连接' : '正在连接'}
          </span>
        </span>
        <SaveStatus
          messageKind={session.messageKind}
          saveConfirmation={session.saveConfirmation}
          compactProgress={compactProgress}
          connected={connected}
          busy={busy}
          admissionPending={session.admissionPending}
          awaitingConfirmation={session.awaitingConfirmation}
        />
        <div className="header-status" role="group" aria-label="牌桌设置">
          <PlayModeBadge mode={view?.playMode} />
          {isHost && <ApplicationUpdate playing={view?.status === 'playing'} />}
          <Settings session={session}>
            {details?.guidance && <BeginnerGuidanceSetting gameId={game!.id} />}
          </Settings>
          <RoomManagementControl session={session} returnToLobby />
        </div>
      </header>
      <section className="hero" style={light.style}>
        {cover && game && !light.failed && (
          <img
            key={cover}
            src={cover}
            alt={`${game.name}游戏封面`}
            onLoad={light.onLoad}
            onError={light.onError}
          />
        )}
        <div className="box-game-title">
          {game?.restoreOnly && <p role="status">正在继续旧版本对局</p>}
          <h1>{game?.name ?? '请在游戏库选择游戏'}</h1>
          <TabletopMark />
        </div>
        <GameplaySelector session={session} />
        {(isHost || !game) && (
          <button
            type="button"
            className={game ? 'secondary box-game-switch' : 'box-library-entry'}
            aria-label={game ? '切换游戏' : '游戏库'}
            title={game ? '切换游戏' : '游戏库'}
            disabled={locked}
            onClick={() => setPanel('library')}
          >
            {game ? (
              <>
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4" />
                </svg>
                <span>切换游戏</span>
              </>
            ) : (
              '游戏库'
            )}
          </button>
        )}
        {game && (
          <button
            type="button"
            className="secondary box-info-control"
            aria-label="玩法说明"
            title="玩法说明"
            onClick={() => setPanel('intro')}
          >
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              <path
                d="M12 5.5C9.2 3.7 6 3.4 3 4.4v14.2c3-1 6.2-.7 9 1.1 2.8-1.8 6-2.1 9-1.1V4.4c-3-1-6.2-.7-9 1.1Zm0 0v14.2M6 8h3m-3 3.5h3M15 8h3m-3 3.5h3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
        {Boolean(view?.gameView) && view && view.self.role === role && (
          <ScreenLink
            className="button box-enter-game"
            href={`/${role}/game`}
            data-enter-table={role === 'player' ? '' : undefined}
          >
            进入牌桌
          </ScreenLink>
        )}
      </section>
      <div className="box-feedback" data-submitting={compactProgress}>
        <BoxFeedback session={session} />
      </div>
      <div className="grid">
        <section className="card stage">
          <div className="room-heading">
            <div className="room-heading__identity">
              <div className="room-heading__title">
                <span
                  className="room-capacity"
                  aria-label={`已入座 ${view?.seats.length ?? 0} 人，最多 ${view?.game?.max ?? 6} 人，${roomStatus}`}
                >
                  <span>
                    {view?.seats.length ?? 0} / {view?.game?.max ?? 6}
                  </span>
                  <span className="room-status">{roomStatus}</span>
                </span>
              </div>
              {owner && (
                <div className="room-heading__meta">
                  <p className="owner-badge">
                    <span>房主</span>
                    <strong>{owner.name}</strong>
                  </p>
                </div>
              )}
            </div>
            <div className="room-heading__actions">
              {canControl && (isHost || view?.status !== 'lobby') && (
                <div className="box-table-actions">
                  <RoomManagement
                    session={session}
                    display="actions"
                    returnToLobby
                  />
                </div>
              )}
              {canManageSeats && (
                <button
                  type="button"
                  className="secondary box-seat-control"
                  aria-label="座位设置"
                  title="座位设置"
                  disabled={locked || !view?.seats.length}
                  onClick={() => setPanel('seats')}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="22"
                    height="22"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M7 10V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v5M5 10h14v6H5zM7 16v5m10-5v5" />
                  </svg>
                  <span>座位</span>
                </button>
              )}
            </div>
          </div>
          <div className="box-player-dock">
            {self && game && (
              <div
                className={`player-actions${lobby ? '' : ' player-actions--identity-only'}`}
              >
                <button
                  type="button"
                  className="profile-avatar secondary"
                  aria-label="更换头像"
                  title="更换头像"
                  disabled={avatarLocked}
                  onClick={() => setPanel('avatars')}
                >
                  <img src={avatarFor(self.avatarId)} alt="" />
                  <span className="profile-avatar__edit" aria-hidden="true">
                    <svg viewBox="0 0 20 20" width="18" height="18">
                      <path
                        d="m12.5 3.5 4 4M4 12l9-9a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2l-9 9-5 1 1-5Z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </button>
                <div className="player-profile">
                  <strong title={self.name}>{self.name}</strong>
                  {position !== undefined && position >= 0 && (
                    <span>{position + 1} 号位</span>
                  )}
                </div>
                {lobby && (
                  <button
                    className={`player-ready${self.ready ? ' is-ready' : ''}`}
                    aria-pressed={self.ready}
                    disabled={locked}
                    onClick={() =>
                      command({ type: 'ready', ready: !self.ready })
                    }
                  >
                    {self.ready ? '取消准备' : '我准备好了'}
                  </button>
                )}
              </div>
            )}
            {role === 'player' && !credential && game && (
              <form
                className="join-table"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (nameError) {
                    setNameRejected(true);
                    notifications?.show(nameError, 'error');
                    return;
                  }
                  if (
                    !locked &&
                    !transfer.pending &&
                    name.trim() &&
                    avatarAvailable
                  )
                    void join(
                      draftImage ? undefined : (chosenAvatar ?? undefined),
                      draftImage ?? undefined,
                    );
                }}
              >
                <div className="join-table__heading">
                  <button
                    type="button"
                    className="profile-avatar secondary"
                    aria-label="选择头像"
                    title="选择头像"
                    disabled={avatarLocked}
                    onClick={() => setPanel('avatars')}
                  >
                    {draftImage || session.admissionAvatarImage ? (
                      <img
                        src={`data:image/png;base64,${session.admissionAvatarImage ?? draftImage}`}
                        alt=""
                      />
                    ) : (
                      chosenAvatar && (
                        <img src={avatarFor(chosenAvatar)} alt="" />
                      )
                    )}
                    <span className="profile-avatar__edit" aria-hidden="true">
                      <svg viewBox="0 0 20 20" width="18" height="18">
                        <path
                          d="m12.5 3.5 4 4M4 12l9-9a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2l-9 9-5 1 1-5Z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </button>
                  <h2>加入牌桌</h2>
                </div>
                <div className="join-table__profile">
                  <div className="join-table__fields">
                    <label htmlFor="nickname">你的昵称</label>
                    <div className="join-table__row">
                      <input
                        id="nickname"
                        name="nickname"
                        autoComplete="nickname"
                        spellCheck={false}
                        placeholder="朋友们怎么称呼你？"
                        title={feedbackText('seats.nameNormalization')}
                        aria-description={feedbackText(
                          'seats.nameNormalization',
                        )}
                        value={name}
                        maxLength={PLAYER_NAME_INPUT_LIMIT}
                        aria-invalid={nameRejected}
                        disabled={busy || session.admissionPending}
                        onChange={(event) => {
                          setNameRejected(false);
                          setName(event.target.value);
                        }}
                      />
                      <button
                        disabled={
                          locked ||
                          session.admissionPending ||
                          transfer.pending ||
                          !name.trim() ||
                          !avatarAvailable
                        }
                      >
                        加入牌桌
                      </button>
                    </div>
                  </div>
                </div>
                {!avatarAvailable && (
                  <p role="status" className="avatar-unavailable">
                    {feedbackText('avatar.unavailableDraft')}
                  </p>
                )}
              </form>
            )}
            {role === 'player' &&
              !credential &&
              view?.seats.some((seat) => seat.controller === 'human') && (
                <button
                  type="button"
                  className="secondary box-transfer-entry"
                  disabled={session.admissionPending || transfer.busy}
                  onClick={() => setPanel('transfer')}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="4"
                      y="2"
                      width="10"
                      height="20"
                      rx="2"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <path
                      d="M9 18h1m7-11 4 4-4 4m4-4h-9"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>
                    {transfer.pending ? '查看换机申请' : '换手机进入'}
                  </span>
                </button>
              )}
            {canControl && lobby && view && (
              <div className="host-lobby">
                <div className="lobby-toolbar">
                  {isHost && (
                    <div className="bot-invite">
                      <div>
                        <label htmlFor="bot-difficulty">人机等级</label>
                        <select
                          id="bot-difficulty"
                          value={selectedDifficulty}
                          disabled={locked || !game}
                          onChange={(event) =>
                            setDifficulty(event.target.value as BotDifficulty)
                          }
                        >
                          {levels.map((level) => (
                            <option key={level} value={level}>
                              {botDifficultyNames[level]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="secondary bot-info-control"
                          aria-label="人机等级说明"
                          title="人机等级说明"
                          onClick={() => setPanel('bot-info')}
                        >
                          <svg
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            aria-hidden="true"
                          >
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 11v6m0-10v.1" />
                          </svg>
                        </button>
                      </div>
                      <button
                        className="secondary"
                        disabled={
                          locked || !game || view.seats.length >= game.max
                        }
                        onClick={() => {
                          const prefix =
                            selectedDifficulty === 'default'
                              ? '人机'
                              : botDifficultyNames[selectedDifficulty];
                          let number = 1;
                          while (
                            view.seats.some(
                              (seat) => seat.name === `${prefix}${number}`,
                            )
                          )
                            number++;
                          command({
                            type: 'add-bot',
                            name: `${prefix}${number}`,
                            difficulty: selectedDifficulty,
                          });
                        }}
                      >
                        添加人机
                      </button>
                    </div>
                  )}
                  <div className="lobby-start">
                    {game && (
                      <LobbyReadiness seats={view.seats} minimum={game.min} />
                    )}
                    <button
                      disabled={
                        locked ||
                        !game ||
                        view.seats.length < game.min ||
                        !everyoneReady ||
                        hasUnsupportedLevel
                      }
                      title={
                        hasUnsupportedLevel
                          ? '请在座位设置调整人机等级'
                          : undefined
                      }
                      data-enter-table={role === 'player' ? '' : undefined}
                      onClick={() => command({ type: 'start' })}
                    >
                      {hasUnsupportedLevel ? '人机等级不适用' : '开始游戏'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
          <RoomTable
            seats={view?.seats ?? []}
            capacity={view?.game?.max ?? 6}
            selfId={self?.id ?? null}
            lobby={lobby}
            status={roomStatus}
            everyoneReady={everyoneReady}
            showReadySummary={!isHost}
            removableIds={
              canManageSeats
                ? (view?.seats ?? [])
                    .filter(
                      (seat) =>
                        (seat.controller === 'bot' || !seat.online) &&
                        (isHost || seat.id !== self?.id),
                    )
                    .map((seat) => seat.id)
                : []
            }
            removalLocked={
              locked || session.busy || session.awaitingConfirmation
            }
            removeSeat={(id) => removal.request(id, true)}
          />
        </section>
        {role !== 'player' && (
          <aside className="card controls">
            <InviteFriends session={session} />
            {role === 'host' && !isHost && (
              <p className="box-identity-notice" role="status">
                {feedbackText('common.hostIdentityMissing')}
              </p>
            )}
          </aside>
        )}
      </div>
      {panel === 'library' && (isHost || !game) && (
        <OverlayPanel
          title="游戏库"
          className="game-library-panel"
          close={() => setPanel(null)}
        >
          <GameLibrary
            session={session}
            close={() => setPanel(null)}
            {...(canManageSeats && { openSeats: () => setPanel('seats') })}
          />
        </OverlayPanel>
      )}
      <PlayModeControl session={session} />
      {panel === 'transfer' && role === 'player' && !credential && (
        <OverlayPanel title="换手机进入" close={() => setPanel(null)}>
          <DeviceTransfer session={session} transfer={transfer} />
        </OverlayPanel>
      )}
      {panel === 'intro' && game && (
        <OverlayPanel title="游戏介绍" close={() => setPanel(null)}>
          <GameIntroduction game={game} />
        </OverlayPanel>
      )}
      {panel === 'avatars' && role === 'player' && (
        <OverlayPanel title="选择头像" close={() => setPanel(null)}>
          {session.awaitingConfirmation && (
            <button
              className="secondary"
              disabled={!connected}
              onClick={session.retry}
            >
              重试确认
            </button>
          )}
          <AvatarUpload
            disabled={avatarLocked}
            onConfirm={(image) => {
              if (self) session.uploadAvatar(image);
              else {
                setDraftImage(image);
                setPanel(null);
              }
            }}
          />
          <AvatarPicker
            seats={view?.seats ?? []}
            selfId={self?.id ?? null}
            selectedId={!self && draftImage ? null : chosenAvatar}
            disabled={avatarLocked}
            message=""
            onSelect={(avatarId) => {
              if (self) {
                if (avatarId !== self.avatarId)
                  command({ type: 'set-avatar', avatarId });
              } else {
                setDraftImage(null);
                setDraftAvatar(avatarId);
                setPanel(null);
              }
            }}
          />
        </OverlayPanel>
      )}
      {panel === 'seats' && canManageSeats && (
        <OverlayPanel
          title="座位设置"
          className="settings-panel settings-panel--seats"
          close={() => setPanel(null)}
        >
          <SeatSettings
            session={session}
            removeSeat={(id) => removal.request(id)}
          />
        </OverlayPanel>
      )}
      {panel === 'bot-info' && isHost && game && (
        <OverlayPanel title="人机等级说明" close={() => setPanel(null)}>
          <BotInformation game={game} />
        </OverlayPanel>
      )}
      {removal.confirmation}
    </main>
  );
}
