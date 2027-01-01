// Playwright serializes this function into the page. Keep its inputs explicit.
export function installAudioAudit({ key, mediaState }) {
  if (window[key]) return;
  const audit = (window[key] = {
    documentId: String(performance.timeOrigin),
    owner: null,
    nativeInstalled: false,
    nativeErrors: [],
    claims: [],
    connects: [],
    plays: [],
    playing: [],
    ended: [],
    pauses: [],
    errors: [],
    bufferStarts: 0,
  });
  const elements = new WeakMap();
  const originalPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    const item = {
      id: audit.plays.length,
      src: this.src || this.currentSrc,
      volume: this.volume,
      muted: this.muted,
      ...(mediaState
        ? {
            readyState: this.readyState,
            duration: Number.isFinite(this.duration) ? this.duration : null,
          }
        : {}),
      at: performance.now(),
      fulfilled: false,
      rejected: null,
    };
    audit.plays.push(item);
    if (!elements.has(this)) {
      elements.set(this, { last: item });
      for (const type of ['playing', 'ended', 'pause', 'error'])
        this.addEventListener(type, () => {
          const last = elements.get(this).last;
          const entry = {
            playId: last.id,
            src: this.currentSrc || this.src,
            volume: this.volume,
            muted: this.muted,
            at: performance.now(),
          };
          if (type === 'error')
            audit.errors.push({ ...entry, code: this.error?.code ?? null });
          else
            audit[
              { playing: 'playing', ended: 'ended', pause: 'pauses' }[type]
            ].push(entry);
        });
    } else elements.get(this).last = item;
    const result = Reflect.apply(originalPlay, this, args);
    void result.then(
      () => {
        item.fulfilled = true;
        if (mediaState) {
          item.readyState = this.readyState;
          item.duration = Number.isFinite(this.duration) ? this.duration : null;
        }
      },
      (error) => {
        item.rejected = String(error);
      },
    );
    return result;
  };
  if (window.AudioBufferSourceNode) {
    const originalStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      audit.bufferStarts++;
      return Reflect.apply(originalStart, this, args);
    };
  }
  function native() {
    if (audit.nativeInstalled || !window.chrome?.webview) return;
    const webview = window.chrome.webview;
    const original = webview.postMessage;
    const pending = new Map();
    try {
      webview.postMessage = function (message) {
        if (
          message?.method === 'audio.claim' ||
          message?.method === 'audio.connect'
        ) {
          const entry = {
            id: message.id,
            at: performance.now(),
            result: null,
            error: null,
          };
          if (message.method === 'audio.claim') {
            entry.key = message.params[0];
            audit.claims.push(entry);
          } else audit.connects.push(entry);
          pending.set(message.id, { method: message.method, entry });
        }
        return Reflect.apply(original, this, [message]);
      };
      webview.addEventListener('message', ({ data }) => {
        if (data?.type === 'changed' && data.channel === 'audio')
          audit.owner = data.value;
        const item = pending.get(data?.id);
        if (!item) return;
        item.entry.result = data.result ?? null;
        item.entry.error = data.error ?? null;
        if (item.method === 'audio.connect' && typeof data.result === 'boolean')
          audit.owner = data.result;
        pending.delete(data.id);
      });
      audit.nativeInstalled = webview.postMessage !== original;
    } catch (error) {
      audit.nativeErrors.push(String(error));
    }
  }
  native();
  document.addEventListener('DOMContentLoaded', native, { once: true });
}
