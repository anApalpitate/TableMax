import { desktop } from '../../../desktop/adapters/client';
import { BoxSymbol } from './BoxSymbol';
import { useEffect, useId, useState } from 'react';
import type {
  DisplayPreferences,
  DisplaySnapshot,
} from '../../../desktop/adapters/client';
import { BoxOverlayPanel } from './BoxOverlayPanel';
import type { ScreenRole } from '../navigation';
import {
  useInteractionPreference,
  useInteractionButtonPreference,
} from '../interactions/useInteractionPreference';
import { WindowModeSettings } from './WindowModeSettings';
import { feedbackText } from '../content/feedback';
import { SettingHelp, useScenePreference } from '@tablemax/web-host';
import './display-settings.css';
import './settings-panel.css';

const resolutions = [
  ['auto', '自动适配（推荐）'],
  ['1280x720', '1280 × 720 · 720p'],
  ['1920x1080', '1920 × 1080 · 1080p'],
  ['2560x1440', '2560 × 1440 · 1440p'],
  ['3840x2160', '3840 × 2160 · 4K'],
] as const;

export function ShootingFloatingWindowSetting({ role }: { role: ScreenRole }) {
  const [buttonHidden, setButtonHidden] = useInteractionButtonPreference(role);
  const labelId = useId();
  const available = role === 'player';
  const visible = available && !buttonHidden;
  return (
    <div className="display-settings-choice interaction-button-setting">
      <SettingHelp
        id={labelId}
        label="射击悬浮窗"
        hint={
          available
            ? '显示或隐藏本设备的互动射击入口。'
            : '仅玩家端可发起互动射击。'
        }
      />
      <button
        type="button"
        className="secondary"
        role="switch"
        aria-checked={visible}
        aria-labelledby={labelId}
        disabled={!available}
        onClick={() => setButtonHidden(!buttonHidden)}
      >
        <span
          className={`settings-switch${visible ? ' settings-switch--on' : ''}`}
          aria-hidden="true"
        />
        {!available ? '仅玩家端' : <BoxSymbol name="aim" />}
      </button>
    </div>
  );
}

export function InteractionEffectsSetting({ role }: { role: ScreenRole }) {
  const [blocked, setBlocked] = useInteractionPreference(role);
  const labelId = useId();
  return (
    <div className="display-settings-choice interaction-effects-setting">
      <SettingHelp
        id={labelId}
        label="互动特效"
        hint={
          blocked
            ? feedbackText('display.interactionDisabled')
            : feedbackText('display.interactionEnabled')
        }
      />
      <button
        type="button"
        className="secondary"
        role="switch"
        aria-checked={!blocked}
        aria-labelledby={labelId}
        onClick={() => setBlocked(!blocked)}
      >
        <span
          className={`settings-switch${!blocked ? ' settings-switch--on' : ''}`}
          aria-hidden="true"
        />
        <BoxSymbol name="spark" />
      </button>
    </div>
  );
}

export function VideoSettingsFields() {
  const [spatial, setSpatial] = useScenePreference();
  const sceneLabel = useId();
  const bridge = desktop().display;
  const [snapshot, setSnapshot] = useState<DisplaySnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!bridge) return;
    let active = true;
    const unsubscribe = bridge.subscribe((value) => {
      if (active) setSnapshot(value);
    });
    void bridge.read().then(
      (value) => {
        if (active) setSnapshot(value);
      },
      () => {
        if (active) setError(feedbackText('display.initialReadFailed'));
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [bridge]);
  const update = async (preferences: DisplayPreferences) => {
    setBusy(true);
    setError('');
    try {
      setSnapshot(await bridge!.update(preferences));
    } catch {
      setError(feedbackText('display.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <WindowModeSettings />
      <div className="display-settings-choice scene-preference">
        <SettingHelp
          id={sceneLabel}
          label="立体桌面"
          hint="关闭后简化光影与动画，保留当前布局、预选和操作。仅影响本设备。"
        />
        <button
          type="button"
          className="secondary"
          role="switch"
          aria-checked={spatial}
          aria-labelledby={sceneLabel}
          onClick={() => setSpatial(!spatial)}
        >
          <span
            aria-hidden="true"
            className={`settings-switch${spatial ? ' settings-switch--on' : ''}`}
          />
          {spatial ? '标准' : '轻量'}
        </button>
      </div>

      {error && (
        <p className="display-settings-error" role="alert">
          {error}
        </p>
      )}
      {snapshot ? (
        <div className="display-settings-fields">
          <div className="display-settings-current">
            <SettingHelp
              label="当前显示器"
              hint={`Windows 缩放 ${Math.round(snapshot.screen.scaleFactor * 100)}%，界面缩放 ${Math.round(snapshot.zoomFactor * 100)}%。当前窗口独立保存显示设置，即时生效。`}
            />
            <strong>
              {Math.round(snapshot.screen.width * snapshot.screen.scaleFactor)}
              {' × '}
              {Math.round(snapshot.screen.height * snapshot.screen.scaleFactor)}
            </strong>
          </div>
          <div className="display-settings-choice">
            <SettingHelp
              id="display-resolution-label"
              label="适配方式"
              hint={feedbackText('display.autoHint')}
            />
            <select
              id="display-resolution"
              aria-labelledby="display-resolution-label"
              value={snapshot.preferences.resolution}
              disabled={busy}
              onChange={(event) =>
                void update({
                  ...snapshot.preferences,
                  resolution: event.target
                    .value as DisplayPreferences['resolution'],
                })
              }
            >
              {resolutions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="display-settings-choice">
            <SettingHelp
              id="display-interface-scale-label"
              label="界面大小"
              hint="调整管理兼展示窗口的界面大小，保存后在本机沿用。"
            />
            <select
              id="display-interface-scale"
              aria-labelledby="display-interface-scale-label"
              value={snapshot.preferences.interfaceScale}
              disabled={busy}
              onChange={(event) =>
                void update({
                  ...snapshot.preferences,
                  interfaceScale: Number(
                    event.target.value,
                  ) as DisplayPreferences['interfaceScale'],
                })
              }
            >
              <option value="100">标准（100%）</option>
              <option value="125">放大（125%）</option>
              <option value="150">更大（150%）</option>
            </select>
          </div>
          {snapshot.limited && (
            <p className="display-settings-hint" role="status">
              {feedbackText('display.limited')}
            </p>
          )}
          <div className="dialog-actions">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() =>
                void update({ resolution: 'auto', interfaceScale: 100 })
              }
            >
              恢复自动适配
            </button>
          </div>
          {busy && (
            <p className="display-settings-hint" role="status">
              {feedbackText('common.saving')}
            </p>
          )}
        </div>
      ) : (
        bridge &&
        !error && <p role="status">{feedbackText('display.reading')}</p>
      )}
    </>
  );
}

export function DisplaySettings() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="secondary icon-label-control display-settings-control"
        aria-label="视频设置"
        title="视频设置"
        onClick={() => setOpen(true)}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <rect
            x="3"
            y="4"
            width="18"
            height="13"
            rx="2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M12 17v4M8 21h8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        <span>视频设置</span>
      </button>

      {open && (
        <BoxOverlayPanel
          title="视频设置"
          className="settings-panel settings-panel--preferences"
          close={() => setOpen(false)}
        >
          <VideoSettingsFields />
        </BoxOverlayPanel>
      )}
    </>
  );
}
