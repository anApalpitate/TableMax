import { useSyncExternalStore } from 'react';

const key = 'tablemax-pokemon-auto-view-v1';
const event = key + '-change';
let local: boolean | undefined;

function read() {
  if (local !== undefined) return local;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function subscribe(update: () => void) {
  const storage = (change: StorageEvent) => {
    if (change.key === key || change.key === null) update();
  };
  window.addEventListener(event, update);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener(event, update);
    window.removeEventListener('storage', storage);
  };
}

function change(enabled: boolean) {
  try {
    window.localStorage.setItem(key, enabled ? '1' : '0');
    local = undefined;
  } catch {
    local = enabled;
    // Keep the preference available for this document when storage is blocked.
  }
  window.dispatchEvent(new Event(event));
}

export function useAutoViewPreference() {
  return [useSyncExternalStore(subscribe, read, () => false), change] as const;
}
