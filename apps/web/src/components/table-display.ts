export type PlayerDevice = 'phone' | 'tablet' | 'desktop';

/** A handheld uses landscape throughout the session, including admission. */
export function tableDisplay(
  device: PlayerDevice,
  _table: boolean,
  landscape: boolean,
) {
  return device !== 'desktop' && !landscape ? 'landscape' : null;
}

type FullscreenPage = {
  readonly fullscreenEnabled: boolean;
  readonly fullscreenElement: object | null;
  readonly documentElement: {
    requestFullscreen(options: FullscreenOptions): Promise<void>;
  };
  exitFullscreen(): Promise<void>;
};
type Orientation = {
  lock?(value: 'landscape'): Promise<void>;
  unlock?(): void;
};

/** One owner per top-level player page. The room is never blocked on a browser permission. */
export function tableFullscreen(
  doc: FullscreenPage,
  orientation?: Orientation,
) {
  let active = false;
  let owned = false;
  let locking = false;
  // fullscreenchange and requestFullscreen() can resolve in either order.
  let attempted = false;
  let generation = 0;
  let pending: Promise<boolean> | undefined;
  let expiry: ReturnType<typeof setTimeout> | undefined;

  function unlock() {
    attempted = false;
    if (!locking) return;
    locking = false;
    try {
      orientation?.unlock?.();
    } catch {
      // Navigation or a browser exit may already have released this lock.
    }
  }
  function exit() {
    clearTimeout(expiry);
    generation++;
    unlock();
    if (owned && doc.fullscreenElement === doc.documentElement)
      void doc.exitFullscreen().catch(() => {});
    owned = false;
  }
  function changed() {
    if (doc.fullscreenElement !== doc.documentElement) {
      owned = false;
      unlock();
      return;
    }
    if (!active || attempted || !orientation?.lock) return;
    attempted = true;
    locking = true;
    const ticket = generation;
    // The gesture was consumed by fullscreen. Lock only once that grant is real.
    void (async () => {
      try {
        await orientation.lock?.('landscape');
      } catch {
        if (ticket === generation) locking = false;
      }
    })();
  }
  async function enter() {
    if (doc.fullscreenElement) {
      changed();
      return doc.fullscreenElement === doc.documentElement;
    }
    if (!doc.fullscreenEnabled || !doc.documentElement.requestFullscreen)
      return false;
    const ticket = generation;
    try {
      await doc.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      return false;
    }
    if (doc.fullscreenElement !== doc.documentElement) return false;
    owned = true;
    if (ticket !== generation) {
      exit();
      return false;
    }
    // A local player starting the game may have to wait for the server first.
    if (!active) expiry = setTimeout(exit, 8000);
    changed();
    return true;
  }
  return {
    changed,
    request() {
      return (pending ??= enter().finally(() => {
        pending = undefined;
      }));
    },
    setTable(next: boolean) {
      if (active === next) return;
      active = next;
      if (!active) exit();
      else {
        clearTimeout(expiry);
        changed();
      }
    },
    dispose() {
      active = false;
      exit();
    },
  };
}
