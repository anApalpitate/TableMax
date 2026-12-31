// Drive the live atlas through the same controls as an active local seat.
import assert from 'node:assert/strict';
import { withBlockedSave } from '../../support/blocked-save.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import {
  CITIES,
  EDGES,
  getCity,
} from '../../../../games/power-grid/data/germany.ts';
import { rules, bot } from '../../../../games/power-grid/index.ts';
import { denseBuilding } from '../../../../games/power-grid/bot/test-fixtures.ts';
import {
  withTable,
  verifyTable,
  checkPhoneRotation,
} from '../../support/source-table.mjs';

const scene = 'construction';
const names = ['晓峰', '北海电力', '莱茵', '小林', '江南', '小宇'];
const button = (c, name) => c.frame.getByRole('button', { name, exact: true });
const press = (c, el) => (c.device === 'phone' ? el.tap() : el.click());
const chart = (c) => c.frame.locator('.kw-stage .kw-geography canvas');
const invoice = (c) => c.frame.locator('.kw-stage .kw-invoice');
const submit = (c) => invoice(c).locator('.kw-pay button');

function measure(root) {
  const board = root.querySelector('.kw-stage .kw-geography canvas');
  const pay = root.querySelector('.kw-invoice .kw-pay button');
  const rect = (el) => el?.getBoundingClientRect().toJSON();
  return {
    width: innerWidth,
    height: innerHeight,
    overflow: document.documentElement.scrollWidth - innerWidth,
    map: rect(board),
    submit: rect(pay),
    enabled: pay && !pay.disabled,
  };
}
// Observe actual canvas transforms and rendered map features, never the
// framework state. Only the test page has these observers.
async function watch(c) {
  // The legal fixture starts in round eight, after region selection.
  await c.frame
    .locator(
      'main.spatial-table[data-table-game="power-grid"][data-quality=light] .kw-table[data-stage=building]',
    )
    .waitFor();
  await chart(c).waitFor();
  assert.equal(
    await c.frame.locator('.kw-table').getAttribute('data-host'),
    String(c.device === 'host'),
  );
  await c.frame.locator('.room-root').evaluate((root) => {
    const events = (root.published = []);
    new MutationObserver((records) => {
      for (const r of records) {
        const verb = r.target.dataset.outcome;
        if (verb && verb !== r.oldValue) events.push(verb);
      }
    }).observe(root, {
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['data-outcome'],
      subtree: true,
    });
    const proto = CanvasRenderingContext2D.prototype;
    for (const key of ['clearRect', 'scale', 'translate', 'moveTo', 'lineTo']) {
      const original = proto[key];
      proto[key] = function (...args) {
        const result = original.apply(this, args);
        if (!this.canvas.matches('.kw-geography canvas')) return result;
        if (key === 'clearRect')
          this.canvas.atlas = {
            towns: [],
            lines: [],
            width: args[2],
            height: args[3],
          };
        const a = this.canvas.atlas;
        if (!a) return result;
        const tx = this.getTransform();
        if (key === 'scale' && Math.abs(tx.a) < 1e-7 && tx.b > 0 && tx.c < 0) {
          a.matrix = [tx.a, tx.b, tx.c, tx.d, tx.e, tx.f];
        }
        if (key === 'translate') a.towns.push(args);
        if (key === 'moveTo') a.from = args;
        if (key === 'lineTo' && a.from) a.lines.push([a.from, args]);
        return result;
      };
    }
  });
}
const observed = (client) =>
  client.frame.locator('.room-root').evaluate((el) => el.published);
async function mapPosition(c, id = 'koln') {
  const { x, y } = getCity(id);
  return chart(c).evaluate(
    async (el, { x, y }) => {
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
      const box = el.getBoundingClientRect();
      const { matrix, width, height, towns, lines } = el.atlas;
      const m = new DOMMatrix(matrix);
      const pt = m.transformPoint(new DOMPoint(x, y));
      const scale = box.width / width;
      const cx = box.x + pt.x * scale,
        cy = box.y + (pt.y * box.height) / height;
      return {
        x: cx,
        y: cy,
        scale: m.b * scale,
        hit: document.elementFromPoint(cx, cy) === el,
        marked: towns.some(([a, b]) => Math.hypot(a - pt.x, b - pt.y) < 0.1),
        towns: towns.length,
        lines: lines.length,
      };
    },
    { x, y },
  );
}
async function overview(c) {
  await press(c, button(c, '全图'));
  const info = await mapPosition(c);
  // The board draws all routes. The city book omits the unused region.
  const graph = await chart(c).evaluate(
    (el, { cities, edges }) => {
      const { matrix, lines } = el.atlas;
      const m = new DOMMatrix(matrix);
      const sites = new Map(
        cities.map(({ id, x, y }) => [
          id,
          m.transformPoint(new DOMPoint(x, y)),
        ]),
      );
      const near = ([x, y], p) => Math.hypot(x - p.x, y - p.y) < 0.1;
      const painted = edges.filter(({ from, to }) =>
        lines.some(
          ([a, b]) => near(a, sites.get(from)) && near(b, sites.get(to)),
        ),
      );
      return [
        new Set(painted.flatMap(({ from, to }) => [from, to])).size,
        painted.length,
      ];
    },
    { cities: CITIES, edges: EDGES },
  );
  assert.deepEqual(graph, [42, 83]);
  return info;
}
async function targetPoint(c) {
  const p = await mapPosition(c);
  assert(
    p.marked && p.hit,
    'Painted city center must receive input ' + JSON.stringify(p),
  );
  return [p.x, p.y];
}
const cityBook = (c) => c.frame.getByRole('dialog', { name: '城市册' });
async function choose(c, id) {
  await press(c, button(c, '城市册'));
  await press(c, cityBook(c).locator('button[data-city="' + id + '"]'));
  await invoice(c)
    .getByRole('heading', { name: getCity(id).name, exact: true })
    .waitFor();
}
async function touchTarget(el) {
  const box = await el.boundingBox();
  assert(box && box.height >= 43.9 && box.width >= 43.9, JSON.stringify(box));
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
    checks: [{ kind: 'rotation', device: 'phone', width: 390, height: 844 }],
    rows: [],
  };
  const checks = (env.report.checks = {});
  await withTable(
    { ...env, matrix },
    { surface: 'flat', game, scene, seed: 728, names },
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
            .locator('.kw-invoice,.kw-pay,.kw-spend,[data-act=build]')
            .count(),
          0,
        );
        if (client === admin)
          assert.equal(await client.frame.locator('.kw-purse').count(), 0);
        assert.equal(
          await client.frame.locator('.kw-table').getAttribute('data-owner'),
          'false',
        );
      }
      checks.privacy = { activeSeats: 1, observerSeats: 5, publicCash: 0 };
      const start = host().revision;
      const initialCommands = submissions();
      const attempts = () => submissions() - initialCommands;
      await shot(phone, 'ready');
      const sound = await beginPlaybackSample(admin);
      const stops = await Promise.all(clients.map(beginFrameSample));
      const available = current()
        .buildOptions.filter((q) => q.cost <= current().self.cash)
        .map((q) => q.cityId);
      assert.equal(available.length, 2);
      await button(phone, '城市册').tap();
      const book = cityBook(phone);
      const entries = book.locator('button[data-city]');
      await entries.first().waitFor();
      const prices = await entries.evaluateAll((els) =>
        els.map((el) => [el.dataset.city, el.lastElementChild.textContent]),
      );
      assert.deepEqual(
        prices.map(([id]) => id).sort(),
        CITIES.filter((c) => current().regions.includes(c.region))
          .map((c) => c.id)
          .sort(),
      );
      assert.equal(prices.length, 35);
      const charged = prices
        .filter(([, value]) => value.endsWith(' 电币'))
        .map(([id, value]) => [id, Number(value.split(' ')[0])]);
      assert.deepEqual(
        Object.fromEntries(charged),
        Object.fromEntries(
          current().buildOptions.map((q) => [q.cityId, q.cost]),
        ),
      );
      assert.deepEqual(
        charged
          .filter(([, v]) => v <= 19)
          .map(([id]) => id)
          .sort(),
        [...available].sort(),
      );
      await button(phone, '关闭城市册').tap();
      const first = await overview(phone);
      await shot(phone, 'overview');
      assert.equal(EDGES.length, 83);
      assert.equal(CITIES.length, 42);
      checks.overview = {
        nodes: CITIES.length,
        links: EDGES.length,
        occupied: 31,
        privateRoutes: 0,
      };
      const checkBill = async (c, id, label) => {
        const q = current().buildOptions.find((q) => q.cityId === id);
        assert(q);
        const panel = invoice(c);
        await panel
          .getByRole('heading', { name: getCity(id).name, exact: true })
          .waitFor();
        const funds = current().self.cash;
        const allowed = q.cost <= funds;
        assert.equal(
          await panel.locator('.kw-pay > span').first().textContent(),
          '地皮 ' + q.buildingCost + ' ＋ 线路 ' + q.connectionCost,
        );
        assert.equal(
          await panel.locator('.kw-spend').textContent(),
          (allowed ? '余 ' : '还差 ') + Math.abs(funds - q.cost) + ' 电币',
        );
        assert.equal(
          await submit(c).textContent(),
          (allowed ? '确认建设 ' : '现金不足 ') + q.cost,
        );
        assert.equal(await submit(c).isEnabled(), allowed);
        await touchTarget(submit(c));
        const route = panel.locator('.kw-route');
        await touchTarget(route);
        if ((await route.getAttribute('aria-expanded')) !== 'true')
          await press(c, route);
        const legs = panel.locator('.kw-legs button');
        await legs.first().waitFor();
        const actual = await legs.evaluateAll((items) =>
          items.map((el) => [
            el.querySelector('span').textContent,
            Number(el.querySelector('b').textContent),
          ]),
        );
        const expected = q.path.slice(1).map((to, i) => {
          const from = q.path[i],
            edge = EDGES.find(
              (e) =>
                (e.from === from && e.to === to) ||
                (e.to === from && e.from === to),
            );
          assert(edge);
          return [getCity(from).name + ' → ' + getCity(to).name, edge.cost];
        });
        assert.deepEqual(actual, expected);
        const charges = actual.map(([, n]) => n);
        assert.equal(
          charges.reduce((a, b) => a + b, 0),
          q.connectionCost,
        );
        assert.equal(q.connectionCost + q.buildingCost, q.cost);
        for (const n of new Set([0, charges.length - 1])) {
          const line = legs.nth(n);
          await line.scrollIntoViewIfNeeded();
          await touchTarget(line);
          if ((await line.getAttribute('aria-pressed')) !== 'true')
            await press(c, line);
          assert.equal(await line.getAttribute('aria-pressed'), 'true');
          assert(
            await line.evaluate((el) => {
              const caption = el.querySelector('span'),
                value = el.querySelector('b');
              const a = caption.getBoundingClientRect(),
                b = value.getBoundingClientRect();
              return (
                a.right <= b.left + 1 &&
                b.right <= innerWidth + 1 &&
                a.left >= -1 &&
                value.scrollWidth <= value.clientWidth + 1
              );
            }),
            id + ' route amount must be separate',
          );
        }
        await shot(c, label);
        assert.equal(
          await admin.frame.locator('.kw-route,.kw-spend,.kw-invoice').count(),
          0,
        );
        assert.equal(
          await other.frame.locator('.kw-route,.kw-invoice').count(),
          0,
        );
        return charges;
      };
      await choose(phone, 'flensburg');
      const tooFar = await checkBill(phone, 'flensburg', 'route');
      assert.equal(tooFar.length, 7);
      assert(await submit(phone).isDisabled());
      await choose(phone, 'frankfurt-main');
      const free = await checkBill(phone, 'frankfurt-main', 'free');
      assert.deepEqual(free, [0]);
      await button(phone, '取消选址').tap();
      assert.equal(attempts(), 0);
      assert.equal(host().revision, start);
      assert.deepEqual(await sound(), []);
      checks.breakdown = { available, tooFar, free };
      await overview(phone);
      await phone.page.touchscreen.tap(...(await targetPoint(phone)));
      await invoice(phone).getByRole('heading', { name: '科隆' }).waitFor();
      assert.deepEqual(await checkBill(phone, 'koln', 'bill'), [4]);
      const [cx, cy] = await targetPoint(phone);
      const zoomStart = (await mapPosition(phone)).scale;
      const session = await phone.page.context().newCDPSession(phone.page);
      const gesture = (type, d, x, y) =>
        session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: d
            ? [
                { x: x - d, y, id: 21 },
                { x: x + d, y, id: 22 },
              ]
            : [],
        });
      try {
        await gesture('touchStart', 25, cx, cy);
        await gesture('touchMove', 35, cx + 16, cy - 12);
        await gesture('touchEnd', 0, cx, cy);
        await phone.sync();
      } finally {
        await session.detach();
      }
      const [movedX, movedY] = await targetPoint(phone, 'koln');
      const movedZoom = (await mapPosition(phone)).scale;
      const pinchError = Math.hypot(cx + 16 - movedX, cy - 12 - movedY);
      assert(
        movedZoom > zoomStart && pinchError < 2,
        JSON.stringify({
          zoomStart,
          movedZoom,
          pinchError,
          cx,
          cy,
          movedX,
          movedY,
        }),
      );
      checks.pinch = { zoomStart, movedZoom, pinchError };
      const selected = () => invoice(phone).locator('h2').textContent();
      assert.equal(await selected(), '科隆');
      assert.equal(attempts(), 0);
      await overview(phone);
      await button(phone, '返回目标').tap();
      await targetPoint(phone);
      checks.rotation = await checkPhoneRotation(
        { matrix },
        scene,
        phone,
        submissions,
        selected,
      );
      const primary = submit(phone);
      assert.equal(attempts(), 0);
      await withBlockedSave(env, scene, async () => {
        await primary.tap();
        await phone.frame
          .getByText(/操作未确认保存/)
          .first()
          .waitFor();
        await phone.frame.locator('.kw-table[data-busy=false]').waitFor();
        await sync();
        assert.equal(attempts(), 1);
        assert.equal(host().revision, start);
        assert.deepEqual(committed(), before);
        assert.equal(current().self.cash, 19);
        assert.equal(await selected(), '科隆');
        assert.equal(await primary.textContent(), '确认建设 19');
        assert(await primary.isEnabled());
        assert.equal(
          await invoice(phone).locator('.kw-legs button').count(),
          1,
        );
        await shot(phone, 'rejected');
        for (const c of clients) assert.deepEqual(await observed(c), []);
        assert.deepEqual(await sound(), []);
        checks.rejected = {
          revision: start,
          attempts: attempts(),
          successEffects: 0,
          databaseUnchanged: true,
        };
      });
      await phone.commit(primary, { revision: start });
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
      assert.equal(await invoice(phone).count(), 0);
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
      assert.equal(
        await phone.frame.locator('.kw-purse > b').textContent(),
        '0',
      );
      const checkpointId = host().history.at(-1).id;
      await send(hostToken, { type: 'rollback', checkpointId });
      if (host().paused) await send(hostToken, { type: 'resume' });
      await sync();
      assert.deepEqual(committed(), before);
      assert.equal(current().self.cash, 19);
      assert.deepEqual(await observed(phone), []);
      checks.rollback = { cash: 19, restored: true, replayed: 0 };
      assert.deepEqual(await sound(), saved);
      await button(admin, '设置').first().click();
      const menu = admin.frame.locator('dialog.table-menu[open]');
      const switcher = menu.getByRole('switch', { name: '声音', exact: true });
      assert.equal(await switcher.getAttribute('aria-checked'), 'true');
      await switcher.click();
      assert.equal(await switcher.getAttribute('aria-checked'), 'false');
      await menu
        .getByRole('button', { name: '关闭面板', exact: true })
        .last()
        .click();
      await menu.waitFor({ state: 'hidden' });
      const desk = await open('desktop', owner);
      clients.push(desk);
      await watch(desk);
      await shot(desk, 'ready');
      const base = await overview(desk);
      const board = chart(desk);
      await board.press('+');
      const zoomed = await mapPosition(desk);
      assert(zoomed.scale > base.scale);
      await board.press('ArrowRight');
      await board.press('ArrowDown');
      const panned = await mapPosition(desk);
      assert(panned.x < zoomed.x && panned.y < zoomed.y);
      assert(
        await board.evaluate(
          (el) =>
            el.matches(':focus-visible') &&
            getComputedStyle(el).outlineStyle !== 'none',
        ),
      );
      const visibleControls = await desk.frame
        .locator('.kw-stage .kw-zoom button')
        .evaluateAll((items) =>
          items
            .filter((item) => {
              const r = item.getBoundingClientRect();
              return (
                r.width >= 43.9 &&
                r.height >= 43.9 &&
                item.contains(
                  document.elementFromPoint(
                    r.left + r.width / 2,
                    r.top + r.height / 2,
                  ),
                )
              );
            })
            .map((item) => item.getAttribute('aria-label')),
        );
      assert.deepEqual(visibleControls, [
        '城市册',
        '地图放大',
        '地图缩小',
        '全图',
        '返回目标',
      ]);
      await board.press('Home');
      const home = await mapPosition(desk);
      assert(Math.hypot(home.x - base.x, home.y - base.y) < 1);
      const [x, y] = await targetPoint(desk);
      await desk.page.mouse.move(x, y);
      await desk.page.mouse.wheel(0, -135);
      await board.evaluate(async (el, base) => {
        for (let i = 0; i < 60; i++) {
          if (el.atlas.matrix[1] > base) return;
          await new Promise((ok) => requestAnimationFrame(ok));
        }
        throw Error('wheel zoom did not repaint');
      }, base.scale);
      const afterWheel = await mapPosition(desk);
      const deviation = Math.hypot(afterWheel.x - x, afterWheel.y - y);
      assert(
        afterWheel.scale > base.scale && deviation < 2,
        JSON.stringify({ x, y, afterWheel }),
      );
      await desk.page.mouse.down();
      await desk.page.mouse.move(x + 30, y + 16, { steps: 5 });
      await desk.page.mouse.up();
      const drag = await mapPosition(desk);
      assert(Math.hypot(drag.x - x - 30, drag.y - y - 16) < 2);
      assert.equal(await invoice(desk).count(), 0);
      await shot(desk, 'keyboard-to-mouse');
      checks.camera = {
        overview: first.scale,
        beforeZoom: base.scale,
        afterZoom: afterWheel.scale,
        deviation,
        keyboardPan: true,
        mousePan: true,
      };
      await overview(desk);
      await desk.page.mouse.click(...(await targetPoint(desk)));
      await invoice(desk).getByRole('heading', { name: '科隆' }).waitFor();
      const seen = attempts();
      await desk.page.setViewportSize({ width: 3840, height: 2160 });
      await checkBill(desk, 'koln', 'bill-4k');
      const wide = await shot(desk, 'selected-4k');
      assert(wide.submit.y + wide.submit.height <= wide.height && wide.enabled);
      await submit(desk).click({ trial: true });
      assert(
        wide.map.width > 1800 && wide.map.height > 1050,
        JSON.stringify(wide),
      );
      await targetPoint(desk);
      await desk.page.setViewportSize({ width: 1280, height: 720 });
      await desk.sync();
      assert.equal(attempts(), seen);
      assert.deepEqual(await checkBill(desk, 'koln', 'bill'), [4]);
      const revision = host().revision;
      await desk.commit(submit(desk), { revision });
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
      // The table intentionally suppresses effects when a revision is
      // skipped. Confirm each turn reached the observers before generating.
      for (let i = 0; i < 6 && current().phase === 'building'; i++) {
        await act(next(), { type: 'finish' });
        await sync();
      }
      assert.equal(current().phase, 'powering');
      const operator = next();
      const run = view(operator).actions.find((a) => a.type === 'run');
      assert(run);
      await act(operator, run);
      await sync();
      await admin.frame.locator('.kw-table[data-outcome=run]').waitFor();
      await shot(admin, 'started');
      await act(operator, { type: 'finish', cities: 1 });
      await sync();
      await admin.frame.locator('.kw-table[data-outcome=supply]').waitFor();
      assert.equal(
        host().gameView.players[view(operator).self.seatId].powered,
        1,
      );
      await shot(admin, 'supply');
      assert.equal(
        await admin.frame.locator('.kw-brief [data-value=energy]').innerText(),
        '+22',
      );
      assert.deepEqual(await sound(), saved);
      const themes = await observed(admin);
      assert.deepEqual(themes.slice(-2), ['run', 'supply']);
      checks.generation = { plant: run.plantId, supplied: 1, themes };
    },
  );
});
