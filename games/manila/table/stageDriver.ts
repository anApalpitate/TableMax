const runtime = '/runtime/v1/godot-4.8-db4f4b1b/';
const integrity = 'sha256-xDDQ6Pv9u3VrGAnve1u1oxMTJe0QC9I8j/nzUxKbvRY=';
type Writer = (packet: string, width?: number, height?: number) => void;
interface FrameSignal {
  id: string;
  type: 'frame' | 'pick';
  seq: number;
  payload: string;
}
interface Driver {
  ready(write: Writer): void;
  signal(data: FrameSignal): void;
  failed(): void;
}
type GameEngine = new (options: Record<string, unknown>) => {
  startGame(): Promise<void>;
  requestQuit(): void;
};
type DisplayWindow = Window & {
  Engine?: GameEngine;
  TableMaxSurface?: { ready(id: string, write: Writer): void };
  TablePilotFrame?: {
    shown(id: string, seq: number, payload: string): void;
    picked(id: string, seq: number, payload: string): void;
  };
};

// WebKit may composite a transparent layer after reallocating a live GL
// canvas, even when its framebuffer is complete. Keep that surface stable;
// Godot still draws and picks using the true, current virtual viewport.
export const stableSurface =
  typeof navigator !== 'undefined' &&
  /AppleWebKit/i.test(navigator.userAgent) &&
  !/(?:Chrome|Chromium|Edg|OPR)\//.test(navigator.userAgent);
let serial = 0;
let engineScript: Promise<GameEngine> | undefined;
function loadEngine(host: DisplayWindow) {
  if (host.Engine) return Promise.resolve(host.Engine);
  return (engineScript ??= new Promise<GameEngine>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = runtime + 'godot.js';
    script.integrity = integrity;
    const rejectLoad = () => {
      script.remove();
      engineScript = undefined;
      reject(new Error('Could not load the local engine'));
    };
    script.onload = () => {
      script.remove();
      if (host.Engine) resolve(host.Engine);
      else rejectLoad();
    };
    script.onerror = rejectLoad;
    document.head.append(script);
  }));
}

/** A new canvas per mount. Keep WASM compilation and GL driver work off the room UI when possible. */
function mountEngine(parent: HTMLElement, pack: string, callback: Driver) {
  const host = window as DisplayWindow;
  const id = 'manila-harbor-' + ++serial;
  const canvas = document.createElement('canvas');
  canvas.id = id;
  canvas.ariaHidden = 'true';
  const long = Math.max(innerWidth, innerHeight);
  const short = Math.min(innerWidth, innerHeight);
  const dpr = Math.min(
    window.devicePixelRatio || 1,
    2,
    Math.sqrt(2_600_000 / (long * short)),
  );
  canvas.width = stableSurface
    ? Math.round(long * dpr)
    : parent.clientWidth || 480;
  canvas.height = stableSurface
    ? Math.round(short * dpr)
    : parent.clientHeight || 240;
  parent.append(canvas);
  let stopped = false;
  const mountedAt = performance.now();
  let worker: Worker | undefined;
  let engine: InstanceType<GameEngine> | undefined;
  let bridge: DisplayWindow['TableMaxSurface'];
  const timer = setTimeout(fail, 42000);
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    worker?.terminate();
    if (bridge && host.TableMaxSurface === bridge) {
      delete host.TableMaxSurface;
      delete host.TablePilotFrame;
    }
    canvas.removeEventListener('webglcontextlost', fail);
    canvas.remove();
    engine?.requestQuit();
  }
  function fail() {
    if (stopped) return;
    stop();
    callback.failed();
  }
  function deliver(data: FrameSignal) {
    if (stopped || id !== data.id) return;
    if (data.type === 'frame' && data.seq < 0) return fail();
    if (data.type === 'frame') {
      clearTimeout(timer);
      if (data.seq > 0 && !canvas.dataset.firstFrameMs)
        canvas.dataset.firstFrameMs = String(
          Math.round(performance.now() - mountedAt),
        );
    }
    if (data.type === 'frame' && data.seq === 0)
      performance.mark('pilot-stage-prepared');
    callback.signal(data);
  }
  async function foreground() {
    // Start the script immediately, but give the chart and bid controls a
    // paint opportunity before a page-thread WebGL driver can block them.
    const [Engine] = await Promise.all([
      loadEngine(host),
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => setTimeout(resolve, 0)),
      ),
    ]);
    if (stopped) return;
    canvas.dataset.renderer = 'page';
    // The engine's own offscreen target already retains the content. Asking
    // WebKit for a second retained default attachment caused a self-blit.
    if (
      stableSurface &&
      !canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: false,
      })
    )
      return fail();
    bridge = {
      ready(key, write) {
        if (key !== id || stopped) return;
        callback.ready((packet, w, h) => {
          if (stopped || host.TableMaxSurface !== bridge) return;
          if (w && w !== canvas.width) canvas.width = w;
          if (h && h !== canvas.height) canvas.height = h;
          write(packet);
        });
      },
    };
    host.TableMaxSurface = bridge;
    host.TablePilotFrame = {
      shown: (key, seq, payload) =>
        deliver({ id: key, type: 'frame', seq, payload }),
      picked: (key, seq, payload) =>
        deliver({ id: key, type: 'pick', seq, payload }),
    };
    const instance = new Engine({
      canvas,
      canvasResizePolicy: 0,
      focusCanvas: false,
      persistentPaths: [],
      executable: runtime + 'godot',
      mainPack: pack,
      args: ['--audio-driver', 'Dummy', '--', id],
      onExit: fail,
      onPrintError(message: string) {
        if (
          /SCRIPT ERROR|Parse Error|Failed to load|Failed loading|Unable to open/i.test(
            message,
          )
        )
          fail();
      },
    });
    await instance.startGame();
    if (stopped) instance.requestQuit();
    else engine = instance;
  }
  function mount() {
    if (!window.WebAssembly || !window.WebGL2RenderingContext) return fail();
    if (
      !window.Worker ||
      !window.OffscreenCanvas ||
      !canvas.transferControlToOffscreen
    ) {
      void foreground().catch(fail);
      return;
    }
    const display = (worker = new Worker(runtime + 'scene-worker.js', {
      name: 'manila-harbor',
    }));
    display.onerror = fail;
    display.onmessage = ({ data }) => {
      if (stopped) return;
      if (!data.id) {
        if (data.type !== 'available') {
          display.terminate();
          void foreground().catch(fail);
          return;
        }
        try {
          canvas.dataset.renderer = 'worker';
          const surface = canvas.transferControlToOffscreen();
          display.postMessage(
            { id, type: 'mount', pack, canvas: surface, stableSurface },
            [surface],
          );
        } catch {
          fail();
        }
      } else if (data.id === id) {
        if (data.type === 'failed' || data.type === 'idle') fail();
        if (data.type === 'ready') {
          callback.ready((packet, width, height) => {
            if (!stopped)
              display.postMessage({ type: 'draw', id, packet, width, height });
          });
        }
        if (data.type === 'frame' || data.type === 'pick') deliver(data);
      }
    };
  }
  canvas.addEventListener('webglcontextlost', fail);
  try {
    mount();
  } catch {
    fail();
  }
  return stop;
}

interface Reserved {
  dock: HTMLDivElement;
  stop: () => void;
  write?: Writer;
  attached?: Driver;
  discard: () => void;
}
let reserved: Reserved | undefined;

/** Compile on the selected table's own device while names and seats are being chosen.
 * The chooser, other games and a browser with no offscreen support do no speculative GL work. */
export type Preparation = 'loading' | 'prepared' | 'later';
export function reserveStage(
  game: string,
  notify: (state: Preparation) => void,
) {
  if (
    game !== 'manila' ||
    !window.Worker ||
    !window.OffscreenCanvas ||
    !HTMLCanvasElement.prototype.transferControlToOffscreen
  )
    return;
  reserved?.discard();
  const dock = document.createElement('div');
  dock.hidden = true;
  dock.inert = true;
  document.body.append(dock);
  const item: Reserved = {
    dock,
    stop: () => {},
    discard() {
      if (reserved === item) reserved = undefined;
      item.stop();
      item.dock.remove();
    },
  };
  reserved = item;
  notify('loading');
  performance.mark('pilot-stage-start');
  item.stop = mountEngine(dock, '/pilot/manila/table.pck', {
    ready(write) {
      item.write = write;
      if (item.attached) item.attached.ready(write);
      else write(JSON.stringify({ kind: 'warm', stableSurface }));
    },
    signal(data) {
      if (data.seq === 0) notify('prepared');
      else item.attached?.signal(data);
    },
    failed() {
      notify('later');
      item.attached?.failed();
      item.discard();
    },
  });
  return () => {
    if (!item.attached) item.discard();
  };
}

export function startStage(
  parent: HTMLElement,
  callback: Driver,
  pack?: string,
) {
  if (pack)
    return mountEngine(parent, new URL(pack, location.href).href, callback);
  const item = reserved;
  if (!item || !item.dock.firstElementChild)
    return mountEngine(parent, '/pilot/manila/table.pck', callback);
  reserved = undefined;
  item.attached = callback;
  parent.append(item.dock.firstElementChild);
  item.dock.remove();
  if (item.write) callback.ready(item.write);
  return item.discard;
}
