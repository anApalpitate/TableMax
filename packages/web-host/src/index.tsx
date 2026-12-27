import { TableHomeContext } from './components/table-home-context';
import { RuleReadingContext } from './components/rule-reading-context';
/* eslint-disable react-refresh/only-export-components -- Shared ESM host API. */
import {
  createContext,
  useContext,
  useRef,
  useLayoutEffect,
  useMemo,
  type ReactNode,
  type AnchorHTMLAttributes,
} from 'react';
import type { GameHost, GameClient, GameHostSlots } from './types';
import { presentationServices } from './presentation-services';
export type {
  TableProps,
  GameHost,
  GameClient,
  GameCommand,
  GameSetupSettingsProps,
} from './types';
export type { RoomFeedback, PublicAction } from '@tablemax/protocol';
export { WEB_HOST_VERSION } from './types';
export * as Miniature from './miniature';
export { resourceUrl } from './resource-url';
export { TableScene, type TableSceneProps } from './scene/TableScene';
export { tableGeometry, type TableRect } from './scene/geometry';
export { OverlayPanel } from './components/OverlayPanel';
export { PlayModeBadge } from './components/PlayModeBadge';
export { DecisionCountdown } from './components/DecisionCountdown';
export { RulesGuide } from './components/RulesGuide';
export {
  MenuIcon,
  RulebookIcon,
  SoundIcon,
  PreferencesIcon,
} from './components/ToolbarIcons';
export { useDecisionClock } from './components/useDecisionClock';
export {
  useTurnPromptOutput,
  canPlayTurnPrompt,
} from './preferences/turn-output';
export { useViewportSnapshot } from './viewport/useViewportSnapshot';
export {
  chooseSceneBox,
  sceneAnchor,
  sceneArc,
  sceneAxis,
  sceneFrame,
  tableWorkspace,
  sceneCamera,
} from './viewport/scene';
export { ScenePlane } from './viewport/ScenePlane';
export { sceneLanding, observeSceneMotion } from './viewport/scene-motion';
export type {
  ViewportSnapshot,
  ViewportMeasurement,
  ViewportSize,
  SafeInsets,
} from './viewport/viewport';
export { BeginnerGuidanceSetting } from './components/BeginnerGuidanceSetting';
export { SettingHelp } from './components/SettingHelp';
export { SettingLockHelp } from './components/setting-lock-help';
export { useGuidancePreference } from './preferences/useGuidancePreference';
export { useScenePreference } from './preferences/useScenePreference';
export {
  useSoundPreference,
  useSoundActivation,
  subscribeSoundPreference,
} from './preferences/useSoundPreference';
export {
  getSoundVolume,
  subscribeSoundVolume,
  useSoundVolume,
  setPlaybackVolume,
  trackPlaybackVolume,
} from './preferences/sound-volume';

const Context = createContext<GameHostSlots | null>(null);
function useSlots() {
  const value = useContext(Context);
  if (!value) throw new Error('Game host presentation is not mounted');
  return value;
}
export function LobbyButton() {
  return useContext(TableHomeContext);
}
export function RoomManagement({
  lifecycleLabel,
}: {
  session?: GameHost;
  lifecycleLabel?: string;
}) {
  return useSlots().management(lifecycleLabel ? { lifecycleLabel } : {});
}
export function SessionFeedback({
  mode,
}: {
  session?: GameHost;
  mode?: 'all' | 'saved' | 'messages' | 'toolbar-save';
}) {
  return useSlots().feedback(mode ? { mode } : undefined);
}
export function PlayModeControl(_props: { session?: GameHost }) {
  void _props;
  return useSlots().playMode();
}
export function CountdownSettings({
  children,
  localGamePreferences,
  iconOnly,
}: {
  session?: GameHost;
  children?: ReactNode;
  localGamePreferences?: ReactNode;
  iconOnly?: boolean;
}) {
  return useSlots().countdown({
    ...(children === undefined ? {} : { children }),
    ...(localGamePreferences === undefined ? {} : { localGamePreferences }),
    ...(iconOnly ? { iconOnly } : {}),
  });
}
export const Settings = CountdownSettings;
export function ScreenLink(
  props: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string },
) {
  const Component = presentationServices().ScreenLink;
  return <Component {...props} />;
}
export function FullscreenControl() {
  const Component = presentationServices().FullscreenControl;
  return <Component />;
}
export function DisplaySettings(props: { role?: GameHost['role'] }) {
  const Component = presentationServices().DisplaySettings;
  return <Component {...props} />;
}
export function useAudioOutput() {
  return presentationServices().useAudioOutput();
}
export function claimAudioEvent(key: string) {
  return presentationServices().claimAudioEvent(key);
}
export function avatarFor(id: string) {
  return presentationServices().avatarFor(id);
}
export { avatarChoices } from './presentation-services';

/** Private controls are bound to presentation slots, never passed to games. */
export function HostedGame({
  session,
  client,
  presentation,
  resourceUrl: resolveResource,
}: {
  session: GameHost;
  client: GameClient;
  presentation: GameHostSlots;
  resourceUrl?: (id: string) => string;
}) {
  const scope = `${session.view?.instanceId}:${session.view?.game?.id}:${session.view?.game?.variantId}:${session.view?.game?.releaseRef}`;
  const reading = useMemo(() => ({ scope, value: new Map() }), [scope]);
  const latest = useRef(session);
  useLayoutEffect(() => {
    latest.current = session;
  });
  const snapshot = session.view;
  const host: GameHost = {
    role: session.role,
    view: snapshot,
    self: session.self,
    connected: session.connected,
    locked: session.locked,
    canControl: session.canControl,
    message: session.message,
    ...(session.messageKind === undefined
      ? {}
      : { messageKind: session.messageKind }),
    admissionPending: session.admissionPending,
    awaitingConfirmation: session.awaitingConfirmation,
    feedback: session.feedback,
    errorId: session.errorId,
    motion: session.motion,
    ...(resolveResource ? { resourceUrl: resolveResource } : {}),
    command(value) {
      if (!['game', 'lifecycle', 'resume', 'replay'].includes(value.type))
        return;
      const current = latest.current;
      if (
        !snapshot ||
        !current.view ||
        current.locked ||
        snapshot.instanceId !== current.view.instanceId ||
        snapshot.branch !== current.view.branch ||
        snapshot.selectionToken !== current.view.selectionToken ||
        snapshot.decisionId !== current.view.decisionId
      )
        return;
      if (value.type === 'game') {
        if (value.decisionId !== snapshot.decisionId) return;
      } else if (!current.canControl) return;
      current.command(value);
    },
  };
  const Screen = client.Screen;
  return (
    <Context.Provider value={presentation}>
      <RuleReadingContext.Provider key={scope} value={reading.value}>
        <Screen session={host} />
      </RuleReadingContext.Provider>
    </Context.Provider>
  );
}
