import { BoxSymbol } from './BoxSymbol';
import { useId } from 'react';
import { useEnvironment } from '../session/roomTone';
import './table-kit.css';
export function EnvironmentSetting({ host }: { host: boolean }) {
  const sound = useEnvironment(host),
    id = useId();
  return (
    <>
      <div className="tm-control">
        <strong id={id}>背景音乐</strong>
        <button
          type="button"
          role="switch"
          aria-checked={sound.enabled}
          aria-labelledby={id}
          onClick={sound.toggle}
        >
          <BoxSymbol name="music" />
          <span aria-hidden="true" className="settings-switch" />
        </button>
      </div>
      <div className="tm-volume">
        <label htmlFor={id + '-level'}>音乐音量</label>
        <input
          id={id + '-level'}
          type="range"
          min={0}
          max={100}
          disabled={!sound.enabled}
          value={sound.level}
          aria-valuetext={sound.level + '%'}
          onChange={(e) => sound.change(e.currentTarget.valueAsNumber)}
        />
        <output htmlFor={id + '-level'}>{sound.level}%</output>
      </div>
    </>
  );
}
