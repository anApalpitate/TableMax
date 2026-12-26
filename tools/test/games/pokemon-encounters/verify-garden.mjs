import assert from 'node:assert/strict';
import * as game from '../../../../games/pokemon-encounters/index.ts';
import {
  checkDraftRotation,
  verifyTable,
  withTable,
} from '../../support/source-table.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { paintedTable } from '../../support/table-scene.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { withBlockedSave } from '../../support/blocked-save.mjs';

function layout(root) {
  const all = (q) => [...root.querySelectorAll(q)];
  const slots = all('.game-seats .pokemon-board .card-slot');
  const backs = all('.pokemon-board .pokemon-card.back');
  const faces = all('.pokemon-board .pokemon-card.face > img');
  return {
    count: slots.length,
    cardModels: all('.game-seats .card-slot .card-surface[data-physical]')
      .length,
    stands: all(
      '.game-seats [data-physical].game-seat,.game-seats [data-physical].pokemon-board',
    ).length,
    backs: backs.length,
    exposed: backs.filter(
      (b) =>
        b.dataset.category ||
        b.querySelector('img,svg,.card-name,.card-value,.ability-mark'),
    ).length,
    minWidth: Math.min(...slots.map((b) => b.getBoundingClientRect().width)),
    art: faces.map((img) => {
      const r = img.getBoundingClientRect();
      return [Math.round(r.width), Math.round(r.height)];
    }),
    overflow: root.ownerDocument.documentElement.scrollWidth - innerWidth,
    motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    privatePeek: all('.private-peek').length,
  };
}
await verifyTable('pokemon-encounters', async (env) => {
  const scene = 'garden';
  await withTable(
    { ...env, matrix: true },
    {
      scene,
      game,
      seed: 784,
      names: ['杏子', '桃子', '青柠', '小栗', '向日葵', '橘子'],
    },
    async ({
      host,
      view,
      act,
      send,
      hostToken,
      open,
      tokens,
      committed,
      retryLast,
      submissions,
    }) => {
      const table = () => host().gameView;
      const current = tokens.find(
        (t) => view(t).self.seatId === table().turnSeat,
      );
      const next = tokens[(tokens.indexOf(current) + 1) % tokens.length];
      const ready = (role, token) =>
        paintedTable(env.report, open, role, token, '.game-table');
      const phone = await ready('phone', current),
        desk = await ready('desktop', next),
        admin = await ready('host');
      const clients = [admin, desk, phone];
      const sync = () => Promise.all(clients.map((c) => c.sync()));
      const snap = async (c, label) => {
        const m = await c.capture(label, layout);
        assert.equal(m.exposed, 0);
        assert.equal(m.privatePeek, 0);
        assert.ok(m.overflow <= 1);
        assert.equal(m.count, c === admin ? 36 : 6);
        if (label === 'draw') {
          assert.equal(m.cardModels, m.count, c.device + JSON.stringify(m));
          assert.equal(
            m.stands,
            c === admin ? 6 : 1,
            c.device + JSON.stringify(m),
          );
        }
        if (c !== admin) assert(m.minWidth >= 44);
      };
      const slot = (c, n) => c.frame.locator('button.card-slot').nth(n);
      const confirm = (c) => c.frame.locator('.confirm-action');
      const save = async (c, b) => {
        const rev = host().revision;
        await c.commit(b);
        await sync();
        assert.equal(host().revision, rev + 1);
      };
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      await phone.frame.locator('.pokemon-player').waitFor();
      const before = committed();
      await slot(phone, 1).tap();
      await phone.frame.getByRole('button', { name: '取消卡片选择' }).tap();
      assert(await confirm(phone).isDisabled());
      assert.deepEqual(committed(), before);
      await slot(phone, 1).tap();
      await save(phone, confirm(phone));
      for (const t of tokens)
        if (t !== current) await act(t, { type: 'initial-flip', slot: 1 });
      await sync();
      assert.equal(table().phase, 'draw');
      assert.equal(table().deckCount, 19);
      for (const c of clients) await snap(c, 'draw');
      const samples = await Promise.all(clients.map(beginFrameSample));
      const hear = await beginPlaybackSample(admin);
      const deck = (c) => c.frame.locator('button[data-pile-anchor=deck]');
      await save(phone, deck(phone));
      assert.equal(table().held.categoryId, 'special-snorlax');
      await snap(admin, 'taken');
      await snap(phone, 'taken');
      await slot(phone, 4).tap();
      await snap(phone, 'choice');
      const basis = committed();
      const at = host().revision;
      const heard = await hear();
      await withBlockedSave(env, scene, async () => {
        await confirm(phone).tap();
        await phone.frame.getByText(/操作未确认保存/).waitFor();
        assert.equal(host().revision, at);
        assert.deepEqual(committed(), basis);
        assert.equal(await slot(phone, 4).getAttribute('aria-pressed'), 'true');
        await snap(phone, 'failure');
        assert.equal((await hear()).length, heard.length);
      });
      await save(phone, confirm(phone));
      assert.equal(table().phase, 'snorlax-choice');
      await retryLast(current, { type: 'replace', slot: 4 });
      assert.equal(host().revision, at + 1);
      await slot(phone, 4).tap();
      await snap(phone, 'first');
      assert(await confirm(phone).isDisabled());
      await slot(phone, 1).tap();
      assert.equal(await slot(phone, 4).getAttribute('data-pick-order'), '1');
      assert.equal(await slot(phone, 1).getAttribute('data-pick-order'), '2');
      await slot(phone, 1).tap();
      assert(await confirm(phone).isDisabled());
      assert.equal(await slot(phone, 4).getAttribute('aria-pressed'), 'true');
      await slot(phone, 1).tap();
      await snap(phone, 'pair');
      assert.equal(await phone.frame.locator('.garden-pair-map').count(), 1);
      for (const client of [admin, desk]) {
        assert.equal(
          await client.frame
            .locator('.garden-pair-map,.garden-study [data-order]')
            .count(),
          0,
        );
      }
      const pair = () =>
        phone.frame
          .locator('button[data-pick-order]')
          .evaluateAll((nodes) =>
            nodes.map((n) => [n.dataset.slot, n.dataset.pickOrder]),
          );
      await checkDraftRotation(env, scene, phone, submissions, pair);
      for (const [width, height] of [
        [568, 320],
        [660, 390],
        [740, 360],
        [844, 390],
      ]) {
        await phone.page.setViewportSize({ width, height });
        await snap(phone, 'pair-' + width + 'x' + height);
        assert.equal(await slot(phone, 4).getAttribute('data-pick-order'), '1');
        assert.equal(await slot(phone, 1).getAttribute('data-pick-order'), '2');
        assert(await confirm(phone).isEnabled());
        const inset = await phone.frame
          .locator('.garden-pair-map')
          .evaluate((el) => {
            const b = el.getBoundingClientRect(),
              p = el.closest('.submit-choice').getBoundingClientRect();
            return {
              marks: el.querySelectorAll('rect').length,
              inside:
                b.width > 0 &&
                b.left >= p.left &&
                b.right <= p.right &&
                b.top >= p.top &&
                b.bottom <= p.bottom,
              images: el.querySelectorAll('image,img').length,
            };
          });
        assert.deepEqual(inset, { marks: 6, inside: true, images: 0 });
      }
      const a = committed().boards[table().turnSeat];
      await save(phone, confirm(phone));
      const b = committed().boards[view(current).self.seatId];
      assert.deepEqual(b[1], a[4]);
      assert.deepEqual(b[4], a[1]);
      assert.equal(table().turnSeat, view(next).self.seatId);
      await snap(admin, 'swapped');
      await snap(phone, 'waiting');
      env.report.playback = { beforeMute: await hear() };
      assert.deepEqual(
        env.report.playback.beforeMute.map((event) => event.volume),
        [0.45, 0.32, 0.45],
      );
      assert.equal(
        new Set(env.report.playback.beforeMute.map((e) => e.revision)).size,
        env.report.playback.beforeMute.length,
      );
      assert(
        env.report.playback.beforeMute.every((e) => e.result === 'started'),
      );
      assert(
        env.report.playback.beforeMute.some(
          (event) => event.result === 'started',
        ),
      );
      const mute = admin.frame.getByRole('button', { name: /提示音已开启/ });
      await mute.click();
      await admin.frame.getByRole('button', { name: /提示音已静音/ }).waitFor();
      const mutedAt = (await hear()).length;
      await save(desk, deck(desk));
      assert.equal(table().held.categoryId, 'special-charizard');
      await slot(desk, 0).click();
      await save(desk, confirm(desk));
      assert.equal(table().phase, 'charizard-choice');
      assert(await slot(desk, 0).isDisabled());
      assert(await slot(desk, 1).isDisabled());
      await slot(desk, 2).focus();
      await desk.page.keyboard.press('ArrowDown');
      await desk.page.keyboard.press('Enter');
      assert.equal(await slot(desk, 5).getAttribute('aria-pressed'), 'true');
      await desk.page.keyboard.press('Escape');
      assert(await confirm(desk).isDisabled());
      await slot(desk, 5).click();
      await snap(desk, 'peek-target');
      const study = desk.frame.locator('.garden-study');
      assert.equal(
        await study.locator('button[data-order="1"]').textContent(),
        '6',
      );
      assert.equal(await study.locator('img,[data-slot]').count(), 0);
      assert.equal(await admin.frame.locator('.garden-study').count(), 0);
      const beforeShortcut = submissions();
      const shortcut = study.locator('button[data-study-slot="5"]');
      assert.equal(await study.locator('button:enabled').count(), 4);
      await shortcut.click();
      assert(await confirm(desk).isDisabled());
      await shortcut.click();
      assert.equal(await slot(desk, 5).getAttribute('aria-pressed'), 'true');
      assert.equal(submissions(), beforeShortcut);
      assert(
        await shortcut.evaluate(
          (el) => el.getBoundingClientRect().height >= 44,
        ),
      );
      const countAtResize = submissions(),
        heldRev = host().revision;
      for (const [width, height, mode] of [
        [650, 900, 'L'],
        [740, 360, 'L'],
        [1280, 720, 'L'],
      ]) {
        await desk.page.setViewportSize({ width, height });
        await desk.frame
          .locator('.pokemon-screen[data-layout="' + mode + '"]')
          .waitFor();
        await desk.measureScreen(layout);
        const focus = await slot(desk, 5).evaluate(
          (el) => el.ownerDocument.activeElement === el,
        );
        assert(
          focus,
          'Keyboard focus follows the selected public position in ' + mode,
        );
        assert.equal(await slot(desk, 5).getAttribute('aria-pressed'), 'true');
        assert.equal(submissions(), countAtResize);
        assert.equal(host().revision, heldRev);
      }
      env.report.focusRoundTrip = true;
      const prePeek = committed();
      // Never capture the private card, including on automatic failure screenshots.
      try {
        await save(desk, confirm(desk));
        await desk.frame.locator('.private-peek').waitFor();
        assert.equal(view(next).gameView.peek.slot, 5);
        assert.equal(table().peek, null);
        // The peek is confined to the private workbench. The chosen tile
        // remains a genuine card back across resize and session restoration.
        const secret = () => desk.frame.locator('.private-peek');
        await desk.page.setViewportSize({ width: 1920, height: 1080 });
        await secret().waitFor();
        assert.equal(
          await desk.frame.locator('.player-field .private-peek').count(),
          0,
        );
        assert.equal(
          await desk.frame
            .locator('.player-field .pokemon-board .card-slot')
            .nth(5)
            .locator('.back')
            .count(),
          1,
        );
        const desktopSample = await samples[1]();
        await desk.page.reload();
        await secret().waitFor();
        env.report.desktopBeforeReload = desktopSample;
        samples[1] = await beginFrameSample(desk);
        assert.equal(await secret().count(), 1);
        assert.equal(
          await desk.frame
            .locator('.saved-action-trails,.ability-entrance')
            .count(),
          0,
        );
        await desk.page.setViewportSize({ width: 1280, height: 720 });
        assert.equal(view(current).gameView.peek, null);
        assert.equal(await admin.frame.locator('.private-peek').count(), 0);
        assert.equal(await phone.frame.locator('.private-peek').count(), 0);
        await save(desk, desk.frame.locator('.close-peek-action'));
        await desk.frame
          .locator('.private-peek')
          .waitFor({ state: 'detached' });
      } catch (error) {
        await desk.page.close();
        throw error;
      }
      const checkpoint = host().history.at(-2);
      assert(checkpoint);
      env.report.frames = await Promise.all(samples.map((f) => f()));
      await send(hostToken, { type: 'rollback', checkpointId: checkpoint.id });
      await sync();
      assert.deepEqual(committed(), prePeek);
      await desk.page.reload();
      await desk.sync();
      assert.equal(await desk.frame.locator('.private-peek').count(), 0);
      assert.equal(await desk.frame.locator('.card-slot.selected').count(), 0);
      assert.equal((await hear()).length, mutedAt);
      env.report.checks = {
        cancel: true,
        rejected: true,
        retained: true,
        dedup: true,
        swap: true,
        privatePeek: true,
        keyboard: true,
        rollback: true,
        muted: true,
      };
    },
  );
});
