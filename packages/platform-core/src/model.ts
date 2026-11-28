import type { JsonValue, BotDifficulty } from '@tablemax/game-sdk';
import type { AvatarId, CommandReply, PlayMode } from '@tablemax/protocol';

export interface Seat {
  id: string;
  name: string;
  // Legacy format-1 saves omit this; validation fills and persists it once.
  avatarId?: AvatarId;
  controller: 'human' | 'bot';
  ready: boolean;
  tokenHash: string | null;
  botDifficulty?: BotDifficulty;
}
export interface BotData {
  id: string;
  version: string;
  memory: JsonValue;
  random: number;
  difficulty?: BotDifficulty;
  /** Immutable local model content identity, private to the saved bot seat. */
  modelRef?: string;
}
export interface Snapshot {
  state: JsonValue;
  random: number;
  bots: Record<string, BotData>;
}
export interface Checkpoint {
  id: string;
  label: string;
  revealedInformation: boolean;
  before: Snapshot;
  seatId?: string | null;
  roundNumber?: number;
}
export interface SessionReceipt {
  fingerprint: string;
  seatId: string;
  sealedCredential: string;
  duplicateName: boolean;
  expires: number;
}
export interface DeviceTransfer {
  id: string;
  seatId: string;
  previousTokenHash: string;
  candidateTokenHash: string;
  sealedCredential: string;
  verificationCode: string;
  expires: number;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
}
export interface Save {
  formatVersion: 1;
  releaseRef?: string;
  variantId?: string;
  manifest: {
    id: string;
    gameVersion: string;
    rulesVersion: string;
    stateVersion: number;
  } | null;
  instanceId: string;
  revision: number;
  branch: number;
  status: 'lobby' | 'playing' | 'ended';
  paused: boolean;
  joinOpen: boolean;
  joinOpenBeforeStart?: boolean;
  playMode?: PlayMode;
  // Platform metadata, deliberately outside game checkpoints.
  countdownSeconds?: number;
  decisionClocks?: DecisionClockState[];
  gameSetup?: JsonValue;
  nextGameSetup?: JsonValue;
  nextCountdownSeconds?: number;
  actionClocks?: ActionClockState[];
  automaticClock?: ActionClockState | null;
  seats: Seat[];
  hostSeat?: string | null;
  ownerSeatId?: string | null;
  gameWindow?: { group: string; floor: number } | null;
  readyWindow?: { floor: number; seats: Record<string, number> };
  snapshot: Snapshot | null;
  history: Checkpoint[];
  receipts: Record<string, { fingerprint: string; reply: CommandReply }>;
  sessionReceipts?: Record<string, SessionReceipt>;
  transferRequests?: Record<string, DeviceTransfer>;
  bindings?: Record<string, { seatId: string; expires: number }>;
  botError: string | null;
  endReason: string | null;
}
export interface DecisionClockState {
  key: string;
  id: string;
  remainingMs: number;
  startedAt: number | null;
}
export interface ActionClockState {
  key: string;
  remainingMs: number;
  startedAt: number | null;
}
export interface SaveRepository {
  load(): unknown | null;
  save(value: Save, extras?: SaveExtras): void;
  getAvatar?(id: string): Uint8Array | null;
}
export interface SaveExtras {
  journal?: Save[];
  avatars?: { id: string; png: Uint8Array }[];
  // The coordinator's immutable history immediately before appending decisions.
  appendHistoryFrom?: readonly Checkpoint[];
}
