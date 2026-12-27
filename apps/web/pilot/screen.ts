import { useEffect, useState } from 'react';

type MobileScreen = ScreenOrientation & {
  lock?: (mode: 'landscape') => Promise<void>;
};
type AppleElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void>;
};
let touchUsed = false;
const isPhone = () =>
  touchUsed ||
  matchMedia('(pointer:coarse)').matches ||
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  ('ontouchstart' in window &&
    (navigator.maxTouchPoints > 0 || matchMedia('(hover:none)').matches));

export function portraitNow() {
  return isPhone() && window.innerHeight > window.innerWidth;
}

export function usePortrait() {
  const [value, set] = useState(portraitNow);
  useEffect(() => {
    function resize() {
      set(portraitNow());
    }
    function touch() {
      touchUsed = true;
      resize();
    }
    window.addEventListener('touchstart', touch, {
      capture: true,
      passive: true,
    });
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    resize();
    return () => {
      window.removeEventListener('touchstart', touch, true);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, []);
  return value;
}

let requested = false;
export async function enterScreen(explicit = false) {
  if (!explicit && !isPhone()) return false;
  const root = document.documentElement as AppleElement;
  try {
    if (!document.fullscreenElement) {
      if (root.requestFullscreen)
        await root.requestFullscreen({ navigationUI: 'hide' });
      else if (root.webkitRequestFullscreen)
        await root.webkitRequestFullscreen();
      requested = Boolean(document.fullscreenElement);
    }
  } catch {
    /* The browser may require another in-page gesture or lack fullscreen. */
  }
  if (isPhone()) {
    try {
      await (screen.orientation as MobileScreen)?.lock?.('landscape');
    } catch {
      /* Keeping the phone horizontal works without the orientation API. */
    }
  }
  return !!document.fullscreenElement;
}

export function leaveScreen(force = false) {
  try {
    screen.orientation?.unlock?.();
  } catch {
    /* Optional on mobile browsers. */
  }
  if ((force || requested) && document.fullscreenElement)
    void document.exitFullscreen().catch(() => {});
  requested = false;
}
