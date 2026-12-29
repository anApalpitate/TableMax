import { useState, type ReactNode } from 'react';
import type { RoomSession } from '../session/useRoomSession';
import { BoxOverlayPanel } from './BoxOverlayPanel';
import { SoundSetting } from './SoundSetting';
import {
  InteractionEffectsSetting,
  ShootingFloatingWindowSetting,
  VideoSettingsFields,
} from './DisplaySettings';
import { useGameClient } from '../game-clients/registry';
import { GameSetupSettings } from './GameSetupSettings';
import { BotLearningSettings } from './BotLearningSettings';
import {
  MenuIcon,
  PreferencesIcon,
  SettingLockHelp,
  type GameClient,
} from '@tablemax/web-host';
import './settings-panel.css';

const tabs = [
  ['basic', '基本'],
  ['game', '游戏'],
  ['video', '视频'],
] as const;
const inGameSettingsHint = '对局进行中游戏设置暂时无法调整';

export function Settings({
  session,
  children,
  localGamePreferences,
  iconOnly = false,
  gameClient,
  table,
}: {
  session: RoomSession;
  children?: ReactNode;
  localGamePreferences?: ReactNode;
  iconOnly?: boolean;
  gameClient?: GameClient;
  table?: { close(): void; tools: ReactNode; actions: ReactNode };
}) {
  const [tab, setTab] = useState<(typeof tabs)[number][0] | null>(
    table ? 'basic' : null,
  );
  const { view, role } = session;
  const playing = view?.status === 'playing';
  // A box can switch titles without leaving this screen. Resolve only the
  // selected module, on demand, and retain its draft while visiting other tabs.
  const [visited, setVisited] = useState(false);
  const game = view?.game;
  const requested = !!tab && visited && !gameClient;
  const {
    client: selected,
    error,
    retry,
  } = useGameClient(
    requested ? game?.id : undefined,
    game?.variantId,
    game?.releaseRef,
  );
  const client = gameClient ?? selected;
  const Local = role === 'player' ? client?.table?.Preferences : undefined;
  const local =
    localGamePreferences ?? (Local ? <Local role={role} /> : children);
  const learning =
    session.isHost &&
    role === 'host' &&
    game?.id === 'uno' &&
    !!view?.botLearning;
  const loading = requested && !!game && !selected;
  const hasGameSetup = view?.game?.setup !== undefined;
  return (
    <>
      {!table && (
        <button
          type="button"
          className="secondary icon-label-control settings-control"
          aria-label="设置"
          aria-haspopup="dialog"
          title="设置"
          onClick={() => setTab('basic')}
        >
          <MenuIcon />
          {!iconOnly && <span>设置</span>}
        </button>
      )}
      {tab && (
        <BoxOverlayPanel
          title="设置"
          navigation={!!table}
          subpageClassName="table-menu"
          className={
            (table ? 'table-menu ' : '') +
            'settings-panel settings-panel--preferences unified-settings-panel'
          }
          iconBack
          close={() => {
            table?.close();
            setTab(null);
            setVisited(false);
          }}
        >
          <nav className="settings-tabs" aria-label="设置分类">
            {tabs.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === tab}
                onClick={(event) => {
                  if (value === 'game') setVisited(true);
                  setTab(value);
                  const content = event.currentTarget.closest(
                    '.box-overlay-panel__content',
                  );
                  if (content) content.scrollTop = 0;
                }}
              >
                <PreferencesIcon kind={value} />
                <span>{label}</span>
              </button>
            ))}
            {table?.tools}
          </nav>
          <section
            className="settings-section settings-basic"
            aria-label="基本设置"
            hidden={tab !== 'basic'}
            inert={tab !== 'basic'}
          >
            <SoundSetting showSpeaker host={session.isHost} />
            <InteractionEffectsSetting role={role} />
            <ShootingFloatingWindowSetting role={role} />
            {table?.actions}
          </section>
          <section
            className="settings-section settings-game"
            data-split={(!!local && hasGameSetup && !learning) || undefined}
            aria-label="游戏设置"
            data-locked={playing || undefined}
            hidden={tab !== 'game'}
            inert={tab !== 'game'}
          >
            <div className="settings-rules">
              {hasGameSetup && (
                <div className="tm-subhead">
                  <PreferencesIcon kind="game" />
                  本桌规则
                  {playing && <span className="tm-locked">对局中已锁定</span>}
                </div>
              )}
              <SettingLockHelp.Provider
                value={playing ? inGameSettingsHint : undefined}
              >
                {hasGameSetup && client?.SetupSettings && (
                  <GameSetupSettings
                    session={session}
                    settings={client.SetupSettings}
                  />
                )}
              </SettingLockHelp.Provider>
            </div>
            {loading &&
              (error ? (
                <p role="alert">
                  {error}{' '}
                  <button type="button" onClick={retry}>
                    重试
                  </button>
                </p>
              ) : (
                <p role="status">正在载入游戏设置…</p>
              ))}
            <div className="settings-personal">
              {local && (
                <div className="tm-subhead">
                  <PreferencesIcon kind="basic" />
                  仅本机
                </div>
              )}
              {local}
            </div>
            {learning && <BotLearningSettings session={session} />}
            {!loading && !hasGameSetup && !local && !learning && (
              <p>当前玩法没有可配置的游戏选项。</p>
            )}
          </section>
          <section
            className="settings-section"
            aria-label="视频设置"
            hidden={tab !== 'video'}
            inert={tab !== 'video'}
          >
            <VideoSettingsFields />
          </section>
        </BoxOverlayPanel>
      )}
    </>
  );
}
