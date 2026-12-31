(() => {
  if (window !== window.top) return;
  const windowId = __WINDOW_ID__;
  const managed = __MANAGED__;
  const testing = __TESTING__;
  if (testing)
    Object.defineProperty(window, '__tablemaxWindowId', { value: windowId });
  const atHost = () =>
    location.pathname === '/host' || location.pathname === '/host/game';
  if (
    !managed ||
    !window.chrome?.webview ||
    location.protocol !== 'http:' ||
    location.hostname !== '127.0.0.1' ||
    !atHost()
  )
    return;
  Object.defineProperty(window, 'tablemaxDesktopVersion', { value: 1 });
  Object.defineProperty(window, 'tablemaxJoinAction', {
    value: 'open-current',
  });
  const pending = new Map();
  const listeners = {
    display: new Set(),
    audio: new Set(),
    window: new Set(),
    'interaction-audio': new Set(),
    update: new Set(),
  };
  let sequence = 0;
  let active = true;
  function request(method, params) {
    if (!active || !atHost())
      return Promise.reject(new Error('管理页面不可用。'));
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => {
          pending.delete(id);
          reject(new Error('TableMax 桌面请求超时。'));
        },
        method.startsWith('update.') ? 30000 : 10000,
      );
      pending.set(id, { resolve, reject, timer, path: location.pathname });
      try {
        window.chrome.webview.postMessage({ id, method, params });
      } catch (error) {
        clearTimeout(timer);
        pending.delete(id);
        reject(error);
      }
    });
  }
  function subscribe(channel, listener) {
    if (typeof listener !== 'function')
      throw new TypeError('Listener must be a function');
    listeners[channel].add(listener);
    return () => listeners[channel].delete(listener);
  }
  window.chrome.webview.addEventListener('message', ({ data }) => {
    if (!active || !data || typeof data !== 'object') return;
    if (data.type === 'changed' && Object.hasOwn(listeners, data.channel)) {
      if (!atHost()) return;
      for (const listener of listeners[data.channel]) listener(data.value);
      return;
    }
    const call = pending.get(data.id);
    if (!call) return;
    pending.delete(data.id);
    clearTimeout(call.timer);
    if (call.path !== location.pathname)
      call.reject(new Error('管理页面已切换。'));
    else if (typeof data.error === 'string') call.reject(new Error(data.error));
    else call.resolve(data.result);
  });
  window.addEventListener('pagehide', () => {
    active = false;
    for (const call of pending.values()) {
      clearTimeout(call.timer);
      call.reject(new Error('管理页面已关闭。'));
    }
    pending.clear();
  });
  window.addEventListener('pageshow', () => {
    active = true;
  });
  Object.defineProperty(window, 'tablemaxDisplay', {
    value: Object.freeze({
      read: (...args) => request('display.read', args),
      update: (...args) => request('display.update', args),
      subscribe: (listener) => subscribe('display', listener),
    }),
  });
  if (__UPDATE_ALLOWED__)
    Object.defineProperty(window, 'tablemaxUpdate', {
      value: Object.freeze({
        read: (...args) => request('update.read', args),
        check: (...args) => request('update.check', args),
        download: (...args) => request('update.download', args),
        cancel: (...args) => request('update.cancel', args),
        apply: (...args) => request('update.apply', args),
        subscribe: (listener) => subscribe('update', listener),
      }),
    });
  Object.defineProperty(window, 'tablemaxWindow', {
    value: Object.freeze({
      read: (...args) => request('window.read', args),
      setMode: (...args) => request('window.setMode', args),
      setFullscreen: (...args) => request('window.setFullscreen', args),
      subscribe: (listener) => subscribe('window', listener),
    }),
  });
  Object.defineProperty(window, 'tablemaxAudio', {
    value: Object.freeze({
      connect: (...args) => request('audio.connect', args),
      disconnect: (...args) => request('audio.disconnect', args),
      claimEvent: (...args) => request('audio.claim', args),
      subscribe: (listener) => subscribe('audio', listener),
    }),
  });
  Object.defineProperty(window, 'tablemaxInteractionAudio', {
    value: Object.freeze({
      connect: (...args) => request('interaction-audio.connect', args),
      disconnect: (...args) => request('interaction-audio.disconnect', args),
      claimEvent: (...args) => request('interaction-audio.claim', args),
      subscribe: (listener) => subscribe('interaction-audio', listener),
    }),
  });
  // WebView2's native child HWND consumes accelerators before a WinForms form
  // always receives them. Route desktop keys through the same
  // authorized top-frame message path.
  let keyPending = false;
  window.addEventListener('keydown', (event) => {
    if (!event.isTrusted || event.repeat) return;
    if (
      event.key === 'F11' ||
      (event.key === 'Escape' && !document.querySelector('dialog[open]'))
    ) {
      if (keyPending) {
        event.preventDefault();
        return;
      }
      if (event.key === 'F11') event.preventDefault();
      keyPending = true;
      void request('window.read', [])
        .then((state) =>
          event.key === 'F11'
            ? request('window.setMode', [
                state.mode === 'windowed' ? 'fullscreen' : 'windowed',
              ])
            : request('window.setFullscreen', [false]),
        )
        .catch(() => {})
        .finally(() => {
          keyPending = false;
        });
    } else if (event.key === 'Alt') {
      event.preventDefault();
      void request('window.menu', []).catch(() => {});
    }
  });
})();
