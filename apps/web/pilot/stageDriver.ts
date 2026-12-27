import type { PilotGame } from './contract';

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

let serial = 0;
let engineScript: Promise<GameEngine> | undefined;
function loadEngine(host: DisplayWindow) {
  return (engineScript ??= new Promise<GameEngine>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = runtime + 'godot.js';
    script.integrity = integrity;
    const rejectLoad = () =>
      reject(new Error('Could not load the local engine'));
    script.onload = () => (host.Engine ? resolve(host.Engine) : rejectLoad());
    script.onerror = rejectLoad;
    document.head.append(script);
  }));
}

/** A new canvas per mount. Keep WASM compilation and GL driver work off the room UI when possible. */
export function startStage(
  parent: HTMLElement,
  game: PilotGame,
  callback: Driver,
) {
  const host = window as DisplayWindow;
  const pack = '/pilot/' + game + '/table.pck';
  const id = 'pilot-world-' + ++serial;
  const canvas = document.createElement('canvas');
  canvas.id = id;
  canvas.ariaHidden = 'true';
  canvas.width = Math.max(1, parent.clientWidth);
  canvas.height = Math.max(1, parent.clientHeight);
  parent.append(canvas);
  let stopped = false;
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
    if (data.type === 'frame') clearTimeout(timer);
    callback.signal(data);
  }
  async function foreground() {
    const Engine = await loadEngine(host);
    if (stopped) return;
    canvas.dataset.renderer = 'page';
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
      name: 'pilot-world',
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
          display.postMessage({ id, type: 'mount', pack, canvas: surface }, [
            surface,
          ]);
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
