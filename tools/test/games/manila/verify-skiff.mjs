import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { seed, sequence, names, voyageGame } from './voyage-fixture.mjs';
import { mountSkiffs } from '../../../../games/manila/study/skiff.mjs';

const diceSeed = 176592;
const root = (client) => client.frame.locator('.mn-screen');
async function settle(client, frames = 3) {
  await root(client).evaluate(async (_, n) => {
    for (let i = 0; i < n; i++)
      await new Promise((r) => requestAnimationFrame(r));
  }, frames);
}
function snapshot(el) {
  const lanes = [...el.querySelectorAll('.mn-lane')];
  const bodies = lanes.map((lane) => {
    const canvas = lane.querySelector('.mn-study-boat');
    const boat = lane.querySelector('.mn-boat');
    const picture = boat.querySelector('picture');
    const b = boat.getBoundingClientRect();
    let pixels = 0;
    if (canvas) {
      const gl = canvas.getContext('webgl2');
      const bytes = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(
        0,
        0,
        canvas.width,
        canvas.height,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        bytes,
      );
      for (let i = 3; i < bytes.length; i += 4) if (bytes[i]) pixels++;
    }
    return {
      id: lane.dataset.mnCargo,
      x: b.x,
      y: b.y,
      position: boat.dataset.mnSavedCell,
      destination: boat.dataset.mnDestination,
      pixels,
      projection: canvas?.measureHull?.(),
      rendered: canvas?.getBoundingClientRect().toJSON(),
      visible: getComputedStyle(picture).visibility === 'visible',
    };
  });
  return { bodies, render: el.querySelector('.mn-screen').skiffTrial?.stats };
}
async function sample(client) {
  await root(client).evaluate((el) => {
    const delta = [];
    let last, start, id;
    const tick = (now) => {
      start ??= now;
      if (last) delta.push(now - last);
      last = now;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    el.stopTiming = () => {
      cancelAnimationFrame(id);
      let consecutiveMs = 0,
        longestMs = 0;
      for (const interval of delta) {
        consecutiveMs = interval > 1000 / 30 ? consecutiveMs + interval : 0;
        longestMs = Math.max(longestMs, consecutiveMs);
      }
      delta.sort((a, b) => a - b);
      return {
        frames: delta.length,
        ms: last - start,
        p50: delta[Math.ceil(delta.length * 0.5) - 1],
        p95: delta[Math.ceil(delta.length * 0.95) - 1],
        max: delta.at(-1),
        longestMs,
        stats: el.skiffTrial?.stats,
      };
    };
  });
}
const restore = (client) => root(client).evaluate((el) => el.skiffTrial.stop());

await verifyTable(
  'manila',
  async (env) => {
    const { report } = env;
    const scene = 'depth';
    report.recipe = { seed, diceSeed, sequence, scene };
    report.prototypeBytes = (await stat('games/manila/study/skiff.mjs')).size;
    await withTable(
      { ...env, matrix: true },
      { game: voyageGame(diceSeed), scene, seed, names },
      async ({
        open,
        send,
        view,
        tokens,
        act,
        hostToken,
        host,
        committed,
        submissions,
      }) => {
        if (host().paused) await send(hostToken, { type: 'resume' });
        const actor = () => tokens.find((t) => view(t).actions.length);
        const choose = async (predicate) => {
          const user = actor(),
            a = view(user).actions.find(predicate);
          assert(a);
          await act(user, a);
        };
        await choose((a) => a.type === 'bid' && a.amount === 1);
        while (host().gameView.phase === 'auction')
          await choose((a) => a.type === 'pass');
        await choose((a) => a.type === 'skip-share');
        await choose(
          (a) =>
            a.type === 'setup' &&
            a.cargos.join() === 'silk,jade,ginseng' &&
            a.positions.join() === '5,3,1',
        );
        for (const id of sequence)
          await choose((a) => a.type === 'place' && a.space === id);
        assert.equal(actor(), tokens[4]);
        const hostB = await open('host'),
          hostC = await open('host'),
          desktop = await open('desktop', tokens[4]),
          phone = await open('phone', tokens[1]);
        const clients = [hostB, hostC, desktop, phone];
        for (const c of clients) {
          await root(c)
            .locator('.mn-lane .mn-model picture img')
            .first()
            .waitFor();
          await c.page.emulateMedia({ reducedMotion: 'no-preference' });
        }
        const count = submissions();
        const readyTime = async (client) =>
          root(client).evaluate((el) => {
            const live = el.querySelector('.mn-skiff-inspect');
            const b = live?.getBoundingClientRect();
            return {
              navigationMs: performance.now(),
              operable: !!(
                b &&
                live.contains(
                  document.elementFromPoint(
                    b.left + b.width / 2,
                    b.top + b.height / 2,
                  ),
                )
              ),
            };
          });
        // Same context and service, same room, no fixture or assembly change.
        const navigation = async (client) => {
          await client.page.reload();
          await client.sync();
          await root(client).locator('.mn-skiff-inspect').first().waitFor();
          return readyTime(client);
        };
        const cdp = await hostC.page.context().newCDPSession(hostC.page);
        await cdp.send('Network.enable');
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
        const cold = await navigation(hostC);
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
        await navigation(hostC);
        const warm = await navigation(hostC);
        assert(cold.operable && warm.operable);
        report.navigation = {
          cold,
          warm,
          scope:
            'Headless isolated Edge navigation to a mounted, clickable hull; cold bypasses HTTP cache, warm follows a priming reload.',
        };
        const memory = [];
        const usage = async (phase) =>
          memory.push({
            phase,
            bytes: (await cdp.send('Runtime.getHeapUsage')).usedSize,
          });
        await usage('before-mesh');
        await desktop.frame
          .locator('[data-mn-space="cargo-ginseng-1"] button.mn-space--legal')
          .click();
        const draft = desktop.frame.locator('.mn-confirm-description');
        const before = await draft.innerText();
        assert.match(before, /人参船2号位/);
        const unavailable = await root(desktop).evaluate(mountSkiffs, {
          noDevice: true,
        });
        assert.equal(unavailable.skipped, 3);
        report.unavailable = unavailable;
        const loadFailure = await root(desktop).evaluate(mountSkiffs, {
          failLoad: true,
        });
        assert.equal(loadFailure.ready, 0);
        assert.match(loadFailure.error, /load failed/);
        assert.equal(
          await root(desktop).locator('canvas.mn-study-boat').count(),
          0,
        );
        assert.equal(await draft.innerText(), before);
        report.failedLoad = { fallback: true, draft: true };
        const compare = async (client) => {
          const original = await client.capture('layered', snapshot);
          const ready = await root(client).evaluate(mountSkiffs, {});
          assert.equal(ready.ready, 3, JSON.stringify(ready));
          await settle(client);
          const mesh = await client.capture('mesh', snapshot);
          const logical = (s) =>
            s.bodies.map(({ id, x, y, position, destination }) => [
              id,
              x,
              y,
              position,
              destination,
            ]);
          assert.deepEqual(logical(original), logical(mesh));
          assert(mesh.bodies.every((b) => b.pixels > 100 && !b.visible));
          for (const { projection, rendered: r, id } of mesh.bodies) {
            const { center, bow, cleat } = projection;
            for (const p of [center, bow, cleat])
              assert(
                p.x >= r.x - 1 &&
                  p.y >= r.y - 1 &&
                  p.x <= r.right + 1 &&
                  p.y <= r.bottom + 1,
                id,
              );
            assert(
              Math.hypot(
                center.x - (r.x + r.width / 2),
                center.y - (r.y + r.height / 2),
              ) < 0.5,
              id,
            );
            assert(
              r.height > r.width
                ? bow.y < center.y && cleat.y > center.y
                : bow.x > center.x && cleat.x < center.x,
              id,
            );
          }
          const idle = mesh.render.draws;
          await settle(client, 12);
          assert.equal(
            await root(client).evaluate((el) => el.skiffTrial.stats.draws),
            idle,
          );
        };
        for (const client of [hostC, desktop, phone]) await compare(client);
        await usage('mesh-ready');
        const previous = await root(hostC).evaluate(
          (el) => el.skiffTrial.stats.draws,
        );
        const idleStart = performance.now();
        await hostC.page.waitForTimeout(1500);
        const quiet = await root(hostC).evaluate(
          (el) => el.skiffTrial.stats.draws,
        );
        assert.equal(previous, quiet);
        report.idle = {
          ms: performance.now() - idleStart,
          extraFrames: quiet - previous,
        };
        await root(hostC).evaluate((el) => {
          el.visibility = [];
          for (const event of ['freeze', 'resume'])
            document.addEventListener(event, () => el.visibility.push(event));
          document.addEventListener('visibilitychange', () =>
            el.visibility.push(document.visibilityState),
          );
        });
        const away = new URL('/__skiff_history', hostC.page.url()).href;
        await hostC.page.route(away, (route) =>
          route.fulfill({
            body: '<!doctype html><title>Back soon</title>',
            contentType: 'text/html',
          }),
        );
        await hostC.page.goto(away);
        await hostC.page.goBack({ waitUntil: 'commit', timeout: 8000 });
        await hostC.page.bringToFront();
        await hostC.sync();
        await settle(hostC);
        const resumed = await hostC.capture('resumed', snapshot);
        report.background = await root(hostC).evaluate((el) => el.visibility);
        assert(
          report.background?.includes('freeze') &&
            report.background?.includes('resume'),
          'Expected a cached page after returning: ' +
            JSON.stringify(report.background),
        );
        assert(resumed.bodies.every((b) => b.pixels > 100 && !b.visible));
        assert.equal(submissions(), count);
        await root(desktop).evaluate((el) => {
          for (const c of el.querySelectorAll('canvas.mn-study-boat'))
            c.getContext('webgl2')
              .getExtension('WEBGL_lose_context')
              .loseContext();
        });
        await desktop.frame
          .locator('.mn-study-boat')
          .first()
          .waitFor({ state: 'detached' });
        const fallback = await desktop.capture('fallback', snapshot);
        assert.equal(fallback.render.lost, 3);
        assert(fallback.bodies.every((b) => b.visible && !b.pixels));
        assert.equal(await draft.innerText(), before);
        assert.equal(submissions(), count);
        report.before = committed().boats.map((b) => [b.cargo, b.position]);
        await Promise.all([hostB, hostC, phone].map(sample));
        await desktop.frame
          .getByRole('button', { name: '确认派遣', exact: true })
          .click();
        await Promise.all(clients.map((c) => c.sync()));
        await hostC.frame
          .locator('.mn-model[data-voyaging=true]')
          .first()
          .waitFor();
        await usage('in-motion');
        await hostC.frame
          .locator('.mn-model[data-voyaging=true]')
          .first()
          .waitFor({ state: 'detached' });
        await settle(hostC, 4);
        report.motion = await Promise.all(
          [hostB, hostC, phone].map((c) =>
            root(c).evaluate((el) => el.stopTiming()),
          ),
        );
        assert(report.motion.every((r) => r.frames > 2 && r.p95 > 0));
        assert(report.motion[1].stats.draws > 9);
        await usage('arrival');
        report.heap = {
          samples: memory,
          peakSampleBytes: Math.max(...memory.map((v) => v.bytes)),
          scope:
            'Renderer JS heap samples; excludes GPU, native and unsampled intervals.',
        };
        await cdp.detach();
        const b = await hostB.capture('layered-arrival', snapshot);
        const c = await hostC.capture('mesh-arrival', snapshot);
        assert(c.bodies.every((v) => v.pixels > 100));
        assert.deepEqual(
          b.bodies.map((v) => [v.id, v.x, v.y, v.position, v.destination]),
          c.bodies.map((v) => [v.id, v.x, v.y, v.position, v.destination]),
        );
        await phone.capture('mesh-arrival', snapshot);
        await restore(phone);
        assert.equal(submissions(), count + 1);
        report.after = committed().boats.map((b) => [
          b.cargo,
          b.position,
          b.destination,
        ]);
        assert.equal(committed().movement, 2);
        // Consecutive legal actions do not wait for the graphics clock.
        const rapidStart = performance.now(),
          revision = host().revision;
        for (
          let turn = 0;
          host().gameView.movement === 2 && turn < 16;
          turn++
        ) {
          const visible = view(actor()).actions;
          const selected =
            visible.find((a) => a.type === 'board' && a.cargo === null) ??
            visible.find(
              (a) => a.type === 'place' && !a.space.startsWith('pilot'),
            ) ??
            visible.find((a) => a.type === 'pilot' && !a.moves.length) ??
            visible.find((a) => a.type === 'mortgage');
          assert(
            selected,
            'No legal continuation during rapid sailing: ' +
              host().gameView.phase,
          );
          await act(actor(), selected);
        }
        const elapsed = performance.now() - rapidStart;
        assert.equal(committed().movement, 3);
        await Promise.all([hostB.sync(), hostC.sync()]);
        await settle(hostC, 4);
        await hostC.frame
          .locator('.mn-model[data-voyaging=true]')
          .first()
          .waitFor({ state: 'detached' });
        const last = await hostC.capture('mesh-third', snapshot);
        const actual = await hostB.capture('layered-third', snapshot);
        const facts = (s) =>
          s.bodies.map((b) => [b.id, b.position, b.destination]);
        assert.deepEqual(facts(last), facts(actual));
        assert.deepEqual(
          facts(last),
          committed().boats.map((b) => [
            b.cargo,
            String(b.position),
            b.destination,
          ]),
        );
        report.rapid = {
          elapsed,
          actions: host().revision - revision,
          terminal: facts(last),
        };
        await restore(hostC);
        assert(
          report.background.includes('freeze') &&
            report.background.includes('resume'),
          JSON.stringify(report.background),
        );
      },
    );
  },
  undefined,
  { historyCache: true },
);
