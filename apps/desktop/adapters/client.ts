import { desktopVersion, type DesktopCapabilities } from './contracts';
export type * from './contracts';

const browser: DesktopCapabilities = Object.freeze({});

// Read at use time. React effects depend on stable, host-owned channel objects.
// Do not traverse window.top or copy a bridge from a parent into an iframe.
export function desktop(
  target: Window | undefined = globalThis.window,
): DesktopCapabilities {
  if (
    !target ||
    target !== target.top ||
    (target.tablemaxDesktopVersion !== undefined &&
      target.tablemaxDesktopVersion !== desktopVersion)
  )
    return browser;
  return {
    display: target.tablemaxDisplay,
    windowMode: target.tablemaxWindow,
    audio: target.tablemaxAudio,
    interactionAudio: target.tablemaxInteractionAudio,
    update: target.tablemaxUpdate,
  };
}
