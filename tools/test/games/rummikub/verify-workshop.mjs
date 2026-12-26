import {
  checkDraftRotation,
  verifyTable,
  withTable,
} from '../../support/source-table.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { paintedTable } from '../../support/table-scene.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import * as game from '../../../../games/rummikub/index.ts';
function layout(root) {
  const rects = [
    ...root.querySelectorAll('[data-own-rack] button[data-tile-id]'),
  ].map((el) => el.getBoundingClientRect());
  return {
    rack: rects.length,
    boardModels: root.querySelectorAll(
      '.rk-table[data-physical] [data-tile-id][data-physical]',
    ).length,
    rackModels: root.querySelectorAll(
      '[data-own-rack] [data-tile-id][data-physical]',
    ).length,
    selectedModels: root.querySelectorAll('[data-selected=true][data-physical]')
      .length,
    bounds: [
      '.rk-table',
      '.rk-workspace-scroll',
      '.rk-rack-section',
      '[data-own-rack]',
      '[data-own-rack] [data-tile-id]',
    ].map((selector) => {
      const el = root.querySelector(selector);
      if (!el) return null;
      const { x, y, width, height } = el.getBoundingClientRect();
      return [
        selector,
        el.hasAttribute('data-physical'),
        getComputedStyle(el).display,
        x,
        y,
        width,
        height,
      ];
    }),
    small: rects.filter((b) => b.width < 44 || b.height < 44).length,
    publicTiles: root.querySelectorAll('[data-saved-table] [data-tile-id]')
      .length,
    overflow:
      root.ownerDocument.documentElement.scrollWidth -
      root.ownerDocument.defaultView.innerWidth,
  };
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
      const actor = tokens.find(
        (t) => view(t).self.seatId === host().gameView.turnSeat,
      );
      const ready = (role, seat) =>
        paintedTable(env.report, open, role, seat, '.rk-table');
      const desk = await ready(
          'desktop',
          tokens.find((t) => t !== actor),
        ),
        phone = await ready('phone', actor),
        admin = await ready('host');
      const all = [admin, desk, phone];
      const sync = () => Promise.all(all.map((c) => c.sync()));
      const snap = async (c, name) => {
        const b = await c.capture(name, layout);
        assert(b.overflow <= 1);
        assert.equal(b.small, 0);
        if (c === admin) assert.equal(b.rack, 0);
        if (c === admin && name === 'placed') assert.equal(b.boardModels, 3);
        if (c === phone && name === 'start')
          assert.equal(b.rackModels, 14, JSON.stringify(b));
        if (c === phone && name === 'valid')
          assert.equal(b.boardModels, 3, JSON.stringify(b));
      };
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      await phone.frame.locator('[data-turn-workshop]').waitFor();
      const before = committed();
      const rev = host().revision;
      for (const c of all) await snap(c, 'start');
      const felt = await desk.measureScreen((root) => {
        const empty = root
          .querySelector('.rk-empty-table')
          .getBoundingClientRect();
        const table = root
          .querySelector('[data-saved-table]')
          .getBoundingClientRect();
        return empty.height / table.height;
      });
      assert(felt > 0.83, 'Waiting inlay should occupy the felt, got ' + felt);
      const attempts = submissions();
      const rack = phone.frame.locator('[data-own-rack] [data-tile-id]');
      const order = () =>
        rack.evaluateAll((nodes) => nodes.map((el) => el.dataset.tileId));
      const original = await order();
      assert.equal(original.length, 14);
      const arrange = phone.frame.getByRole('button', { name: '整理牌架' });
      await arrange.tap();
      const input = await phone.page.context().newCDPSession(phone.page);
      const touch = (type, point) =>
        input.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: point ? [point] : [],
        });
      const ghost = phone.frame.locator('.rk-floating-tile');
      const drag = async () => {
        await rack.first().scrollIntoViewIfNeeded();
        const a = await rack.first().boundingBox(),
          b = await rack.nth(2).boundingBox();
        const x = b.x + b.width * 0.82,
          y = b.y + b.height / 2;
        await touch('touchStart', {
          x: a.x + a.width / 2,
          y: a.y + a.height / 2,
        });
        await touch('touchMove', { x, y });
        await ghost.waitFor();
        const bounds = await ghost.locator('.rk-tile').boundingBox();
        assert(
          bounds.y + bounds.height < y,
          'Dragged piece must clear the fingertip',
        );
        assert.equal(await phone.frame.locator('.rk-tile--insert').count(), 1);
      };

      // A tap to inspect the arrangement mode cannot reorder a rack.
      await rack.nth(3).tap();
      assert.deepEqual(await order(), original);
      await drag();
      await snap(phone, 'lift');
      await touch('touchCancel');
      await ghost.waitFor({ state: 'detached' });
      assert.deepEqual(await order(), original);
      await drag();
      await phone.page.setViewportSize({ width: 660, height: 390 });
      await ghost.waitFor({ state: 'detached' });
      await touch('touchEnd');
      await phone.page.setViewportSize({ width: 844, height: 390 });
      await phone.measureScreen(layout);
      assert.deepEqual(await order(), original);
      await drag();
      await touch('touchEnd');
      await input.detach();
      await ghost.waitFor({ state: 'detached' });
      assert.deepEqual(await order(), [
        original[1],
        original[2],
        original[0],
        ...original.slice(3),
      ]);
      await rack.nth(2).press('Alt+ArrowLeft');
      await rack.nth(1).press('Alt+ArrowLeft');
      assert.deepEqual(await order(), original);
      await rack.first().press('Escape');
      assert.equal(await arrange.getAttribute('aria-pressed'), 'false');
      assert.equal(submissions(), attempts);
      env.report.rack = {
        drag: true,
        cancel: true,
        resize: true,
        keyboard: true,
        submissions: submissions() - attempts,
      };
      const hostAudio = await beginPlaybackSample(admin);
      const playerAudio = await beginPlaybackSample(phone);
      const stop = await Promise.all(all.map(beginFrameSample));
      const tiles = view(actor).gameView.self.rack.filter(
        (t) => t.value === 11,
      );
      assert.equal(new Set(tiles.map((t) => t.color)).size, 3);
      const submit = phone.frame.locator('[data-submit-turn]');
      const select = async () => {
        for (const tile of tiles)
          await phone.frame
            .locator('[data-own-rack] [data-tile-id="' + tile.id + '"]')
            .tap();
        await phone.frame
          .getByRole('button', { name: '建立新组', exact: true })
          .tap();
        assert(await submit.isEnabled());
      };
      await select();
      await phone.frame
        .getByRole('button', { name: '撤销', exact: true })
        .tap();
      assert(await submit.isDisabled());
      await select();
      assert.equal(host().revision, rev);
      assert.equal(host().gameView.self, null);
      assert.equal(host().gameView.table.length, 0);
      await snap(phone, 'valid');
      const draft = async () => ({
        rack: await order(),
        table: await phone.frame
          .locator('[data-draft-table] [data-tile-id]')
          .evaluateAll((nodes) => nodes.map((el) => el.dataset.tileId)),
        valid: await submit.isEnabled(),
      });
      const proposal = await draft();
      assert.equal(
        new Set([...proposal.rack, ...proposal.table]).size,
        original.length,
      );
      assert.equal(
        proposal.rack.length + proposal.table.length,
        original.length,
      );
      await checkDraftRotation(env, scene, phone, submissions, draft);
      assert.equal(submissions(), attempts);
      const db = new DatabaseSync(join(env.work, scene, 'room.sqlite'));
      try {
        db.exec(
          "CREATE TRIGGER block_tile BEFORE UPDATE OF data ON saves BEGIN SELECT RAISE(ABORT,'fixture rejection'); END",
        );
        await submit.tap();
        await phone.frame.getByText(/操作未确认保存/).waitFor();
        assert.deepEqual(committed(), before);
        assert.equal(await admin.frame.locator('.rk-saved').count(), 0);
        await snap(phone, 'rejected');
        assert.deepEqual(await hostAudio(), []);
        assert.deepEqual(await playerAudio(), []);
        const sound = phone.frame.locator('.rk-toolbar button[aria-pressed]');
        await phone.frame.getByRole('button', { name: '点击启用提示音' }).tap();
        await phone.frame
          .locator('.rk-toolbar button[aria-pressed=true]')
          .waitFor();
        await sound.tap();
        assert.equal(await sound.getAttribute('aria-pressed'), 'false');
        db.exec('DROP TRIGGER block_tile');
      } finally {
        db.close();
      }
      await phone.commit(submit, { revision: rev, observer: admin });
      await sync();
      assert.equal(host().revision, rev + 1);
      assert.equal(committed().table.length, 1);
      assert.equal(view(actor).gameView.self.rack.length, 11);
      assert.equal(host().gameView.latest.placedTileIds.length, 3);
      for (const c of all) await snap(c, 'placed');
      const saved = await hostAudio();
      env.report.playback = { saved, muted: await playerAudio() };
      assert.deepEqual(saved, [
        { muted: false, volume: 0.44, revision: rev + 1, result: 'started' },
      ]);
      assert.deepEqual(env.report.playback.muted, []);
      assert.equal(
        await phone.frame
          .locator('.rk-screen')
          .evaluate(
            (el) =>
              el
                .getAnimations({ subtree: true })
                .filter((a) => a instanceof CSSAnimation).length,
          ),
        0,
      );
      env.report.frames = await Promise.all(stop.map((f) => f()));
      const current = host().revision;
      for (const [width, height] of [
        [1280, 720],
        [1920, 1080],
        [3840, 2160],
        [1280, 720],
      ]) {
        await admin.page.setViewportSize({ width, height });
        const geometry = await admin.measureScreen((root) => {
          const table = root.querySelector('[data-saved-table]');
          const group = table.querySelector('[data-sequence="1"]');
          const tile = group.querySelector('[data-tile-id]');
          const m = group.getBoundingClientRect(),
            b = table.getBoundingClientRect(),
            t = tile.getBoundingClientRect();
          return {
            width: t.width,
            height: t.height,
            mode: table.dataset.rkShelves,
            offset: Math.hypot(
              m.left + m.width / 2 - b.left - b.width / 2,
              m.top + m.height / 2 - b.top - b.height / 2,
            ),
            contained:
              m.left > b.left &&
              m.right < b.right &&
              m.top > b.top &&
              m.bottom < b.bottom,
            visible: b.bottom <= innerHeight && b.top >= 0,
          };
        });
        assert(
          geometry.mode &&
            geometry.offset < 2 &&
            geometry.contained &&
            geometry.visible,
          JSON.stringify(geometry),
        );
        assert(
          geometry.width >= width * (width === 3840 ? 0.05 : 0.07),
          JSON.stringify(geometry),
        );
        (env.report.shelves ??= []).push({
          ...geometry,
          outerWidth: width,
          outerHeight: height,
        });
        if (width > 1280)
          await admin.capture('display-' + width + 'x' + height, layout);
      }
      assert.deepEqual(env.report.shelves[0], env.report.shelves.at(-1));
      assert.equal(host().revision, current);
      await phone.page.reload();
      await phone.sync();
      assert.equal(await phone.frame.locator('.rk-saved').count(), 0);
      await send(hostToken, {
        type: 'rollback',
        checkpointId: host().history.at(-1).id,
      });
      await sync();
      assert.deepEqual(committed(), before);
      assert.deepEqual(await hostAudio(), saved);
      assert.equal(
        await phone.frame
          .locator('.rk-toolbar button[aria-pressed]')
          .getAttribute('aria-pressed'),
        'false',
      );
      assert.equal(
        await phone.frame
          .locator('[data-own-rack] button[data-tile-id]')
          .count(),
        14,
      );
      assert.equal(await phone.frame.locator('.rk-selected-order').count(), 0);
      assert.equal(await admin.frame.locator('.rk-saved').count(), 0);
      env.report.checks = {
        draftPrivate: true,
        opening: 33,
        undo: true,
        rejection: true,
        retryOnce: true,
        synced: 3,
        rollback: true,
      };
    },
  );
});
