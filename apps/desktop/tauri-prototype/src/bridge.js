(() => {
  // WebView2 runs initialization scripts in child frames too.
  if (
    window !== window.top ||
    location.protocol !== 'http:' ||
    location.hostname !== '127.0.0.1' ||
    (location.pathname !== '/host' && location.pathname !== '/host/game')
  )
    return;
  const native = window.chrome?.webview;
  const webkit = window.webkit?.messageHandlers?.tablemaxDesktop;
  if (!native && !webkit) return;
  Object.defineProperty(window, 'tablemaxDesktopVersion', { value: 1 });
  Object.defineProperty(window, 'tablemaxJoinAction', {
    value: 'copy-current',
  });

  const channel = 'tablemax-prototype';
  const pending = new Map();
  let sequence = 0;
  let active = true;
  function request(method, params = []) {
    if (
      !active ||
      (location.pathname !== '/host' && location.pathname !== '/host/game')
    )
      return Promise.reject(new Error('管理页面不可用。'));
    const id = ++sequence;
    const payload = JSON.stringify({ channel, id, method, params });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('桌面请求超时。'));
      }, 5000);
      pending.set(id, { resolve, reject, timer, path: location.pathname });
      try {
        if (webkit) {
          Promise.resolve(webkit.postMessage(payload))
            .then(JSON.parse)
            .then(
              (result) => finish({ id, result }),
              () => finish({ id, error: '桌面请求被拒绝。' }),
            );
        } else native.postMessage(payload);
      } catch (error) {
        clearTimeout(timer);
        pending.delete(id);
        reject(error);
      }
    });
  }

  function finish(data) {
    const call = pending.get(data.id);
    if (!call) return;
    pending.delete(data.id);
    clearTimeout(call.timer);
    if (call.path !== location.pathname)
      call.reject(new Error('管理页面已切换。'));
    else if (typeof data.error === 'string') call.reject(new Error(data.error));
    else call.resolve(data.result);
  }
  if (!webkit)
    native.addEventListener('message', ({ data }) => {
      if (data?.channel === channel) finish(data);
    });
  window.addEventListener('pagehide', () => {
    active = false;
    for (const id of pending.keys()) finish({ id, error: '管理页面已关闭。' });
  });
  window.addEventListener('pageshow', () => {
    active = true;
  });

  const refresh = [];
  function expose(name, methods, updates) {
    const listeners = new Set();
    const notify = (value) => {
      for (const listener of listeners) listener(value);
    };
    if (updates)
      refresh.push(() =>
        request(updates)
          .then(notify)
          .catch(() => {}),
      );
    const bridge = {
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    for (const [property, [method, changed]] of Object.entries(methods)) {
      bridge[property] = async (...params) => {
        const result = await request(method, params);
        if (changed) notify(method.endsWith('.disconnect') ? false : result);
        return result;
      };
    }
    Object.defineProperty(window, name, { value: Object.freeze(bridge) });
  }

  expose(
    'tablemaxDisplay',
    {
      read: ['display.read'],
      update: ['display.update', true],
    },
    'display.read',
  );
  expose(
    'tablemaxWindow',
    {
      read: ['window.read'],
      setMode: ['window.setMode', true],
      setFullscreen: ['window.setFullscreen', true],
    },
    'window.read',
  );
  for (const [name, prefix] of [
    ['tablemaxAudio', 'audio'],
    ['tablemaxInteractionAudio', 'interaction-audio'],
  ]) {
    expose(name, {
      connect: [prefix + '.connect', true],
      disconnect: [prefix + '.disconnect', true],
      claimEvent: [prefix + '.claim'],
    });
  }

  let resize = false;
  function scheduleRefresh() {
    if (resize) return;
    resize = true;
    requestAnimationFrame(() => {
      resize = false;
      for (const update of refresh) update();
    });
  }
  window.addEventListener('resize', scheduleRefresh);
  if (webkit) {
    window.addEventListener('focus', scheduleRefresh);
    window.addEventListener('pageshow', scheduleRefresh);
    // Moving between screens can change backing scale without resizing.
    const watchScale = () => {
      const media = window.matchMedia(
        `(resolution: ${window.devicePixelRatio}dppx)`,
      );
      media.addEventListener(
        'change',
        () => {
          watchScale();
          scheduleRefresh();
        },
        { once: true },
      );
    };
    watchScale();
  }
  let switching = false;
  window.addEventListener('keydown', async (event) => {
    if (!event.isTrusted || event.repeat || switching) return;
    if (
      event.key !== 'F11' &&
      (event.key !== 'Escape' || document.querySelector('dialog[open]'))
    )
      return;
    if (event.key === 'F11') event.preventDefault();
    switching = true;
    try {
      if (event.key === 'F11') {
        const state = await window.tablemaxWindow.read();
        await window.tablemaxWindow.setMode(
          state.mode === 'windowed' ? 'fullscreen' : 'windowed',
        );
      } else {
        await window.tablemaxWindow.setFullscreen(false);
      }
    } catch {
      // The page can navigate or close while a key request is pending.
    } finally {
      switching = false;
    }
  });
})();
