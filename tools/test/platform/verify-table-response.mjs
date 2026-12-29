import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { checkTablePaint } from '../support/table-scene.mjs';
import { REGIONS } from '../../../games/power-grid/data/germany.ts';

const statistics = (values) => {
  const ordered = values.slice().sort((a, b) => a - b);
  const q = (p) =>
    Math.round(ordered[Math.ceil(ordered.length * p) - 1] * 10) / 10;
  assert(ordered.length && ordered.every(Number.isFinite));
  return { n: ordered.length, median: q(0.5), p95: q(0.95) };
};

// Delay real traffic on each leg, including the acknowledgement. No payload,
// credential, seat identifier or private card enters the report.
async function setup(client, mode) {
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
  await page.evaluate(() => {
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
          const scene = root.querySelector(
            '.kw-table[data-stage],.pk-meadow[data-garden]',
          );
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
  });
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
async function local(button) {
  await button.evaluate((node) => {
    node.addEventListener(
      'click',
      () => {
        const clicked = performance.now();
        node.dataset.localMs = '';
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            node.dataset.localMs = String(performance.now() - clicked);
          }),
        );
      },
      { once: true, capture: true },
    );
  });
  await button.tap();
  const seen = await button.evaluate(async (node) => {
    for (let i = 0; !node.dataset.localMs && i < 30; i++)
      await new Promise((r) => requestAnimationFrame(r));
    return {
      on: node.getAttribute('aria-pressed'),
      time: Number(node.dataset.localMs),
    };
  });
  assert(seen.time > 0);
  return seen;
}
await verifyTable('catalog', async (env) => {
  const metrics = (env.report.response = []);
  const jitter = [45, 180, 70, 245, 120, 55];
  for (const [mode, variable] of [
    ['websocket', false],
    ['polling', false],
    ['websocket', true],
    ['polling', true],
  ]) {
    for (const grid of [false, true]) {
      const id = grid ? 'power-grid' : 'pokemon-encounters';
      const game = await import('../../../games/' + id + '/index.ts');
      const scene =
        (grid ? 'grid' : 'garden') + '-' + mode + (variable ? '-jitter' : '');
      await withTable(
        env,
        {
          game,
          scene,
          seed: grid ? 43641 : 784,
          names: grid
            ? ['林溪', '青屿', '江岸']
            : ['杏子', '桃子', '青柠', '小栗', '向日葵', '橘子'],
        },
        async ({
          open,
          view,
          host,
          send,
          hostToken,
          tokens,
          submissions,
          service,
        }) => {
          if (host().paused) await send(hostToken, { type: 'resume' });
          const token = tokens.find(
            (t) =>
              view(t).self.seatId ===
              (grid ? host().gameView.actor : host().gameView.turnSeat),
          );
          assert(token);
          const client = await open('phone', token);
          const { page } = client,
            wire = await setup(client, mode);
          try {
            await checkTablePaint(page, id, 'phone');
            const option = grid
              ? view(token).actions.find((a) => a.type === 'select-regions')
              : null;
            const region = (r) =>
              page.getByRole('button', {
                name: REGIONS.find((x) => x.id === r).name,
                exact: true,
              });
            const target = grid
              ? region(option.regions[0])
              : page.locator('button.pk-slot[data-spot="1"]');
            const confirm = page.locator(
              grid
                ? '.kw-stage button[data-act="select-regions"]'
                : '.pk-controls button.pk-primary',
            );
            await target.waitFor();
            await page.evaluate(() => document.fonts.ready.then(() => true));
            for (const delay of variable ? [jitter] : [0, 90]) {
              wire.tune(delay);
              const start = submissions(),
                revision = host().revision;
              const reads = [],
                localMs = [];
              const state = () =>
                page.evaluate((n) => window.readTableProbe(n), host().revision);
              const initial = await state();
              for (let k = 0; k < 6; k++) {
                const tap = await local(target);
                assert.equal(tap.on, 'true');
                localMs.push(tap.time);
                if (grid) assert.equal((await local(target)).on, 'false');
                else
                  await page
                    .getByRole('button', { name: '取消', exact: true })
                    .tap();
              }
              assert.equal(submissions(), start);
              assert.equal(host().revision, revision);
              const picks = await state();
              for (let k = 0; k < 6; k++) {
                const when = performance.now();
                await send(hostToken, {
                  type: 'set-play-mode',
                  mode: k % 2 ? 'play' : 'test',
                });
                await page.waitForFunction(
                  (n) => !!window.readTableProbe(n).ms,
                  host().revision,
                );
                const row = await state();
                const elapsed = performance.now() - when;
                assert(
                  row.received &&
                    elapsed >=
                      (Array.isArray(delay) ? Math.min(...delay) : delay) - 3,
                );
                reads.push({ ...row, elapsed });
              }
              const end = await state();
              assert.equal(submissions(), start + 6);
              assert(wire.counts().down >= 6);
              // A cold decode can invalidate one frame. Room-only updates
              // have no reason to repaint the map after images are ready.
              if (grid) {
                assert(
                  end.paints - picks.paints <= 1,
                  'Unrelated broadcasts redrew the map',
                );
                assert(
                  picks.images - initial.images <= 24,
                  'Selections repeated terrain strips',
                );
              }
              metrics.push({
                id,
                mode,
                delay,
                local: statistics(localMs),
                render: statistics(reads.map((t) => t.ms)),
                dom: statistics(reads.map((t) => t.domMs)),
                total: statistics(reads.map((t) => t.elapsed)),
                backgroundPaints: end.paints - picks.paints,
                selectionImages: picks.images - initial.images,
              });
            }
            const minimumRoundTrip = variable ? 2 * Math.min(...jitter) : 180;
            wire.tune(variable ? jitter : 90);
            if (grid) for (const r of option.regions) await region(r).tap();
            else await target.tap();
            const previous = host().revision;
            const now = performance.now();
            await client.commit(confirm);
            assert.equal(host().revision, previous + 1);
            await page.waitForFunction(
              (n) => !!window.readTableProbe(n).ms,
              host().revision,
            );
            if (grid)
              await page.locator('.kw-table[data-stage=offer]').waitFor();
            else await page.locator('.pk-field .pk-front').first().waitFor();
            const actual = performance.now() - now;
            assert(actual >= minimumRoundTrip - 5);
            assert(wire.counts().up && wire.counts().down);
            const confirmed = await page.evaluate(
              (n) => window.readTableProbe(n),
              host().revision,
            );
            assert(
              confirmed.inputMs >= minimumRoundTrip - 15 &&
                confirmed.clickToFrame >= confirmed.inputMs,
            );
            const measures = service.syncDiagnostics().metrics;
            Object.assign(metrics.at(-1), {
              savedMs: Math.round(actual),
              clickToReceiveMs: Math.round(confirmed.inputMs),
              clickToFrameMs: Math.round(confirmed.clickToFrame),
              receiveToFrameMs: Math.round(confirmed.ms),
              requestToReplyMs: Math.round(
                measures.commandReply.samplesMs.at(-1),
              ),
              saveToBroadcastMs: Math.round(
                measures.saveToBroadcast.samplesMs.at(-1),
              ),
            });
            await client.capture('committed', (root) => ({
              width: root.clientWidth,
            }));
          } finally {
            wire.close();
            await page.close();
          }
        },
      );
    }
  }
});
