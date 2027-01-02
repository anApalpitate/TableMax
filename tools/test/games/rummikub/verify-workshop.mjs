import { watchMotion } from '../../support/motion-check.mjs';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import * as game from '../../../../games/rummikub/index.ts';
import { withBlockedSave } from '../../support/blocked-save.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import {
  checkDraftRotation,
  verifyTable,
  withTable,
} from '../../support/source-table.mjs';
import { paintedTable } from '../../support/table-scene.mjs';

// The fixture compares authorized tile IDs in memory only. Metrics, playback
// samples and the action report contain no private rack faces or decisions.
const field = (client) => client.frame.locator('.rm-table');
const button = (client, name) =>
  field(client).getByRole('button', { name, exact: true });
const rack = (client) =>
  field(client).locator('.rm-slots button[data-rm-tile]');
const table = (client) => field(client).locator('.rm-felt [data-rm-tile]');
const ids = (tiles) =>
  tiles.evaluateAll((items) => items.map((item) => item.dataset.rmTile));
const equal = (a, b, message) => assert(isDeepStrictEqual(a, b), message);

function layout(root) {
  const scene = root.querySelector('.rm-table');
  const slots = [...scene.querySelectorAll('.rm-slots button[data-rm-tile]')];
  const doc = root.ownerDocument;
  const offTarget = slots.filter((slot) => {
    const r = slot.getBoundingClientRect();
    return !slot.contains(
      doc.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
    );
  });
  const small = [...scene.querySelectorAll('button')].filter((el) => {
    const r = el.getBoundingClientRect();
    return el.getClientRects().length && Math.min(r.width, r.height) < 43.9;
  });
  return {
    rack: slots.length,
    tableTiles: scene.querySelectorAll('.rm-felt [data-rm-tile]').length,
    small: small.length,
    missed: offTarget.length,
    overflow: doc.documentElement.scrollWidth - doc.defaultView.innerWidth,
  };
}

function measureDisplay(root) {
  const felt = root.querySelector('.rm-felt');
  const bounds = felt.getBoundingClientRect();
  const tiles = [...felt.querySelectorAll('[data-rm-tile] .rm-face')];
  const boxes = tiles.map((el) => el.getBoundingClientRect());
  return {
    count: tiles.length,
    width: Math.min(...boxes.map((box) => box.width)),
    height: Math.min(...boxes.map((box) => box.height)),
    contained: boxes.every(
      (box) =>
        box.left >= bounds.left &&
        box.right <= bounds.right &&
        box.top >= bounds.top &&
        box.bottom <= bounds.bottom,
    ),
    visible:
      bounds.bottom <= innerHeight + 1 &&
      bounds.top >= 0 &&
      tiles.every((tile) =>
        tile.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
      ),
    readable: tiles.every((tile) => {
      const glyph = tile.querySelector('.rm-numeral');
      const style = getComputedStyle(glyph);
      return glyph.textContent === '11' && parseFloat(style.fontSize) >= 18;
    }),
  };
}

async function workshopMenu(client) {
  const paused = client.frame
    .locator('.table-notice')
    .getByRole('button', { name: '设置' });
  const open = (await paused.isVisible()) ? paused : button(client, '设置');
  if (client.device === 'phone') await open.tap();
  else await open.click();
  const menu = client.frame.locator('dialog.table-menu[open]');
  await menu.waitFor();
  return {
    sound: (enabled) =>
      menu.getByRole('switch', { name: '声音', checked: enabled, exact: true }),
    close: async () => {
      await menu.getByRole('button', { name: '关闭面板', exact: true }).click();
      await menu.waitFor({ state: 'detached' });
    },
  };
}

async function exerciseRack(phone, snap) {
  const tiles = rack(phone);
  const order = () => ids(tiles);
  const original = await order();
  assert.equal(original.length, 14);
  await button(phone, '整理牌架').tap();
  await button(phone, '按数字').tap();
  equal(
    (await order()).sort(),
    [...original].sort(),
    'Sorting changed physical tiles',
  );
  await button(phone, '整理牌架').tap();
  await button(phone, '按颜色').tap();
  equal(await order(), original, 'Color order was not restored');
  await tiles.nth(3).tap();
  assert.equal(await tiles.nth(3).getAttribute('aria-pressed'), 'true');
  await tiles.nth(3).press('Escape');
  assert.equal(await tiles.nth(3).getAttribute('aria-pressed'), 'false');
  equal(await order(), original, 'Inspecting a tile reordered the rack');

  const input = await phone.page.context().newCDPSession(phone.page);
  const touch = (type, point) =>
    input.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: point ? [point] : [],
    });
  const lift = field(phone).locator('.rm-carry');
  const insert = field(phone).locator('.rm-insertion');
  const released = async () => {
    await lift.waitFor({ state: 'detached' });
    await insert.waitFor({ state: 'detached' });
  };
  async function drag(after) {
    const first = await tiles.first().boundingBox();
    const target = await tiles.nth(2).boundingBox();
    const x = target.x + target.width * (after ? 0.8 : 0.2),
      y = target.y + target.height / 2;
    await touch('touchStart', {
      x: first.x + first.width / 2,
      y: first.y + first.height / 2,
    });
    await touch('touchMove', { x, y });
    await lift.waitFor();
    await insert.waitFor();
    const face = await lift.locator('.rm-face').boundingBox();
    const mark = await insert.boundingBox();
    assert(
      face.width > 0 && face.height > 0 && face.y + face.height < y,
      'The fingertip covers the lifted tile',
    );
    const split = target.x + (after ? target.width : 0);
    assert(
      Math.abs(mark.x + mark.width / 2 - split) < 2 &&
        mark.height > target.height / 2 &&
        mark.y < y &&
        mark.y + mark.height > y,
      'Insertion cue is not at the intended edge',
    );
    return x;
  }
  try {
    const x = await drag(false);
    await snap(phone, 'lift');
    const bounds = await field(phone).boundingBox();
    await touch('touchMove', { x, y: bounds.y + 6 });
    await insert.waitFor({ state: 'detached' });
    const top = await lift.locator('.rm-face').boundingBox();
    assert(
      top.x >= bounds.x &&
        top.y >= bounds.y &&
        top.x + top.width <= bounds.x + bounds.width &&
        top.y + top.height <= bounds.y + bounds.height,
      'Top-edge lift must stay in the playfield',
    );
    assert(
      x < top.x || x > top.x + top.width,
      'Top-edge lift obscures the target',
    );
    await touch('touchCancel');
    await released();
    equal(await order(), original, 'Cancelled touch changed the rack');
    await drag(true);
    await phone.page.setViewportSize({ width: 660, height: 390 });
    await released();
    await touch('touchEnd');
    await phone.page.setViewportSize({ width: 844, height: 390 });
    await phone.measureScreen(layout);
    equal(await order(), original, 'Resize committed a drag');
    await drag(true);
    await touch('touchEnd');
    await released();
    equal(
      await order(),
      [original[1], original[2], original[0], ...original.slice(3)],
      'Committed order differs from insertion cue',
    );
  } finally {
    await input.detach();
  }
  await tiles.nth(2).press('Alt+ArrowLeft');
  await tiles.nth(1).press('Alt+ArrowLeft');
  equal(await order(), original, 'Keyboard reordering failed');
  return original;
}

await verifyTable('rummikub', async (env) => {
  const scene = 'workshop';
  await withTable(
    { ...env, matrix: true },
    { game, scene, seed: 15, names: ['黄梨', '星月', '晨风', '西瓜'] },
    async ({
      host,
      view,
      open,
      send,
      tokens,
      hostToken,
      committed,
      submissions,
    }) => {
      const initial = host().gameView;
      const turn = initial.turnSeat;
      const following =
        initial.seatOrder[
          (initial.seatOrder.indexOf(turn) + 1) % initial.seatOrder.length
        ];
      const at = (seat) => tokens.find((t) => view(t).self.seatId === seat);
      const actor = at(turn),
        waiting = at(following);
      assert(actor && waiting && actor !== waiting);
      const ready = (role, seat) =>
        paintedTable(env.report, open, role, seat, '.rm-table');
      const desk = await ready('desktop', waiting),
        phone = await ready('phone', actor),
        admin = await ready('host');
      const all = [admin, desk, phone];
      const sync = () => Promise.all(all.map((c) => c.sync()));
      const snap = async (c, name) => {
        const m = await c.capture(name, layout);
        assert(
          m.overflow <= 1 && m.small === 0 && m.missed === 0,
          JSON.stringify(m),
        );
        if (c === admin) assert.equal(m.rack, 0);
        if (name === 'start' && c !== admin) assert.equal(m.rack, 14);
        if (name === 'valid' || name === 'placed')
          assert.equal(m.tableTiles, 3);
      };
      async function checkProjection() {
        const publicView = host().gameView;
        const saved = publicView.table.flatMap((group) =>
          group.tiles.map((tile) => tile.tileId),
        );
        assert.equal(publicView.self, null);
        assert.equal(await field(admin).locator('.rm-rack').count(), 0);
        assert.equal(await field(admin).locator('.rm-seat').count(), 4);
        assert.equal(
          await field(admin)
            .locator('.rm-seat[data-active="true"]')
            .getAttribute('data-rm-seat'),
          publicView.turnSeat,
        );
        for (const [client, token] of [
          [admin, hostToken],
          [desk, waiting],
          [phone, actor],
        ]) {
          const session = view(token),
            self = session.gameView.self;
          const active = !!self && self.seatId === publicView.turnSeat;
          equal(
            await ids(table(client)),
            saved,
            'Projection does not match the saved table',
          );
          equal(
            session.gameView.table,
            publicView.table,
            'Another seat received a private draft',
          );
          if (session.paused) {
            assert(
              await field(client).evaluate((root) => !!root.closest('[inert]')),
            );
            assert.equal(
              await field(client).locator('.rm-rack button:enabled').count(),
              0,
            );
          } else {
            assert.equal(
              await button(client, '提交回合').count(),
              Number(active),
            );
            assert.equal(
              await button(client, '摸一张并结束回合').count(),
              Number(active),
            );
          }
          if (self) {
            assert.equal(self.seatId, session.self.seatId);
            equal(
              (await ids(rack(client))).sort(),
              self.rack.map((t) => t.id).sort(),
              'Wrong rack for the authenticated seat',
            );
          }
        }
      }

      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      await admin.frame.locator('.rm-table[data-reduced="false"]').waitFor();
      await phone.frame.locator('.rm-table[data-reduced="true"]').waitFor();
      const before = committed(),
        rev = host().revision,
        attempts = submissions();
      for (const c of all) await snap(c, 'start');
      await checkProjection();
      await rack(desk).first().press('Enter');
      assert.equal(
        await field(desk).locator('[data-picked="true"]').count(),
        0,
      );
      const original = await exerciseRack(phone, snap);
      assert.equal(submissions(), attempts);
      env.report.rack = {
        drag: true,
        cancel: true,
        resize: true,
        keyboard: true,
        insertion: true,
        topEdge: true,
        submissions: submissions() - attempts,
      };

      const hostAudio = await beginPlaybackSample(admin);
      const playerAudio = await beginPlaybackSample(phone);
      const deskAudio = await beginPlaybackSample(desk);
      const stop = await Promise.all(all.map(beginFrameSample));
      const tiles = view(actor).gameView.self.rack.filter(
        (t) => t.value === 11,
      );
      assert.equal(tiles.length, 3);
      assert.equal(new Set(tiles.map((t) => t.color)).size, 3);
      const submit = button(phone, '提交回合');
      const draft = async () => ({
        rack: await ids(rack(phone)),
        table: await ids(table(phone)),
        picked: await ids(
          field(phone).locator('[data-rm-tile][data-picked="true"]'),
        ),
        valid: (await submit.count()) === 1 && (await submit.isEnabled()),
      });
      const take = (tile) =>
        field(phone)
          .locator('.rm-slots [data-rm-tile="' + tile.id + '"]')
          .tap();
      await take(tiles[0]);
      await take(tiles[1]);
      assert.equal((await draft()).picked.length, 2);
      await checkDraftRotation(env, scene, phone, submissions, draft);
      await button(phone, '拼新组').tap();
      assert(await submit.isDisabled());
      assert.equal(
        await field(phone).locator('[data-invalid="true"]').count(),
        1,
      );
      await take(tiles[2]);
      await button(phone, '放入第 1 组，可成组').tap();
      assert(await submit.isEnabled());
      const quality = async (light) => {
        const before = await draft();
        const menu = await workshopMenu(phone);
        const sheet = phone.frame.locator('dialog.table-menu[open]');
        const press = (name) =>
          sheet.getByRole('button', { name, exact: true }).tap();
        await press('视频');
        await sheet.getByRole('switch', { name: '立体桌面' }).tap();
        await menu.close();
        await phone.frame
          .locator(
            'main[data-quality=' +
              (light ? 'light' : 'standard') +
              '] .rm-table',
          )
          .waitFor();
        equal(
          await draft(),
          before,
          'Quality switch changed draft or rack order',
        );
        assert.equal(submissions(), attempts);
      };
      await quality(true);
      await button(phone, '撤销').tap();
      const undone = await draft();
      await quality(false);
      assert(
        !undone.valid &&
          undone.picked.length === 1 &&
          undone.table.length === 2,
      );
      await button(phone, '放入第 1 组，可成组').tap();
      const proposal = await draft();
      assert(proposal.valid && proposal.table.length === 3);
      equal(
        [...proposal.rack, ...proposal.table].sort(),
        [...original].sort(),
        'Draft lost or duplicated a physical tile',
      );
      await snap(phone, 'valid');
      const initialSize = phone.page.viewportSize();
      await phone.page.setViewportSize({ width: 568, height: 320 });
      await snap(phone, 'short-opening');
      const rail = field(phone).locator('.rm-rail');
      assert.equal(
        await rail.locator('.rm-actor strong').innerText(),
        '轮到你',
      );
      assert.match(
        await rail.locator('.rm-stage-name').innerText(),
        /33\s*\/\s*30/,
      );
      assert(
        await rail.evaluate((el) =>
          ['.rm-actor strong', '.rm-stage-name'].every((key) => {
            const cell = el.querySelector(key);
            const text = document.createRange();
            text.selectNodeContents(cell);
            const box = cell.getBoundingClientRect();
            return (
              box.width > 0 &&
              cell.scrollWidth <= cell.clientWidth + 1 &&
              [...text.getClientRects()].every(
                (r) => r.left >= box.left - 1 && r.right <= box.right + 1,
              )
            );
          }),
        ),
        'The current turn and opening points must both fit',
      );
      await phone.page.setViewportSize(initialSize);
      equal(await draft(), proposal, 'Compact view changed the active draft');

      await checkDraftRotation(env, scene, phone, submissions, draft);
      assert.equal(submissions(), attempts);
      assert.equal(host().revision, rev);
      assert.equal(host().gameView.table.length, 0);
      for (const observer of [admin, desk])
        assert.equal(await table(observer).count(), 0);

      await withBlockedSave(env, scene, async () => {
        await submit.tap();
        await phone.frame.getByText(/操作未确认保存/).waitFor();
        await field(phone).getByText('未保存，可重试').waitFor();
        equal(await draft(), proposal, 'Rejection changed the proposal');
        equal(committed(), before, 'Rejected action was saved');
        assert.equal(submissions(), attempts + 1);
        assert.equal(host().revision, rev);
        for (const client of [admin, desk])
          assert.equal(await table(client).count(), 0);
        await snap(phone, 'rejected');
        for (const read of [hostAudio, playerAudio, deskAudio])
          assert.deepEqual(await read(), []);
      });
      const adminMenu = await workshopMenu(admin);
      await adminMenu.sound(true).waitFor();
      await adminMenu.close();
      const menu = await workshopMenu(phone);
      await menu.sound(true).tap();
      await menu.sound(false).waitFor();
      await menu.close();
      equal(await draft(), proposal, 'Opening the menu lost the draft');
      await button(desk, '各家战绩').click();
      const ledger = desk.frame.getByRole('dialog', { name: '各家战绩' });
      const body = ledger.locator('.rm-panel-body');
      const originalBody = await body.elementHandle();
      await phone.commit(submit, { revision: rev, observer: admin });
      await sync();
      assert.equal(host().revision, rev + 1);
      assert.equal(submissions(), attempts + 2);
      const saved = committed();
      const rollback = host().history.at(-1).id;
      assert.equal(saved.table.length, 1);
      assert.equal(saved.table[0].kind, 'group');
      assert.equal(saved.opened[turn], true);
      equal(
        saved.table[0].tiles.map((t) => t.tileId),
        proposal.table,
        'Unexpected opening tiles',
      );
      assert.equal(view(actor).gameView.self.rack.length, 11);
      assert.equal(host().gameView.latest.actor, turn);
      assert.equal(host().gameView.latest.placedTileIds.length, 3);
      assert.equal(host().gameView.turnSeat, following);
      await ledger.locator('.rm-now').filter({ hasText: '轮到你' }).waitFor();
      assert(
        await originalBody.evaluate((el) => el.isConnected),
        'rival action dismissed the public standings',
      );
      await ledger.getByRole('button', { name: '关闭', exact: true }).click();
      await ledger.waitFor({ state: 'detached' });
      assert.equal(
        await field(phone).evaluate(
          (root) =>
            root
              .getAnimations({ subtree: true })
              .filter((a) => a.effect?.target?.matches('[data-rm-tile]'))
              .length,
        ),
        0,
      );
      await checkProjection();
      for (const client of all) {
        assert.equal(
          await field(client).locator('[data-mark="placed"]').count(),
          3,
        );
        await snap(client, 'placed');
      }
      const opening = await hostAudio();
      assert.deepEqual(opening, [
        { muted: false, volume: 0.43, revision: rev + 1, result: 'started' },
      ]);
      assert.deepEqual(await playerAudio(), []);
      assert.deepEqual(await deskAudio(), []);
      env.report.frames = await Promise.all(stop.map((f) => f()));

      for (const [width, height] of [
        [1280, 720],
        [1920, 1080],
        [3840, 2160],
        [1280, 720],
      ]) {
        await admin.page.setViewportSize({ width, height });
        const geometry = await admin.measureScreen(measureDisplay);
        assert(
          geometry.count === 3 &&
            geometry.visible &&
            geometry.readable &&
            geometry.contained &&
            geometry.width > 0 &&
            geometry.height > 0,
          JSON.stringify(geometry),
        );
        (env.report.shelves ??= []).push({
          ...geometry,
          outerWidth: width,
          outerHeight: height,
        });
        if (width > 1280) await snap(admin, 'display-' + width + 'x' + height);
      }
      assert.equal(host().revision, rev + 1);
      assert.equal(host().gameView.latest.placedTileIds.length, 3);
      await desk.commit(button(desk, '摸一张并结束回合'), {
        observer: admin,
        key: 'Enter',
        revision: rev + 1,
      });
      await sync();
      assert.equal(host().gameView.poolCount, initial.poolCount - 1);
      assert.equal(host().gameView.latest.actor, following);
      assert.equal(host().gameView.latest.verb, 'draw');
      assert.deepEqual(host().gameView.latest.placedTileIds, []);
      assert.equal(view(waiting).gameView.self.rack.length, 15);
      await checkProjection();
      await snap(desk, 'drawn');
      const playback = await hostAudio();
      const draw = {
        muted: false,
        volume: 0.3,
        revision: rev + 2,
        result: 'started',
      };
      assert.deepEqual(playback, [...opening, draw]);
      assert.deepEqual(await deskAudio(), [draw]);
      assert.deepEqual(await playerAudio(), []);
      env.report.playback = {
        saved: playback,
        muted: await playerAudio(),
        recipient: await deskAudio(),
      };
      for (const evidence of env.report.actions)
        assert.deepEqual(evidence.initialIssues, []);

      await phone.page.reload();
      await phone.sync();
      await field(phone).waitFor();
      await checkProjection();
      assert.equal(
        await field(phone).locator('[data-mark="drawn"]').count(),
        0,
      );
      assert.equal(
        await phone.frame
          .locator('.toolbar-save-feedback[data-visible="true"]')
          .count(),
        0,
      );
      const reloaded = await workshopMenu(phone);
      await reloaded.sound(false).waitFor();
      await reloaded.close();
      await send(hostToken, { type: 'rollback', checkpointId: rollback });
      await sync();
      assert.equal(host().paused, true);
      equal(committed(), before, 'Rollback did not restore the opening state');
      await checkProjection();
      assert.deepEqual(await hostAudio(), playback);
      assert.equal(await rack(phone).count(), 14);
      assert.equal(
        await field(phone).locator('[data-picked="true"]').count(),
        0,
      );
      assert.equal(
        await field(admin).locator('[data-mark="placed"]').count(),
        0,
      );
      const restored = await workshopMenu(phone);
      await restored.sound(false).waitFor();
      await restored.close();
      env.report.checks = {
        draftPrivate: true,
        opening: 33,
        undo: true,
        rejection: true,
        retryOnce: true,
        synced: 3,
        draw: true,
        rollback: true,
      };
    },
  );
  // A legal four-seat deal. Open with 9–12, take three ordinary draws,
  // then reuse the last 12 with two 12s from the same player's rack.
  await withTable(
    env,
    { game, scene: 'seam', seed: 291, names: ['小溪', '山岚', '谷雨', '陶陶'] },
    async ({ host, view, open, act, tokens, submissions }) => {
      const current = () => host().gameView;
      const actor = () =>
        tokens.find((t) => view(t).self.seatId === current().turnSeat);
      const first = actor();
      const phone = await open('phone', first, { surface: 'spatial' });
      const admin = await open('host', undefined, { surface: 'spatial' });
      const spectator = await open(
        'desktop',
        tokens.find((t) => t !== first),
        { surface: 'flat' },
      );
      const together = async () =>
        Promise.all([phone.sync(), admin.sync(), spectator.sync()]);
      const seen = (c) => field(c).locator('.rm-transfer');
      const settled = async (c) =>
        await seen(c).first().waitFor({ state: 'detached' });
      const measure = async (c, label) => {
        await settled(c);
        const result = await c.capture(label, layout);
        assert(
          result.small === 0 && result.missed === 0 && result.overflow <= 1,
          JSON.stringify(result),
        );
      };
      for (const c of [phone, admin]) {
        await c.page.emulateMedia({ reducedMotion: 'no-preference' });
        await c.frame.locator('.rm-table[data-reduced=false]').waitFor();
      }
      const tile = (id) => field(phone).locator('[data-rm-tile="' + id + '"]');
      const submit = button(phone, '提交回合');
      const original = ['blue-09-a', 'blue-10-a', 'blue-11-a', 'blue-12-a'];
      for (const id of original) await tile(id).tap();
      const fit = await watchMotion(
        phone,
        '.rm-transfer',
        ['rm-snap', 'rm-wait'],
        46,
        '.rm-table',
      );
      await button(phone, '拼新组').tap();
      await fit(env, 'snap', host().revision, async () => {
        const beforeContact = await field(phone).evaluate((root) => {
          const front = root
            .querySelector('.rm-transfer')
            .getBoundingClientRect();
          const slot = root
            .querySelector('.rm-felt [data-rm-tile]')
            .getBoundingClientRect();
          return front.y - slot.y;
        });
        assert(
          beforeContact > 25,
          'The held tile has already landed: ' + beforeContact,
        );
      });
      await settled(phone);
      assert(await submit.isEnabled());
      const replay = await field(phone).evaluateHandle((root) => {
        let repeated = false;
        const observer = new MutationObserver((changes) => {
          for (const change of changes)
            for (const node of change.addedNodes)
              if (node instanceof Element && node.matches('.rm-transfer'))
                repeated = true;
        });
        observer.observe(root, { childList: true });
        return () => {
          observer.disconnect();
          return repeated;
        };
      });
      await phone.commit(submit, { observer: admin });
      await together();
      assert.equal(
        await replay.evaluate((check) => check()),
        false,
        'The submitted draft must not fly from the rack again',
      );
      await replay.dispose();
      for (let i = 0; i < 3; i++) await act(actor(), { type: 'draw' });
      await together();
      assert.equal(actor(), first);
      const revision = host().revision;
      const saves = submissions();
      await tile(original[3]).tap();
      await field(phone)
        .getByRole('button', { name: /定位选牌/ })
        .tap();
      assert.equal(
        await tile(original[3]).evaluate((el) => el === document.activeElement),
        true,
      );
      const separate = button(phone, '拆开');
      await separate.tap();
      await settled(phone);
      const seam = field(phone).locator('.rm-seam');
      await seam.waitFor();
      assert.equal(await seam.locator('[data-cut=true]').count(), 1);
      assert.equal(
        await field(phone).locator('[data-invalid=true]').count(),
        1,
      );
      assert.equal(await field(phone).locator('[data-mark=moved]').count(), 4);
      assert.equal(
        await field(admin).locator('[data-mark=moved],.rm-seam').count(),
        0,
      );
      assert.equal(current().table.length, 1);
      assert(await submit.isDisabled());
      await measure(phone, 'cut');
      await phone.page.setViewportSize({ width: 568, height: 320 });
      await measure(phone, 'cut-small');
      for (const pos of [3, 4]) {
        await seam
          .getByRole('button', { name: '定位原组第' + pos + '张' })
          .tap();
        assert.equal(
          await tile(original[pos - 1]).evaluate(
            (el) => el === document.activeElement,
          ),
          true,
        );
      }
      assert.equal(submissions(), saves);
      await phone.page.setViewportSize({ width: 844, height: 390 });
      const undo = await watchMotion(
        phone,
        '.rm-transfer',
        ['rm-snap', 'rm-wait'],
        38,
        '.rm-table',
      );
      await button(phone, '撤销').tap();
      await undo(env, 'undo', revision);
      await settled(phone);
      assert.equal(await seam.count(), 0);
      equal(
        await ids(table(phone)),
        original,
        'Undo must restore the original single meld',
      );
      assert.equal(await field(phone).locator('.rm-set').count(), 1);
      assert.equal(
        await tile(original[3]).getAttribute('aria-pressed'),
        'true',
      );
      await separate.tap();
      for (const id of ['orange-12-b', 'red-12-a']) await tile(id).tap();
      await button(phone, '放入第 2 组，可成组').tap();
      assert(await submit.isEnabled());
      await measure(phone, 'rebuilt');
      assert.equal(await field(phone).locator('[data-mark=draft]').count(), 2);
      assert.equal(await field(phone).locator('[data-mark=moved]').count(), 4);
      assert.equal(host().revision, revision);
      assert.equal(submissions(), saves);
      const land = await watchMotion(
        admin,
        '.rm-transfer',
        ['rm-land', 'rm-wait'],
        122,
        '.rm-table',
      );
      await phone.commit(submit, { observer: admin });
      await land(env, 'land', host().revision, ({ animated }) =>
        assert.equal(animated.filter((n) => n === 'rm-land').length, 2),
      );
      await together();
      assert.equal(submissions(), saves + 1);
      assert.equal(host().revision, revision + 1);
      assert.equal(current().table.length, 2);
      assert.equal(current().self, null);
      assert.equal(await seen(spectator).count(), 0);
      for (const c of [admin, phone, spectator]) {
        assert.equal(await field(c).locator('[data-mark=placed]').count(), 2);
        assert.equal(
          await field(c).locator('[data-mark=moved] .rm-link').count(),
          4,
        );
        equal(
          (await ids(table(c))).sort(),
          current()
            .table.flatMap((g) => g.tiles.map((p) => p.tileId))
            .sort(),
          'Each projection has exactly the saved groups',
        );
        await measure(c, 'saved');
      }
      assert.equal(
        await field(admin)
          .locator('.rm-rack,.rm-gap,.rm-seam,[data-mark=draft]')
          .count(),
        0,
      );
      env.report.regroup = {
        old: 4,
        placed: 2,
        saves: 1,
        undo: true,
        clients: 3,
      };
    },
  );
});
