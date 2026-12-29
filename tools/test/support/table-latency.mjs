import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';

// Delay real traffic on each leg, including the acknowledgement. No payload,
// credential, seat identifier or private card enters the report.
export async function setup(
  client,
  mode,
  selector = '.kw-table[data-stage],.pk-meadow[data-garden]',
) {
  const { page } = client,
    origin = new URL(page.url()).origin;
  let delay = 0,
    closed = false,
    up = 0,
    down = 0;
  const inTransit = new Set();
  let sample = 0;
  const deadline = { up: 0, down: 0 };
  // Vary latency deterministically without simulating out-of-order TCP.
  function latency(dir) {
    if (!Array.isArray(delay)) return delay;
    const now = performance.now();
    deadline[dir] = Math.max(
      deadline[dir] + 1,
      now + delay[sample++ % delay.length],
    );
    return Math.ceil(deadline[dir] - now);
  }
  await page.routeWebSocket('**/socket.io/**', (route) => {
    assert.equal(new URL(route.url()).host, new URL(origin).host);
    if (mode === 'polling') {
      void route.close();
      return;
    }
    const peer = route.connectToServer();
    const pass = (socket, body, dir) => {
      const deliver = () => {
        if (closed) return;
        if (dir === 'up') up++;
        else down++;
        socket.send(body);
      };
      if (!delay) return deliver();
      const id = setTimeout(() => {
        inTransit.delete(id);
        deliver();
      }, latency(dir));
      inTransit.add(id);
    };
    route.onMessage((body) => pass(peer, body, 'up'));
    peer.onMessage((body) => pass(route, body, 'down'));
  });
  await page.route('**/socket.io/**', async (route) => {
    assert.equal(new URL(route.request().url()).origin, origin);
    if (mode !== 'polling') return route.continue();
    if (delay) await wait(latency('up'));
    if (closed) return;
    up++;
    try {
      const response = await route.fetch({ maxRedirects: 0, timeout: 40000 });
      if (delay) await wait(latency('down'));
      if (!closed) {
        down++;
        await route.fulfill({ response });
      }
    } catch (e) {
      if (!closed && !page.isClosed()) throw e;
    }
  });
  await page.reload();
  await client.sync();
  if (mode === 'websocket')
    await page.waitForFunction(() =>
      window
        .__tablemaxReadRoomSyncDiagnostics()
        .some((e) => e.phase === 'connection' && e.kind === 'confirmed'),
    );
  // The engine negotiates its upgrade after its initial HTTP handshake.
  for (let i = 0; i < 70 && (!up || !down); i++) await wait(50);
  assert(up && down, mode + ' handshake');
  await page.evaluate((selector) => {
    let paints = 0,
      images = 0;
    const ctx = CanvasRenderingContext2D.prototype;
    for (const key of ['clearRect', 'drawImage']) {
      const method = ctx[key];
      ctx[key] = function (...args) {
        if (this.canvas.closest?.('.kw-geography')) {
          if (key === 'clearRect') paints++;
          else images++;
        }
        return method.call(this, ...args);
      };
    }
    const seen = new Map();
    let clicked;
    window.addEventListener(
      'click',
      () => {
        clicked = performance.now();
      },
      true,
    );
    const root = document.querySelector('.room-root');
    new MutationObserver(() => {
      const revision = Number(root.dataset.roomRevision);
      const receipt = window
        .__tablemaxReadRoomSyncDiagnostics()
        .filter((e) => e.phase === 'receive')
        .at(-1);
      const arrived = performance.now();
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const scene = root.querySelector(selector);
          if (
            scene?.getBoundingClientRect().width > 100 &&
            (!scene.dataset.revision ||
              Number(scene.dataset.revision) === revision)
          ) {
            seen.set(revision, {
              ms: performance.now() - (receipt?.at ?? arrived),
              domMs: arrived - (receipt?.at ?? arrived),
              received: !!receipt,
              inputMs:
                clicked !== undefined && receipt
                  ? receipt.at - clicked
                  : undefined,
              clickToFrame:
                clicked !== undefined ? performance.now() - clicked : undefined,
            });
          }
        }),
      );
    }).observe(root, {
      attributes: true,
      attributeFilter: ['data-room-revision'],
    });
    window.readTableProbe = (revision) => ({
      paints,
      images,
      ...seen.get(revision),
    });
  }, selector);
  return {
    tune(ms) {
      delay = ms;
      sample = 0;
      up = down = 0;
    },
    counts() {
      return { up, down };
    },
    close() {
      closed = true;
      for (const id of inTransit) clearTimeout(id);
    },
  };
}
