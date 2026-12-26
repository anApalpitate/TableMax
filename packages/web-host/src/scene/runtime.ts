// The script, WebAssembly and worklets form one pinned runtime. Scene packs
// remain release-bound. No view, token, game action or native bridge crosses
// this boundary; only the explicitly constructed rendering packet does.
const base = '/runtime/v1/godot-4.8-db4f4b1b/godot';
const integrity = 'sha256-xDDQ6Pv9u3VrGAnve1u1oxMTJe0QC9I8j/nzUxKbvRY=';
type Instance = {
  startGame(): Promise<void>;
  requestQuit(): void;
  forceQuit(): void;
};
type Runtime = new (config: {
  canvas: HTMLCanvasElement;
  canvasResizePolicy: number;
  focusCanvas: boolean;
  persistentPaths: string[];
  executable: string;
  mainPack: string;
  args: string[];
  onExit(): void;
  onPrintError(message: string): void;
}) => Instance;
type Write = (packet: string, width?: number, height?: number) => void;
type Bridge = {
  ready(id: string, receive: Write): void;
  painted(id: string): void;
};
type SceneWindow = Window & { Engine?: Runtime; TableMaxSurface?: Bridge };
type Callback = {
  ready(write: Write): void;
  painted(): void;
  failed(): void;
};

let serial = 0;
let queue = Promise.resolve();
let unavailable = false;
let installed: Runtime | undefined;
function signal() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function bounded<T>(promise: Promise<T>, timeout: number) {
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Scene timeout')), timeout);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

// A single threaded Web build can still own a dedicated display worker.
// Long WebGL shader links then leave the room, controls and timer responsive.
// Reuse only the script host. Each table gets a fresh engine, ID and canvas.
let worker: Worker | undefined;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
function discard(display: Worker) {
  if (worker === display) worker = undefined;
  display.terminate();
}
function idle(display: Worker) {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => discard(display), 45000);
}
async function background(canvas: HTMLCanvasElement) {
  if (
    !window.Worker ||
    !window.OffscreenCanvas ||
    !canvas.transferControlToOffscreen
  )
    return;
  clearTimeout(idleTimer);
  if (worker) return worker;
  const display = new Worker(base.slice(0, -5) + 'scene-worker.js', {
    name: 'tablemax-display',
  });
  try {
    const available = await bounded(
      new Promise<boolean>((resolve, reject) => {
        display.onmessage = ({ data }) => resolve(data.type === 'available');
        display.onerror = () =>
          reject(new Error('Cannot initialize the display worker'));
      }),
      12000,
    );
    if (!available) {
      discard(display);
      return;
    }
    display.onmessage = null;
    display.onerror = null;
    worker = display;
    return display;
  } catch (error) {
    discard(display);
    throw error;
  }
}
async function drawInWorker(
  display: Worker,
  canvas: HTMLCanvasElement,
  id: string,
  path: string,
  callback: Callback,
  stop: Promise<void>,
  fail: () => void,
  active: () => boolean,
) {
  const exited = signal();
  const painted = signal();
  const onLoss = (event: Event) => {
    event.stopImmediatePropagation();
    fail();
  };
  canvas.addEventListener('webglcontextlost', onLoss);
  canvas.id = id;
  canvas.dataset.renderer = 'worker';
  display.onmessage = ({ data }) => {
    if (data.id !== id) return;
    if (data.type === 'idle') {
      exited.resolve();
      fail();
    }
    if (!active()) return;
    if (data.type === 'ready') {
      callback.ready((packet, width, height) => {
        if (active())
          display.postMessage({ type: 'draw', id, packet, width, height });
      });
    } else if (data.type === 'painted') {
      painted.resolve();
      callback.painted();
    } else if (data.type === 'failed') fail();
  };
  display.onerror = () => {
    discard(display);
    fail();
  };
  try {
    const surface = canvas.transferControlToOffscreen();
    display.postMessage({ type: 'mount', id, pack: path, canvas: surface }, [
      surface,
    ]);
    await bounded(Promise.race([painted.promise, stop]), 37000);
    await stop;
  } catch {
    fail();
  } finally {
    canvas.removeEventListener('webglcontextlost', onLoss);
    if (worker === display) {
      try {
        display.postMessage({ type: 'stop', id });
        await bounded(exited.promise, 2400);
        idle(display);
      } catch {
        discard(display);
      }
    }
    display.onmessage = null;
    display.onerror = null;
  }
}

async function loadRuntime(host: SceneWindow) {
  // Its classic script declares globals such as Features. Evaluate it only
  // once per document, then construct isolated instances in the queue.
  if (installed) return installed;
  const script = document.createElement('script');
  script.src = base + '.js';
  script.integrity = integrity;
  try {
    const loaded = new Promise<void>((resolve, reject) => {
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Scene runtime unavailable'));
    });
    document.head.append(script);
    await bounded(loaded, 12000);
    if (!host.Engine) throw new Error('Scene runtime missing');
    installed = host.Engine;
    return installed;
  } finally {
    script.remove();
  }
}

export function scenePackPath(value: string, origin: string, game: string) {
  if (
    !/^[a-z][a-z0-9-]*$/.test(game) ||
    /[\\?#\s]|(?:^|\/)\.{1,2}(?:\/|$)|%(?:2e|2f|5c)/i.test(value)
  )
    throw new Error('Unknown scene pack');
  const url = new URL(value, origin);
  const path = url.pathname;
  const packed = /^\/game-packages\/[a-f0-9]{64}\/resources\//.test(path);
  const development = /^\/@fs\/.+\/assets\/games\//.test(path);
  if (
    url.origin !== origin ||
    url.username ||
    url.password ||
    !(
      (packed &&
        path.slice('/game-packages/'.length + 64) ===
          '/resources/' + game + '/table.pck') ||
      path === '/games/' + game + '/resources/' + game + '/table.pck' ||
      path === '/assets/games/' + game + '/table.pck' ||
      (development && path.endsWith('/assets/games/' + game + '/table.pck')) ||
      /^\/assets\/table-[\w-]+\.pck$/.test(path)
    )
  )
    throw new Error('Unknown scene pack');
  return url.pathname;
}

export function mountScene(
  canvas: HTMLCanvasElement,
  pack: string,
  game: string,
  callback: Callback,
) {
  const host = window as SceneWindow;
  const id = 'table-' + ++serial;
  const stop = signal();
  let alive = true;
  let broken = false;
  const fail = () => {
    if (!alive || broken) return;
    broken = true;
    callback.failed();
    stop.resolve();
  };
  const run = async () => {
    if (!alive) return;
    if (unavailable || !window.WebAssembly || !window.WebGL2RenderingContext)
      return fail();
    const path = scenePackPath(pack, window.location.origin, game);
    const display = await background(canvas);
    if (display) {
      if (!alive) return idle(display);
      return drawInWorker(
        display,
        canvas,
        id,
        path,
        callback,
        stop.promise,
        fail,
        () => alive && !broken,
      );
    }
    const Engine = await loadRuntime(host);
    if (!alive) return;
    canvas.id = id;
    const exited = signal(),
      painted = signal();
    const bridge: Bridge = {
      ready(key, write) {
        if (alive && !broken && id === key)
          callback.ready((packet) => {
            if (alive && !broken && host.TableMaxSurface === bridge)
              write(packet);
          });
      },
      painted(key) {
        if (!alive || broken || id !== key) return;
        painted.resolve();
        callback.painted();
      },
    };
    const engine = new Engine({
      canvas,
      canvasResizePolicy: 0,
      focusCanvas: false,
      persistentPaths: [],
      executable: base,
      mainPack: path,
      args: ['--audio-driver', 'Dummy', '--', id],
      onExit() {
        exited.resolve();
        fail();
      },
      onPrintError(message) {
        if (!import.meta.env.PROD) console.warn('[table-3d]', message);
        if (
          /SCRIPT ERROR|Parse Error|Failed to load|Failed loading|Unable to open/i.test(
            message,
          )
        )
          fail();
      },
    });
    host.TableMaxSurface = bridge;
    const onLoss = (event: Event) => {
      event.stopImmediatePropagation();
      fail();
    };
    canvas.addEventListener('webglcontextlost', onLoss);
    let started = false;
    try {
      await bounded(engine.startGame(), 25000);
      started = true;
      await bounded(Promise.race([painted.promise, stop.promise]), 12000);
      await stop.promise;
    } catch {
      fail();
    } finally {
      canvas.removeEventListener('webglcontextlost', onLoss);
      if (host.TableMaxSurface === bridge) delete host.TableMaxSurface;
      if (started) {
        try {
          engine.requestQuit();
          await bounded(exited.promise, 2400);
        } catch {
          try {
            engine.forceQuit();
            await bounded(exited.promise, 700);
          } catch {
            unavailable = true;
          }
        }
      } else {
        // After an aborted asynchronous initialization, do not stack a
        // second WebGL context on top of an unknown running instance.
        unavailable = true;
      }
    }
  };
  queue = queue.then(run).catch(fail);
  return () => {
    alive = false;
    stop.resolve();
  };
}
