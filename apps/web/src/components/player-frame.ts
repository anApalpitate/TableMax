/** Only same-origin player navigation may update the outer browser address. */
export function playerFramePath(url: URL, origin: string): string | null {
  if (url.origin !== origin || !/^\/(?:player(?:\/game)?)?$/.test(url.pathname))
    return null;
  return url.pathname + url.search + url.hash;
}

export type PlayerDisplay = 'portrait' | 'wide';

/** A narrow window or a touch screen alone does not identify a phone. */
export function isPhonePlayer(device: {
  userAgent: string;
  userAgentData?: { mobile: boolean };
}): boolean {
  if (/iPad|Tablet/i.test(device.userAgent)) return false;
  return (
    /iPhone|iPod|Android.*Mobile/i.test(device.userAgent) ||
    device.userAgentData?.mobile === true
  );
}

/** Screen orientation is independent of the visual viewport reduced by a keyboard. */
export function phoneIsLandscape(
  type: string | undefined,
  width: number,
  height: number,
): boolean {
  if (type?.startsWith('portrait')) return false;
  if (type?.startsWith('landscape')) return true;
  return width > height;
}
export const playerDisplayKey = 'tablemax-player-display-mode';

export type WorkspacePreference = PlayerDisplay;
// Write a single explicit choice. Older records remain a read-only fallback.
export const workspaceDisplayKey = 'tablemax-workspace-display-mode-v2';
export type WorkspaceMinimum = Readonly<{ width: number; height: number }>;
export const defaultMinimum: WorkspaceMinimum = { width: 728, height: 320 };
export function workspaceMinimum(value: string | undefined): WorkspaceMinimum {
  const match = /^([1-9]\d{2,3})x([1-9]\d{2,3})$/.exec(value ?? '');
  if (!match) return defaultMinimum;
  const width = Number(match[1]),
    height = Number(match[2]);
  return width >= 320 && width <= 2880 && height >= 320 && height <= 1800
    ? { width, height }
    : defaultMinimum;
}

export function workspaceSpace(width: number, height: number) {
  // Match the CSS caps even if the current iframe is in portrait.
  const available = Math.max(0, width - 72);
  return {
    width: Math.min(available, Math.max(1600, Math.min(2880, height * 1.6))),
    height: Math.min(
      Math.max(0, height - 16),
      Math.max(1066.667, Math.min(1800, available * 0.68)),
    ),
  };
}
export function workspaceLayout(
  width: number,
  height: number,
  preference: WorkspacePreference,
  minimum: WorkspaceMinimum = defaultMinimum,
): PlayerDisplay {
  const fits = width >= minimum.width && height >= minimum.height;
  return preference === 'wide' && fits ? 'wide' : 'portrait';
}

export function readWorkspaceDisplay(
  storage: Pick<Storage, 'getItem'> | null,
): PlayerDisplay {
  try {
    for (const key of [workspaceDisplayKey, playerDisplayKey]) {
      const value = storage?.getItem(key);
      if (value === 'portrait' || value === 'wide') return value;
    }
    return 'portrait';
  } catch {
    return 'portrait';
  }
}

export function saveWorkspaceDisplay(
  storage: Pick<Storage, 'setItem'> | null,
  mode: PlayerDisplay,
) {
  try {
    storage?.setItem(workspaceDisplayKey, mode);
  } catch {
    // The current button choice still works when storage is unavailable.
  }
}

/** Presentation only; never infer a room role from hardware or viewport size. */
export function isDesktopPlayer(device: {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
  userAgentData?: { mobile: boolean; platform: string };
}): boolean {
  if (
    device.userAgentData?.mobile ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(device.userAgent)
  )
    return false;
  const platform = device.userAgentData?.platform || device.platform;
  // iPad Safari can advertise MacIntel and a desktop user agent.
  if (/Mac/i.test(platform + device.userAgent) && device.maxTouchPoints > 1)
    return false;
  return /Windows|Win32|Win64|Mac|Linux|CrOS|Chrome OS/i.test(
    platform + device.userAgent,
  );
}
