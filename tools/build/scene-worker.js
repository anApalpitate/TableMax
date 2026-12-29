// Surface notifications are local to the mounted canvas and carry no room credentials.
self.TablePilotFrame = {
  shown(id, seq, payload) {
    if (seq > 0 && !performance.getEntriesByName('harbor-drawn').length)
      performance.mark('harbor-drawn');
    self.postMessage({ id, type: 'frame', seq, payload });
  },
  picked(id, seq, payload) {
    self.postMessage({ id, type: 'pick', seq, payload });
  },
};

self.addEventListener('message', ({ data }) => {
  if (data.type === 'mount' && data.stableSurface)
    data.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: false,
    });
});
// Classic worker for the pinned, unmodified Godot Web template. It only owns
// an OffscreenCanvas. There is no DOM, input, storage or desktop host here.
// The UI never passes a view, identity or connection to this worker.
(() => {
  const scope = self;
  let current = null;
  const node = () =>
    Object.assign(new EventTarget(), {
      style: {},
      appendChild() {},
      removeChild() {},
      insertBefore() {},
      remove() {},
      focus() {},
      blur() {},
      setAttribute() {},
      getAttribute() {
        return null;
      },
    });
  const notify = (id, type) => scope.postMessage({ id, type });
  function init() {
    // The standard template names its canvas element through Emscripten and
    // creates inert focus/IME anchors even with input and audio disabled.
    const root = node();
    const lookup = (key) =>
      current && (key === current.id || key === '#' + current.id)
        ? current.canvas
        : null;
    Object.assign(scope, {
      window: scope,
      HTMLCanvasElement: OffscreenCanvas,
      devicePixelRatio: 1,
      screen: { width: 1, height: 1 },
      document: Object.assign(node(), {
        head: node(),
        body: root,
        activeElement: null,
        hidden: false,
        createElement: (kind) =>
          kind === 'canvas' ? new OffscreenCanvas(1, 1) : node(),
        querySelector: lookup,
        getElementById: lookup,
        getElementsByTagName: () => [],
      }),
      TableMaxSurface: {
        ready(id, write) {
          if (id !== current?.id) return;
          performance.mark('harbor-ready');
          current.write = write;
          notify(id, 'ready');
        },
        painted(id) {
          if (id === current?.id) notify(id, 'painted');
        },
      },
    });
    // The worker and this script are served by the same versioned local build.
    scope.importScripts('godot.js');
  }
  function resize(canvas, width, height) {
    if (!width || !height) return;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    scope.innerWidth = scope.screen.width = width;
    scope.innerHeight = scope.screen.height = height;
  }
  async function mount(id, canvas, pack) {
    if (current) throw new Error('Display already in use');
    const exit = () => {
      if (current?.id !== id) return;
      current = null;
      notify(id, 'idle');
    };
    const loss = (event) => {
      event.stopImmediatePropagation();
      notify(id, 'failed');
    };
    Object.assign(canvas, {
      id,
      tabIndex: -1,
      style: {},
      focus() {},
      blur() {},
      parentNode: scope.document.body,
      parentElement: scope.document.body,
      getBoundingClientRect() {
        return {
          x: 0,
          y: 0,
          left: 0,
          top: 0,
          width: canvas.width,
          height: canvas.height,
          right: canvas.width,
          bottom: canvas.height,
        };
      },
    });
    resize(canvas, canvas.width, canvas.height);
    canvas.addEventListener('webglcontextlost', loss);
    const engine = new scope.Engine({
      canvas,
      canvasResizePolicy: 0,
      focusCanvas: false,
      persistentPaths: [],
      executable: new URL('godot', scope.location.href).pathname,
      mainPack: pack,
      args: ['--audio-driver', 'Dummy', '--', id],
      onExit: exit,
      onPrintError(text) {
        if (
          /SCRIPT ERROR|Parse Error|Failed to load|Failed loading|Unable to open/i.test(
            text,
          )
        )
          notify(id, 'failed');
      },
    });
    const run = (current = {
      id,
      canvas,
      engine,
      started: false,
      leaving: false,
      write: null,
    });
    performance.mark('harbor-boot');
    await engine.startGame();
    performance.mark('harbor-started');
    if (current === run) {
      run.started = true;
      if (run.leaving) engine.requestQuit();
    }
  }
  scope.onmessage = ({ data }) => {
    const { id, type } = data;
    if (type === 'mount') {
      mount(id, data.canvas, data.pack).catch((error) => {
        console.warn('[table-3d]', error.message);
        notify(id, 'failed');
      });
      return;
    }
    if (!current || id !== current.id) return;
    if (type === 'stop') {
      current.leaving = true;
      if (current.started) current.engine.requestQuit();
    }
    if (type === 'draw' && !current.leaving && current.write) {
      resize(current.canvas, data.width, data.height);
      current.write(data.packet);
    }
  };
  if (
    typeof OffscreenCanvas !== 'undefined' &&
    typeof WebGL2RenderingContext !== 'undefined' &&
    typeof scope.requestAnimationFrame === 'function'
  ) {
    init();
    notify('', 'available');
  } else notify('', 'unsupported');
})();
