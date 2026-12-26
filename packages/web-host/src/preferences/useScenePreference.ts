import { useSyncExternalStore } from 'react';

const key = 'tablemax-spatial-tables-v1';
const change = 'tablemax:spatial-tables';
let memory: boolean | undefined;
function get() {
  if (memory !== undefined) return memory;
  try {
    return localStorage.getItem(key) !== 'flat';
  } catch {
    return true;
  }
}
function subscribe(listener: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      memory = undefined;
      listener();
    }
  };
  const local = (event: Event) => {
    memory = (event as CustomEvent<boolean | null>).detail ?? undefined;
    listener();
  };
  window.addEventListener('storage', storage);
  window.addEventListener(change, local);
  return () => {
    window.removeEventListener('storage', storage);
    window.removeEventListener(change, local);
  };
}
function set(enabled: boolean) {
  try {
    localStorage.setItem(key, enabled ? '3d' : 'flat');
    memory = undefined;
  } catch {
    // If the store is blocked, retain a document-only override.
    memory = enabled;
  }
  window.dispatchEvent(new CustomEvent(change, { detail: memory ?? null }));
}
export function useScenePreference() {
  return [useSyncExternalStore(subscribe, get, () => true), set] as const;
}
