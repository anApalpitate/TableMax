import type { RoomView } from '@tablemax/protocol';

export interface PilotProps {
  view: RoomView;
  /** Resolves only after the room has saved or definitively rejected this action. */
  act: (action: unknown) => Promise<boolean>;
  locked: boolean;
  muted: boolean;
  reducedMotion: boolean;
  finished: boolean;
  menu: () => void;
  replay?: () => void;
}

export type PilotGame = 'manila' | 'ra';
