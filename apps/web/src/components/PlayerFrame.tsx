import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { isPhonePlayer, phoneIsLandscape } from './player-frame';
import './player-frame.css';
import { PhoneOrientationGuard } from './PhoneOrientationGuard';
import {
  tableDisplay,
  tableFullscreen,
  type PlayerDevice,
} from './table-display';

function orientation() {
  const legacy = window.orientation;
  const type =
    screen.orientation?.type ??
    (typeof legacy === 'number'
      ? Math.abs(legacy) === 90
        ? 'landscape'
        : 'portrait'
      : undefined);
  return phoneIsLandscape(type, screen.width, screen.height, {
    width: window.innerWidth,
    height: window.innerHeight,
    editing: !!document.activeElement?.matches(
      'input, textarea, [contenteditable="true"]',
    ),
  });
}

function classify(): PlayerDevice {
  if (isPhonePlayer(navigator)) return 'phone';
  if (
    /iPad|Android|Tablet/i.test(navigator.userAgent) ||
    (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1)
  )
    return 'tablet';
  return 'desktop';
}

// One document and one room subscription from joining through replay. Resizing
// and rotation only change presentation; the room and the draft stay mounted.
export function PlayerFrame({
  children,
  inGame,
}: {
  children: ReactNode;
  inGame: boolean;
}) {
  const [device] = useState(classify);
  const [landscape, setLandscape] = useState(orientation);
  const [display] = useState(() =>
    tableFullscreen(document, screen.orientation),
  );
  const [declined, setDeclined] = useState(false);
  const [fullscreen, setFullscreen] = useState(
    Boolean(document.fullscreenElement),
  );
  const blocked = !!tableDisplay(device, inGame, landscape);
  const guardedFocus = useRef<HTMLElement | null>(null);
  const handheld = device !== 'desktop';
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset.playerDisplay = 'wide';
    html.dataset.playerLayout = 'wide';
    html.dataset.playerDevice = device;
    html.toggleAttribute('data-horizontal-table', inGame);
    html.toggleAttribute('data-table-obscured', blocked);
    return () => {
      delete html.dataset.playerDisplay;
      delete html.dataset.playerLayout;
      delete html.dataset.playerDevice;
      html.removeAttribute('data-horizontal-table');
      html.removeAttribute('data-table-obscured');
    };
  }, [device, inGame, blocked]);
  useEffect(() => {
    if (!handheld) return;
    const changed = () => {
      const next = orientation();
      if (
        !next &&
        !guardedFocus.current &&
        document.activeElement instanceof HTMLElement
      )
        guardedFocus.current = document.activeElement;
      setLandscape(next);
      if (next) setDeclined(false);
    };
    const sync = () => {
      display.changed();
      changed();
      setFullscreen(Boolean(document.fullscreenElement));
    };
    const enter = (event: MouseEvent) => {
      if (
        !event.isTrusted ||
        event.button ||
        event.altKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.metaKey
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest('[data-enter-table]')
      )
        void display.request();
    };
    display.setTable(true);
    changed();
    screen.orientation?.addEventListener?.('change', changed);
    window.addEventListener('orientationchange', changed);
    window.addEventListener('resize', changed);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('click', enter, true);
    return () => {
      screen.orientation?.removeEventListener?.('change', changed);
      window.removeEventListener('orientationchange', changed);
      window.removeEventListener('resize', changed);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('click', enter, true);
      display.dispose();
    };
  }, [display, handheld]);
  useEffect(() => {
    if (blocked) return;
    const previous = guardedFocus.current;
    guardedFocus.current = null;
    if (
      previous?.isConnected &&
      !previous.matches(':disabled') &&
      !previous.closest('[inert]') &&
      previous.getClientRects().length
    )
      previous.focus({ preventScroll: true });
  }, [blocked]);
  return (
    <>
      <div
        className="player-viewport"
        data-player-root=""
        data-table-surface={inGame ? 'landscape' : 'lobby'}
        inert={blocked}
      >
        {children}
      </div>
      {blocked && (
        <PhoneOrientationGuard
          key={fullscreen ? 'above-fullscreen' : 'normal'}
          declined={declined || fullscreen}
          goFullscreen={
            fullscreen
              ? undefined
              : () => {
                  void display.request().then((ok) => setDeclined(!ok));
                }
          }
        />
      )}
    </>
  );
}
