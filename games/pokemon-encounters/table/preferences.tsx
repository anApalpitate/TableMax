import { BeginnerGuidanceSetting, type GameHost } from '@tablemax/web-host';
import { useAutoViewPreference } from './view-preference';

export default function Preferences({ role }: { role: GameHost['role'] }) {
  const [auto, setAuto] = useAutoViewPreference();
  if (role !== 'player') return null;
  return (
    <>
      <BeginnerGuidanceSetting gameId="pokemon-encounters" />
      <div className="tm-control">
        <span>自动切换视角</span>
        <button
          type="button"
          role="switch"
          aria-label="自动切换视角"
          aria-checked={auto}
          title="保存行动后进入全桌，轮到你时返回。仅对本设备生效。"
          onClick={() => setAuto(!auto)}
        >
          <span className="settings-switch" aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
