import type { ComponentType, AnchorHTMLAttributes, ReactNode } from 'react';
import type { RoomView, RoomFeedback, Command } from '@tablemax/protocol';
import type { JsonValue } from '@tablemax/game-sdk';

export const WEB_HOST_VERSION = 1;
/** Transport-independent surface shared by the trial room and game-owned tables.
 * The host passes exactly one identity's projection. Local drafts stay in the table. */
export type Ambience =
  | 'grove'
  | 'felt'
  | 'grid'
  | 'gallery'
  | 'hearth'
  | 'circuit'
  | 'harbor'
  | 'desert';
export interface TableProps {
  light?: boolean;
  resourceUrl?: ((id: string) => string) | undefined;
  view: RoomView;
  act(action: unknown): Promise<boolean>;
  locked: boolean;
  muted: boolean;
  reducedMotion: boolean;
  finished: boolean;
  menu(): void;
  replay?: () => void;
  avatarFor?: (id: string) => string;
  /** Unmounted miniature in portrait coordinates (+Y down, +Z toward viewer). */
  avatarParts?: (
    id: string,
  ) => readonly [
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    rgb: number,
    roll: number,
  ][];
  /** Changes when a fresh snapshot replaces a disconnected or hidden view. */
  resync?: number;
}

export type GameCommand = Extract<
  Command['command'],
  { type: 'game' | 'lifecycle' | 'resume' | 'replay' }
>;
/** Only authorized presentation data; transport and credentials stay in the host. */
export interface GameHost {
  role: 'host' | 'public' | 'player';
  view: RoomView | null;
  self: RoomView['seats'][number] | undefined;
  connected: boolean;
  locked: boolean;
  canControl: boolean;
  message: string;
  messageKind?:
    'none' | 'saved' | 'progress' | 'connection' | 'success' | 'error';
  admissionPending: boolean;
  awaitingConfirmation: boolean;
  feedback: RoomFeedback | null;
  errorId: string;
  motion: string[];
  resourceUrl?(id: string): string;
  command(value: GameCommand): void;
}
export interface GameHostSlots {
  management(props: { lifecycleLabel?: string }): ReactNode;
  feedback(props?: {
    mode?: 'all' | 'saved' | 'messages' | 'toolbar-save';
  }): ReactNode;
  playMode(): ReactNode;
  settings(props: {
    children?: ReactNode;
    localGamePreferences?: ReactNode;
    iconOnly?: boolean;
  }): ReactNode;
}
/** Presentation capabilities only; installed by the private platform adapter. */
export interface HostPresentationServices {
  ScreenLink: ComponentType<
    AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
  >;
  FullscreenControl: ComponentType;
  DisplaySettings: ComponentType<{ role?: GameHost['role'] }>;
  useAudioOutput(): boolean;
  claimAudioEvent(key: string): boolean | Promise<boolean>;
  avatarFor(id: string): string;
  avatarChoices: readonly { id: string; name: string; src: string }[];
}
export interface GameSetupSettingsProps {
  value: JsonValue;
  disabled: boolean;
  onChange(value: JsonValue): void;
}
export type GuideChapter =
  | readonly [string, string, string]
  | {
      label: string;
      title: string;
      lead: ReactNode;
      body: ReactNode;
      pictures?: Readonly<
        Record<string, { title: string; content: ReactNode }>
      >;
      figure?: { src: string; alt: string; caption: string; wide?: boolean };
    };

export interface GameClient {
  /** Loaded on entry to a running table, never for lobby settings or bot help. */
  table?: {
    scene(): Promise<{ default: ComponentType<TableProps> }>;
    guide(): Promise<{
      default: readonly GuideChapter[];
    }>;
    Preferences?: ComponentType<{ role: GameHost['role'] }>;
    theme?: string;
    ambience?: Ambience;
    hideSaveReceipt?: boolean;
    lifecycleLabel?: string;
  };
  /** Optional, game-owned check for a public, ordinary player turn. */
  turnPrompt?(view: unknown, seat: string): boolean;
  BotDifficultyHelp?: ComponentType;
  SetupSettings?: ComponentType<GameSetupSettingsProps>;
  Screen: ComponentType<{ session: GameHost }>;
  savedChanges(before: unknown, after: unknown): string[];
  motionDuration: number | ((view: unknown) => number);
}
