import { useId } from 'react';
import {
  BeginnerGuidanceSetting,
  SettingHelp,
  type GameHost,
} from '@tablemax/web-host';
import { useAutoViewPreference } from './view-preference';

export default function Preferences({ role }: { role: GameHost['role'] }) {
  const id = useId();
  const [auto, setAuto] = useAutoViewPreference();
  if (role !== 'player') return null;
  return (
    <>
      <BeginnerGuidanceSetting gameId="pokemon-encounters" />
      <div className="tm-control">
        <SettingHelp
          id={id}
          label="自动切换视角"
          hint="行动保存后查看全桌，轮到你时自动返回个人场地。关闭后仍可手动切换。"
        />
        <button
          type="button"
          role="switch"
          aria-labelledby={id}
          aria-checked={auto}
          onClick={() => setAuto(!auto)}
        >
          <span className="settings-switch" aria-hidden="true" />
        </button>
        <p className="tm-explanation">
          开启后，行动结束看全桌，轮到你时自动回到自己的场地。
        </p>
      </div>
    </>
  );
}
