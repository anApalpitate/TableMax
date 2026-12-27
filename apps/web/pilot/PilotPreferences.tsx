import { lazy, Suspense, useState, type ComponentType } from 'react';
import {
  PreferencesIcon,
  useScenePreference,
  useSoundVolume,
} from '@tablemax/web-host';
import { EnvironmentSetting } from '../src/components/EnvironmentSetting';
import { desktop } from './access';
import type { PilotGame } from './contract';
import type { RoomView } from '@tablemax/protocol';

const loaders = import.meta.glob<{
  default: ComponentType<{ role: RoomView['self']['role'] }>;
}>('../../../games/*/table/preferences.tsx');
const local = Object.fromEntries(
  Object.entries(loaders).map(([path, load]) => [
    path.split('/').at(-3),
    lazy(load),
  ]),
);
function Toggle({
  label,
  on,
  toggle,
}: {
  label: string;
  on: boolean;
  toggle: () => void;
}) {
  return (
    <div className="tm-control">
      <strong>{label}</strong>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={on}
        onClick={toggle}
      >
        <span aria-hidden="true" className="settings-switch" />
      </button>
    </div>
  );
}
const tabs = [
  ['basic', '基本'],
  ['game', '游戏'],
  ['video', '视频'],
] as const;
export function PilotPreferences({
  game,
  role,
  sound,
  audio,
  still,
  motion,
  full,
  fullscreen,
  scale,
  zoom,
}: {
  game: PilotGame;
  role: RoomView['self']['role'];
  sound: boolean;
  audio: () => void;
  still: boolean;
  motion: () => void;
  full: boolean;
  fullscreen: () => void;
  scale: number;
  zoom: (n: number) => void;
}) {
  const [tab, set] = useState<(typeof tabs)[number][0]>('basic');
  const [volume, change] = useSoundVolume();
  const [standard, quality] = useScenePreference();
  const Local = local[game];
  return (
    <section className="pilot-prefs" aria-label="设置">
      <div className="pilot-prefs-tabs">
        {tabs.map(([id, label]) => (
          <button
            type="button"
            key={id}
            aria-pressed={id === tab}
            onClick={() => set(id)}
          >
            <PreferencesIcon kind={id} />
            {label}
          </button>
        ))}
      </div>
      {tab === 'basic' ? (
        <>
          <Toggle label="音效" on={sound} toggle={audio} />
          <div className="tm-volume">
            <label htmlFor="pilot-volume">音量</label>
            <input
              type="range"
              id="pilot-volume"
              min="0"
              max="100"
              value={Math.round(volume * 100)}
              onChange={(e) => change(e.currentTarget.valueAsNumber / 100)}
            />
            <output htmlFor="pilot-volume">{Math.round(volume * 100)}%</output>
          </div>
          <EnvironmentSetting host={desktop} />
        </>
      ) : tab === 'video' ? (
        <>
          <Toggle
            label="立体桌面"
            on={standard}
            toggle={() => quality(!standard)}
          />
          <Toggle label="减少动态" on={still} toggle={motion} />
          <div className="tm-control">
            <strong>全屏</strong>
            <button type="button" onClick={fullscreen}>
              {full ? '退出全屏' : '全屏显示'}
            </button>
          </div>
          {desktop && (
            <label className="tm-control">
              显示比例
              <select
                value={scale}
                onChange={(e) => zoom(Number(e.target.value))}
              >
                {[1, 1.1, 1.25, 1.5].map((n) => (
                  <option key={n} value={n}>
                    {Math.round(n * 100)}%
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      ) : Local ? (
        <Suspense fallback={<p>加载本机选项…</p>}>
          <Local role={role} />
        </Suspense>
      ) : (
        <p>本桌没有可在局中调整的游戏选项。</p>
      )}
    </section>
  );
}
