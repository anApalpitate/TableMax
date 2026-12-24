import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { rules, bot } from '../../../../games/power-grid/index.ts';
import { denseBuilding } from '../../../../games/power-grid/bot/test-fixtures.ts';
import {
  withTable,
  verifyTable,
  checkPhoneRotation,
} from '../../support/source-table.mjs';

const scene = 'construction';
const names = ['晓峰', '北海电力', '莱茵', '小林', '江南', '小宇'];
function measure(root) {
  const win = root.ownerDocument.defaultView;
  const rect = (el) => {
    if (!el) return null;
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x, y, width, height };
  };
  const map = [...root.querySelectorAll('svg.pg-map')].find(
    (el) => el.getBoundingClientRect().width,
  );
  const price = root.querySelector('.pg-build-price')?.textContent;
  const submit = root.querySelector('.pg-build-preview .pg-primary');
  return {
    width: win.innerWidth,
    height: win.innerHeight,
    overflow: root.ownerDocument.documentElement.scrollWidth - win.innerWidth,
    map: rect(map?.parentElement),
    options: map?.querySelectorAll('[data-buildable]').length ?? 0,
    charges: map?.querySelectorAll('[data-charge]').length ?? 0,
    price,
    submit: rect(submit),
    enabled: submit && !submit.disabled,
  };
}
async function watch({ frame }) {
  await frame.locator('.pg-screen').first().waitFor();
  await frame.locator('.room-root').evaluate((el) => {
    const events = (el.published = []);
    const listener = new MutationObserver((records) => {
      for (const record of records)
        for (const entry of record.addedNodes) {
          if (entry.nodeType === 1 && entry.dataset?.powerGridTheme)
            events.push(entry.dataset.powerGridTheme);
        }
    });
    listener.observe(el, { childList: true, subtree: true });
  });
}
const observed = (client) =>
  client.frame.locator('.room-root').evaluate((el) => el.published);
async function targetPoint(client, id) {
  const target = client.frame.locator(
    '.pg-map-panel:visible [data-city="' + id + '"] .pg-map-city-frame',
  );
  await target.waitFor();
  const box = await target.boundingBox();
  assert(box);
  const point = [box.x + box.width / 2, box.y + box.height / 2];
  const visible = await target.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return el.ownerDocument
      .elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
      ?.closest('[data-city]')
      ?.getAttribute('data-city');
  });
  assert.equal(visible, id, 'City center really receives the pointer');
  return point;
}
await verifyTable('power-grid', async (env) => {
  // Rebind only the six anonymous seat IDs to the service's fresh local seats.
  // The active player still receives just the server-generated RoomView.
  const labels = names.map((_, i) => 'fixture-seat-' + i);
  const fixture = await denseBuilding(labels, bot);
  const { target } = fixture;
  assert.deepEqual(target, {
    cityId: 'koln',
    cost: 19,
    buildingCost: 15,
    connectionCost: 4,
    path: ['dusseldorf', 'koln'],
  });
  const game = {
    bot,
    rules: {
      ...rules,
      initialize: ({ seats }) => {
        const raw = JSON.stringify(fixture.state).replace(
          /fixture-seat-([0-5])/g,
          (_, index) => seats[index],
        );
        return rules.validateState(JSON.parse(raw), seats);
      },
    },
  };
  const matrix = {
    checks: [{ kind: 'rotation', width: 844, height: 390 }],
    rows: [],
  };
  const checks = (env.report.checks = {});
  await withTable(
    { ...env, matrix },
    { game, scene, seed: 728, names },
    async ({
      open,
      view,
      host,
      hostToken,
      tokens,
      send,
      act,
      submissions,
      committed,
      retryLast,
    }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const owner = tokens[0],
        seat = view(owner).self.seatId;
      const current = () => view(owner).gameView;
      const before = committed();
      assert.equal(before.round, 8);
      assert.equal(
        Object.values(before.players).reduce(
          (total, p) => total + p.cities.length,
          0,
        ),
        31,
      );
      assert.equal(current().self.cash, 19);
      const privateViews = () => {
        for (const token of [hostToken, ...tokens]) {
          const room = view(token);
          for (const [id, p] of Object.entries(room.gameView.players))
            if (id !== room.self.seatId) assert.equal(p.cash, null);
          if (token === hostToken) assert.equal(room.gameView.self, null);
          if (room.self.seatId !== room.gameView.actor)
            assert.deepEqual(room.actions, []);
        }
      };
      privateViews();
      const phone = await open('phone', owner),
        admin = await open('host'),
        other = await open('desktop', tokens[1]);
      const clients = [admin, phone, other];
      await Promise.all(clients.map(watch));
      const sync = async () => Promise.all(clients.map((c) => c.sync()));
      const shot = async (c, label) => {
        const stats = await c.capture(label, measure);
        assert(stats.overflow <= 1, 'Horizontal page overflow');
        return stats;
      };
      for (const client of [other, admin]) {
        assert.equal(
          await client.frame
            .locator('[data-buildable],.pg-build-controls,[data-charge]')
            .count(),
          0,
        );
        if (client === admin)
          assert.equal(
            await client.frame.locator('[data-company-cash],.pg-cash').count(),
            0,
          );
      }
      checks.privacy = { activeSeats: 1, observerSeats: 5, publicCash: 0 };
      const start = host().revision;
      const initialCommands = submissions();
      const attempts = () => submissions() - initialCommands;
      const first = await shot(phone, 'ready');
      assert.equal(first.options, 2);
      const sound = await beginPlaybackSample(admin);
      const stops = await Promise.all(clients.map(beginFrameSample));
      const cities = phone.frame.locator('.pg-build-controls select');
      const available = await cities
        .locator('optgroup[label="可建"] option')
        .evaluateAll((options) => options.map((o) => o.value));
      assert.deepEqual(
        available,
        current()
          .buildOptions.filter((o) => o.cost <= current().self.cash)
          .map((o) => o.cityId),
      );
      assert.equal(available.length, 2);
      const checkBill = async (c, city, label) => {
        const quote = current().buildOptions.find((o) => o.cityId === city);
        const inspect = c.frame.locator('.pg-route-open');
        const rect = await inspect.boundingBox();
        assert(rect.width >= 44 && rect.height >= 44);
        if (c === phone) await inspect.tap();
        else await inspect.click();
        const dialog = c.frame.locator('.pg-connection-bill');
        await dialog.waitFor();
        const legs = await dialog
          .locator('[data-segment-cost]')
          .evaluateAll((nodes) =>
            nodes.map((n) => Number(n.dataset.segmentCost)),
          );
        assert.equal(legs.length, quote.path.length - 1);
        assert.equal(
          legs.reduce((sum, price) => sum + price, 0),
          quote.connectionCost,
        );
        assert.deepEqual(
          await dialog.locator('dd').allTextContents(),
          [quote.connectionCost, quote.buildingCost, quote.cost].map(
            (cost) => cost + ' 电币',
          ),
        );
        await shot(c, label);
        await c.page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'detached' });
        assert.equal(
          await c.frame.locator('.pg-build-controls select').inputValue(),
          city,
        );
        assert(
          await inspect.evaluate((node) => node === document.activeElement),
        );
        return legs;
      };
      await cities.selectOption('flensburg');
      const distance = phone.frame
        .locator('.pg-route-open bdi')
        .filter({ hasText: '7 段' });
      assert.equal(await distance.count(), 1);
      const textBoxes = await distance.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return Array.from(range.getClientRects(), (r) => ({
          top: r.top,
          bottom: r.bottom,
          left: r.left,
          right: r.right,
        }));
      });
      // Chromium may use separate fallback fonts and line boxes for the
      // number and Chinese unit. Check that all the ink shares one line.
      assert(
        textBoxes.length > 0 &&
          Math.max(...textBoxes.map((r) => r.top)) <
            Math.min(...textBoxes.map((r) => r.bottom)),
      );
      const badge = await distance.boundingBox();
      assert(badge.height < 30 && badge.width >= 24);
      checks.segmentLabel = { textBoxes, badge };
      await shot(phone, 'over-budget');
      const tooFar = await checkBill(phone, 'flensburg', 'route');
      assert.equal(tooFar.length, 7);
      assert(
        await phone.frame.locator('.pg-build-preview .pg-primary').isDisabled(),
      );
      await cities.selectOption('frankfurt-main');
      const free = await checkBill(phone, 'frankfurt-main', 'free');
      assert.deepEqual(free, [0]);
      await phone.frame.getByRole('button', { name: '取消选城' }).tap();
      assert.equal(attempts(), 0);
      assert.equal(host().revision, start);
      assert.deepEqual(await sound(), []);
      checks.breakdown = { available, tooFar, free };
      await phone.page.touchscreen.tap(...(await targetPoint(phone, 'koln')));
      const price = phone.frame.locator('.pg-build-price');
      await price.waitFor();
      assert.equal(await price.textContent(), '总价 19 电币');
      assert.equal((await shot(phone, 'select')).charges, 1);
      assert.deepEqual(await checkBill(phone, 'koln', 'bill'), [4]);
      checks.rotation = await checkPhoneRotation(
        { matrix },
        scene,
        phone,
        submissions,
        () => phone.frame.locator('.pg-build-controls select').inputValue(),
      );
      const primary = phone.frame.locator('.pg-build-preview .pg-primary');
      assert.equal(attempts(), 0);
      const disk = new DatabaseSync(join(env.work, scene, 'room.sqlite'));
      try {
        disk.exec(
          "CREATE TRIGGER reject_grid BEFORE UPDATE OF data ON saves BEGIN SELECT RAISE(ABORT,'fixture write rejection'); END",
        );
        await primary.tap();
        await phone.frame.getByText(/操作未确认保存/).waitFor();
        await phone.frame
          .getByRole('button', { name: '重试建设 科隆' })
          .waitFor();
        await sync();
        assert.equal(attempts(), 1);
        assert.equal(host().revision, start);
        assert.deepEqual(committed(), before);
        assert.equal(current().self.cash, 19);
        assert.equal((await shot(phone, 'rejected')).charges, 1);
        for (const c of clients) assert.deepEqual(await observed(c), []);
        assert.deepEqual(await sound(), []);
        checks.rejected = {
          revision: start,
          attempts: attempts(),
          successEffects: 0,
          databaseUnchanged: true,
        };
        disk.exec('DROP TRIGGER reject_grid');
      } finally {
        disk.close();
      }
      await primary.tap();
      await phone.frame
        .locator('.room-root[data-room-revision="' + (start + 1) + '"]')
        .waitFor();
      await sync();
      await retryLast(owner, { type: 'build', cityId: 'koln' });
      assert.equal(attempts(), 3);
      assert.equal(host().revision, start + 1);
      const after = committed();
      assert.equal(after.players[seat].cash, 0);
      assert.deepEqual(after.players[seat].cities, [
        ...before.players[seat].cities,
        'koln',
      ]);
      for (const token of [hostToken, ...tokens])
        assert.deepEqual(
          view(token).gameView.players[seat].cities,
          after.players[seat].cities,
        );
      privateViews();
      assert.equal(await phone.frame.locator('.pg-build-preview').count(), 0);
      await shot(phone, 'saved');
      await shot(admin, 'saved');
      env.report.frames = await Promise.all(stops.map((stop) => stop()));
      const saved = await sound();
      env.report.playback = saved;
      assert.equal(saved.length, 1);
      assert.equal(saved[0].result, 'started');
      assert.equal(saved[0].revision, start + 1);
      for (const c of clients) assert.deepEqual(await observed(c), ['build']);
      checks.retried = {
        revision: host().revision,
        attempts: 2,
        duplicateReceipt: 1,
        cash: 0,
        city: 'koln',
        synced: 7,
      };
      await phone.page.reload();
      await phone.sync();
      await watch(phone);
      await shot(phone, 'reconnected');
      assert.deepEqual(await observed(phone), []);
      assert.equal(await phone.frame.locator('.pg-cash').textContent(), '0 E');
      const checkpointId = host().history.at(-1).id;
      await send(hostToken, { type: 'rollback', checkpointId });
      if (host().paused) await send(hostToken, { type: 'resume' });
      await sync();
      assert.deepEqual(committed(), before);
      assert.equal(current().self.cash, 19);
      assert.deepEqual(await observed(phone), []);
      checks.rollback = { cash: 19, restored: true, replayed: 0 };
      assert.deepEqual(await sound(), saved);
      await admin.frame.locator('[data-power-grid-sound]').click();
      assert.equal(
        await admin.frame
          .locator('[data-power-grid-sound]')
          .getAttribute('aria-pressed'),
        'false',
      );
      const desk = await open('desktop', owner);
      clients.push(desk);
      await watch(desk);
      const initial = await shot(desk, 'ready');
      assert.equal(initial.options, 2);
      await desk.page.mouse.click(...(await targetPoint(desk, 'koln')));
      await desk.frame.locator('.pg-build-preview').waitFor();
      await shot(desk, 'select');
      assert.deepEqual(await checkBill(desk, 'koln', 'bill'), [4]);
      const revision = host().revision;
      await desk.frame.locator('.pg-build-preview .pg-primary').click();
      await desk.frame
        .locator('.room-root[data-room-revision="' + (revision + 1) + '"]')
        .waitFor();
      await sync();
      assert.deepEqual(committed().players[seat], after.players[seat]);
      assert.deepEqual(await observed(desk), ['build']);
      privateViews();
      checks.desktop = {
        repeatedAfterRollback: true,
        revision: host().revision,
        playerMatches: true,
      };
      // Continue through normal commands on the same authoritative branch.
      const next = () => tokens.find((token) => view(token).actions.length);
      for (let i = 0; i < 6 && current().phase === 'building'; i++)
        await act(next(), { type: 'finish' });
      assert.equal(current().phase, 'powering');
      const operator = next();
      const run = view(operator).actions.find((a) => a.type === 'run');
      assert(run);
      await act(operator, run);
      await sync();
      await shot(admin, 'started');
      await act(operator, { type: 'finish', cities: 1 });
      await sync();
      assert.equal(
        host().gameView.players[view(operator).self.seatId].powered,
        1,
      );
      await shot(admin, 'supply');
      assert.equal(
        await admin.frame.locator('.pg-supply-summary > span').innerText(),
        '+22 E',
      );
      assert.deepEqual(await sound(), saved);
      const themes = await observed(admin);
      assert(themes.includes('run') && themes.includes('supply'));
      checks.generation = { plant: run.plantId, supplied: 1, themes };
    },
  );
});
