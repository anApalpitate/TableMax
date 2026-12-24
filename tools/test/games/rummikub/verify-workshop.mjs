import { verifyTable, withTable } from '../../support/source-table.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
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
    env,
    { game, scene, seed: 15, names: ['黄梨', '星月', '晨风', '西瓜'] },
    async ({ host, view, open, send, tokens, hostToken, committed }) => {
      const actor = tokens.find(
        (t) => view(t).self.seatId === host().gameView.turnSeat,
      );
      const desk = await open(
          'desktop',
          tokens.find((t) => t !== actor),
        ),
        phone = await open('phone', actor),
        admin = await open('host');
      const all = [admin, desk, phone];
      const sync = () => Promise.all(all.map((c) => c.sync()));
      const snap = async (c, name) => {
        const b = await c.capture(name, layout);
        assert(b.overflow <= 1);
        assert.equal(b.small, 0);
        if (c === admin) assert.equal(b.rack, 0);
      };
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      await phone.frame.locator('[data-turn-workshop]').waitFor();
      const before = committed();
      const rev = host().revision;
      for (const c of all) await snap(c, 'start');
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
      await submit.tap();
      await admin.frame
        .locator('.room-root[data-room-revision="' + (rev + 1) + '"]')
        .waitFor();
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
