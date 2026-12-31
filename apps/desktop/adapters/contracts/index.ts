import type { TablemaxAudio } from './audio';
import type { TablemaxDisplay, TablemaxWindow } from './display';
import type { TablemaxUpdate } from './update';

export type {
  DisplayPreferences,
  DisplaySnapshot,
  WindowMode,
  WindowSnapshot,
} from './display';
export type { ApplicationUpdateSnapshot, TablemaxUpdate } from './update';

export const desktopVersion = 1 as const;
export type JoinAction = 'open-current' | 'copy-current';

/** Availability is a UI hint. Only the host can authorize a request. */
export interface DesktopCapabilities {
  /** Rendering hint only. The OS launch remains a native gesture check. */
  readonly joinAction?: JoinAction | undefined;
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
    readonly tablemaxJoinAction?: JoinAction;
  }
}
