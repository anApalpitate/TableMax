import type { TablemaxAudio } from '../../src/audio-types';
import type { TablemaxDisplay, TablemaxWindow } from '../../src/display-types';
import type { TablemaxUpdate } from '../../src/update-types';

export type {
  DisplayPreferences,
  DisplaySnapshot,
  WindowMode,
  WindowSnapshot,
} from '../../src/display-types';
export type {
  ApplicationUpdateSnapshot,
  TablemaxUpdate,
} from '../../src/update-types';

export const desktopVersion = 1 as const;

/** Availability is a UI hint. Only the host can authorize a request. */
export interface DesktopCapabilities {
  readonly display?: TablemaxDisplay | undefined;
  readonly windowMode?: TablemaxWindow | undefined;
  readonly audio?: TablemaxAudio | undefined;
  readonly interactionAudio?: TablemaxAudio | undefined;
  readonly update?: TablemaxUpdate | undefined;
}

declare global {
  interface Window {
    /** WinForms predates negotiation and exposes only explicitly enabled objects. */
    readonly tablemaxDesktopVersion?: number;
  }
}
