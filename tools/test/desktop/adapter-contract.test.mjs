import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Execute the actual injection scripts with only their transport replaced.
// No script in this test is taken from a remote page.
function inject(
  kind,
  {
    child = false,
    updates = false,
    pathname = '/host',
    hostname = '127.0.0.1',
    transportAvailable = true,
  } = {},
) {
  const listeners = {},
    sent = [],
    timers = new Map();
  const location = {
    protocol: 'http:',
    hostname,
    pathname,
  };
  const window = {
    devicePixelRatio: 2,
    matchMedia(query) {
      return {
        addEventListener(name, fn, options) {
          assert.equal(name, 'change');
          assert.equal(options.once, true);
          listeners[query] = fn;
        },
      };
    },
    addEventListener(name, fn) {
      listeners[name] = fn;
    },
  };
  window.top = child ? {} : window;
  const webkit = kind === 'WKWebView';
  const winforms = kind === 'WinForms';
  const transport = {
    addEventListener(name, fn) {
      listeners[name] = fn;
    },
    postMessage(data) {
      const frame = winforms ? data : JSON.parse(data);
      const item = { frame };
      sent.push(item);
      if (webkit)
        return new Promise((resolve, reject) =>
          Object.assign(item, { resolve, reject }),
        );
    },
  };
  if (transportAvailable && webkit)
    window.webkit = { messageHandlers: { tablemaxDesktop: transport } };
  else if (transportAvailable) window.chrome = { webview: transport };
  const file = winforms
    ? 'apps/desktop/native/Bridge.js'
    : 'apps/desktop/tauri-prototype/src/bridge.js';
  let timer = 0;
  runInNewContext(readFileSync(file, 'utf8'), {
    window,
    location,
    requestAnimationFrame(fn) {
      listeners.paint = fn;
    },
    __WINDOW_ID__: 1,
    __MANAGED__: true,
    __TESTING__: false,
    __UPDATE_ALLOWED__: updates,
    setTimeout(fn) {
      timers.set(++timer, fn);
      return timer;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
  });
  function reply(item, result, error) {
    if (webkit)
      return error
        ? item.reject(Error(error))
        : item.resolve(JSON.stringify(result));
    listeners.message({
      data: { id: item.frame.id, channel: item.frame.channel, result, error },
    });
  }
  return { window, location, timers, listeners, sent, reply };
}

for (const kind of ['WinForms', 'WebView2', 'WKWebView']) {
  test(
    kind + ' exposes only approved channels and preserves request semantics',
    async () => {
      const { window: w, reply, sent, timers, listeners } = inject(kind);
      for (const opts of [
        { hostname: 'example.invalid' },
        { pathname: '/public' },
        { pathname: '/player' },
        { transportAvailable: false },
      ]) {
        const untrusted = inject(kind, opts).window;
        for (const k of [
          'tablemaxJoinAction',
          'tablemaxDisplay',
          'tablemaxUpdate',
          'tablemaxAudio',
          'tablemaxWindow',
        ])
          assert.equal(untrusted[k], undefined);
      }
      assert.equal(
        w.tablemaxJoinAction,
        kind === 'WinForms' ? 'open-current' : 'copy-current',
      );
      assert.equal(
        inject(kind, { child: true }).window.tablemaxJoinAction,
        undefined,
      );
      assert.equal(
        inject(kind, { child: true }).window.tablemaxDisplay,
        undefined,
      );
      assert.equal(w.tablemaxUpdate, undefined);
      assert.equal(
        Boolean(inject(kind, { updates: true }).window.tablemaxUpdate),
        kind === 'WinForms',
      );
      const state = { resolution: 'auto', interfaceScale: 125 };
      const changed = [];
      const off = w.tablemaxDisplay.subscribe((v) =>
        changed.push(v.interfaceScale),
      );
      const first = w.tablemaxDisplay.read();
      const second = w.tablemaxDisplay.update(state);
      assert.deepEqual(
        sent.map((x) => x.frame.method),
        ['display.read', 'display.update'],
      );
      assert.deepEqual({ ...sent[1].frame.params[0] }, state);
      reply(sent[1], state);
      reply(sent[0], { interfaceScale: 100 });
      assert.equal((await first).interfaceScale, 100);
      assert.equal((await second).interfaceScale, 125);
      const publish = () =>
        listeners.message?.({
          data: { type: 'changed', channel: 'display', value: state },
        });
      if (kind === 'WinForms') publish();
      off();
      publish();
      reply(sent[1], state);
      assert.deepEqual(changed, [125]);
      const failed = w.tablemaxWindow.read();
      reply(sent.at(-1), null, 'denied');
      await assert.rejects(failed);
      for (const [channel, prefix] of [
        ['tablemaxAudio', 'audio'],
        ['tablemaxInteractionAudio', 'interaction-audio'],
      ]) {
        const claim = w[channel].claimEvent('saved:1');
        assert.equal(sent.at(-1).frame.method, prefix + '.claim');
        reply(sent.at(-1), true);
        assert.equal(await claim, true);
      }
      const late = w.tablemaxDisplay.read();
      assert.equal(timers.size, 1);
      for (const timeout of [...timers.values()]) timeout();
      reply(sent.at(-1), state);
      await assert.rejects(late, /超时/);
    },
  );
  test(kind + ' ignores replies after navigation and page hide', async () => {
    const {
      window: w,
      location,
      sent,
      listeners,
      reply,
      timers,
    } = inject(kind);
    const first = w.tablemaxWindow.read();
    location.pathname = '/player';
    await assert.rejects(w.tablemaxDisplay.read(), /不可用/);
    assert.equal(sent.length, 1);
    reply(sent[0], { fullscreen: true });
    await assert.rejects(first, /切换/);
    location.pathname = '/host';
    const second = w.tablemaxAudio.connect();
    listeners.pagehide();
    await assert.rejects(w.tablemaxWindow.read(), /不可用/);
    reply(sent[1], true);
    await assert.rejects(second, /关闭/);
    assert.equal(timers.size, 0);
  });
}

test('WKWebView refreshes display and window once per frame and re-arms Retina changes', () => {
  const { window, listeners, sent } = inject('WKWebView');
  listeners.focus();
  const pending = listeners.paint;
  listeners.pageshow();
  window.devicePixelRatio = 1;
  listeners['(resolution: 2dppx)']();
  assert.equal(listeners.paint, pending);
  pending();
  assert.deepEqual(
    sent.map((x) => x.frame.method),
    ['display.read', 'window.read'],
  );
  listeners['(resolution: 1dppx)']();
  assert.notEqual(listeners.paint, pending);
  listeners.paint();
  assert.equal(sent.length, 4);
  assert.equal(inject('WebView2').listeners.focus, undefined);
});

test('legacy desktop type entries still expose the complete portable contracts', async () => {
  const { default: ts } = await import('typescript');
  const names = ['audio', 'display', 'update'];
  const entries = names.map((name) => 'apps/desktop/src/' + name + '-types.ts');
  const compiler = ts.createProgram(entries, {
    noLib: true,
    types: [],
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    module: ts.ModuleKind.ESNext,
  });
  const checker = compiler.getTypeChecker();
  const exported = (file) => {
    const source = compiler.getSourceFile(file);
    assert(source, 'Missing ' + file);
    return checker
      .getExportsOfModule(checker.getSymbolAtLocation(source))
      .map((s) => s.name)
      .sort();
  };
  for (const [i, name] of names.entries()) {
    const contract = exported(
      'apps/desktop/adapters/contracts/' + name + '.ts',
    );
    assert(contract.length);
    assert.deepEqual(exported(entries[i]), contract);
  }
});
