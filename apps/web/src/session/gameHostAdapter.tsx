import { desktop } from '../../../desktop/adapters/client';
import { HostedGame, type GameClient } from '@tablemax/web-host';
import { configureGameHost } from '@tablemax/web-host/platform';
import { ScreenLink } from '../components/ScreenLink';
import { FullscreenControl } from '../components/FullscreenControl';
import { DisplaySettings } from '../components/DisplaySettings';
import { RoomManagementControl } from '../components/RoomManagement';
import { SessionFeedback } from '../components/SessionFeedback';
import { PlayModeControl } from '../components/PlayModeControl';
import { Settings } from '../components/Settings';
import { useAudioOutput } from './useAudioOutput';
import { avatarFor, avatarChoices } from '../assets/avatars';
import { TableDisplay } from './TableDisplay';
import type { RoomSession } from './useRoomSession';

configureGameHost({
  ScreenLink,
  FullscreenControl,
  // webHost 1 keeps its legacy public role ABI for frozen releases, but the
  // current platform no longer provides a public-screen settings surface.
  DisplaySettings: ({ role }) =>
    role === 'public' ? null : <DisplaySettings />,
  useAudioOutput,
  avatarFor,
  avatarChoices,
  claimAudioEvent: (key) => desktop().audio?.claimEvent(key) ?? true,
});

/** The only platform session adapter. No private capability enters the game. */
export function PlatformGame({
  session,
  client,
}: {
  session: RoomSession;
  client: GameClient;
}) {
  const view = session.view;
  const ref = view?.game?.releaseRef;
  const original = (
    <HostedGame
      session={session}
      client={client}
      {...(ref
        ? {
            resourceUrl: (id: string) =>
              `/game-packages/${ref}/resources/${id.split('/').map(encodeURIComponent).join('/')}`,
          }
        : {})}
      presentation={{
        management: (props) => (
          <RoomManagementControl session={session} {...props} />
        ),
        feedback: (props) => <SessionFeedback session={session} {...props} />,
        playMode: () => <PlayModeControl session={session} />,
        settings: (props) => (
          <Settings session={session} gameClient={client} {...props} />
        ),
      }}
    />
  );
  if (!client.table || !view?.gameView || view.status === 'lobby')
    return original;
  return (
    <TableDisplay
      key={`${view.game?.id}:${view.game?.variantId}:${ref ?? 'source'}:${view.instanceId}:${view.self.role}:${view.self.seatId}`}
      session={session}
      view={view}
      client={client}
      table={client.table}
    />
  );
}
