import { useId } from 'react';
import { SettingHelp, type GameSetupSettingsProps } from '@tablemax/web-host';
import { unoSetupDefaults } from '../config';

export function UnoSetupSettings({
  value,
  disabled,
  onChange,
}: GameSetupSettingsProps) {
  const id = useId();
  const settings: Record<string, unknown> =
    value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const drawPenaltyStacking =
    typeof settings.drawPenaltyStacking === 'boolean'
      ? settings.drawPenaltyStacking
      : unoSetupDefaults.drawPenaltyStacking;
  const catchUnoDelayMs =
    typeof settings.catchUnoDelayMs === 'number' &&
    Number.isFinite(settings.catchUnoDelayMs)
      ? Math.max(
          0,
          Math.min(5000, Math.round(settings.catchUnoDelayMs / 100) * 100),
        )
      : 500;
  const changeDelay = (delay: number) =>
    onChange({ drawPenaltyStacking, catchUnoDelayMs: delay });
  return (
    <div className="uno-setup-settings">
      <div className="uno-setup-choice">
        <SettingHelp
          id={`${id}-stacking`}
          label="补牌传递"
          hint="开启后，遇到 +2 可以接 +2 或 +4，遇到 +4 只能接 +4。接牌后，下一位承担累加的罚牌。开局后不能改。"
        />
        <button
          type="button"
          className="secondary"
          role="switch"
          aria-checked={drawPenaltyStacking}
          aria-labelledby={`${id}-stacking`}
          disabled={disabled}
          onClick={() =>
            onChange({
              drawPenaltyStacking: !drawPenaltyStacking,
              catchUnoDelayMs,
            })
          }
        >
          <span className="settings-switch" aria-hidden="true" />
        </button>
      </div>
      <div className="uno-setup-delay">
        <SettingHelp
          id={`${id}-delay-label`}
          label="抓漏延迟"
          hint="有人只剩一张牌却没喊 UNO，其他人要等多久才能抓漏？可设 0–5 秒，每次调 0.1 秒。本人仍能喊 UNO，下一位也能照常出牌。"
        />
        <input
          id={`${id}-delay`}
          type="range"
          min="0"
          max="5000"
          step="100"
          list={`${id}-delay-values`}
          value={catchUnoDelayMs}
          aria-labelledby={`${id}-delay-label`}
          aria-valuetext={`${catchUnoDelayMs / 1000} 秒`}
          disabled={disabled}
          onChange={(event) => changeDelay(Number(event.target.value))}
        />
        <output htmlFor={`${id}-delay`}>{catchUnoDelayMs / 1000} 秒</output>
        <datalist id={`${id}-delay-values`}>
          {[0, 500, 1000, 2000, 5000].map((delay) => (
            <option key={delay} value={delay} label={`${delay / 1000} 秒`} />
          ))}
        </datalist>
      </div>
    </div>
  );
}
