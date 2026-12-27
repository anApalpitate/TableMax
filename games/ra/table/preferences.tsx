import { SettingHelp } from '@tablemax/web-host';
import { useId, useSyncExternalStore } from 'react';

const key = 'tablemax:ra:auction-push-boat';
const changed = key + ':changed';
let temporaryValue: boolean | undefined;

function read() {
  if (temporaryValue !== undefined) return temporaryValue;
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function subscribe(update: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === key) update();
  }
  window.addEventListener('storage', onStorage);
  window.addEventListener(changed, update);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(changed, update);
  };
}

function save(value: boolean) {
  try {
    localStorage.setItem(key, value ? '1' : '0');
    temporaryValue = undefined;
  } catch {
    temporaryValue = value;
    // Keep local preferences usable in storage-restricted views.
  }
  window.dispatchEvent(new Event(changed));
}

export function useBoatNudge() {
  return useSyncExternalStore(subscribe, read, () => false);
}

export default function RaPreferences({
  role,
}: {
  role: 'host' | 'public' | 'player';
}) {
  const enabled = useBoatNudge();
  const id = useId();
  if (role !== 'player') return null;
  return (
    <div className="display-settings-choice ra-push-setting">
      <SettingHelp
        id={id}
        label="玩家拍卖推船"
        hint="主动喊拉后，让太阳船短暂前探。只影响本机动画，不改变拍卖结果。"
      />
      <button
        type="button"
        className="secondary"
        role="switch"
        aria-labelledby={id}
        aria-checked={enabled}
        onClick={() => save(!enabled)}
      >
        <span
          className={
            'settings-switch' + (enabled ? ' settings-switch--on' : '')
          }
          aria-hidden="true"
        />
      </button>
      <p className="tm-explanation">
        主动喊拉时，太阳船会向前轻推一下。仅影响本机动画。
      </p>
    </div>
  );
}
