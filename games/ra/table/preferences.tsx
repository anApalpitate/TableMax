import { useId, useSyncExternalStore } from 'react';

const key = 'tablemax:ra:auction-push-boat';
const changed = key + ':changed';
let temporaryValue = false;

function read() {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return temporaryValue;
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
  temporaryValue = value;
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch {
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
      <span id={id} title="主动喊拉后，太阳船短暂前探。仅适用于当前设备。">
        玩家拍卖推船
      </span>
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
    </div>
  );
}
