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
      delta.sort((a, b) => a - b);
      return {
        frames: delta.length,
        ms: last - start,
        p50: delta[Math.ceil(delta.length * 0.5) - 1],
        p95: delta[Math.ceil(delta.length * 0.95) - 1],
        max: delta.at(-1),
        stats: el.skiffTrial?.stats,
      };
    };
  });
}
const restore = (client) => root(client).evaluate((el) => el.skiffTrial.stop());

await verifyTable('manila', async (env) => {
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
        const idle = mesh.render.draws;
        await settle(client, 12);
        assert.equal(
          await root(client).evaluate((el) => el.skiffTrial.stats.draws),
          idle,
        );
      };
      for (const client of [hostC, desktop, phone]) await compare(client);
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
      const b = await hostB.capture('layered-arrival', snapshot);
      const c = await hostC.capture('mesh-arrival', snapshot);
      assert(c.bodies.every((v) => v.pixels > 100));
      assert.deepEqual(
        b.bodies.map((v) => [v.id, v.x, v.y, v.position, v.destination]),
        c.bodies.map((v) => [v.id, v.x, v.y, v.position, v.destination]),
      );
      await phone.capture('mesh-arrival', snapshot);
      await Promise.all([hostC, phone].map(restore));
      assert.equal(submissions(), count + 1);
      report.after = committed().boats.map((b) => [
        b.cargo,
        b.position,
        b.destination,
      ]);
      assert.equal(committed().movement, 2);
    },
  );
});
