import { setup } from '../support/table-latency.mjs';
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
  for (const [mode, variable, repeat = 1] of [
    ['websocket', false],
    ['polling', false],
    ['polling', false, 2],
    ['polling', false, 3],
    ['websocket', true],
    ['polling', true],
  ]) {
    for (const grid of [false, true]) {
      const id = grid ? 'power-grid' : 'pokemon-encounters';
      const game = await import('../../../games/' + id + '/index.ts');
      const scene =
        (grid ? 'grid' : 'garden') +
        '-' +
        mode +
        (variable ? '-jitter' : '') +
        (repeat === 1 ? '' : '-' + repeat);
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
                repeat,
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
            // A pending long poll can start before the tap. Record only
            // method and relative times, including that request's reply.
            const polling = [];
            const observe = (phase, req) => {
              if (new URL(req.url()).pathname.startsWith('/socket.io/'))
                polling.push([
                  phase,
                  req.method(),
                  Math.round(performance.now() - now),
                ]);
            };
            const now = performance.now();
            if (mode === 'polling') {
              page.on('request', (req) => observe('send', req));
              page.on('response', (res) => observe('receive', res.request()));
            }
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
              ...(mode === 'polling' && { polling: polling.slice() }),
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
