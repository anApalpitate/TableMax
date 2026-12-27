import assert from 'node:assert/strict';
import * as game from '../../../../games/manila/index.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { phoneBox, phoneTable } from '../../support/viewport-matrix.mjs';

function measure(root) {
  return {
    surface: root.querySelector('main')?.dataset.playerTable ?? 'box',
    width: innerWidth,
    height: innerHeight,
    overflow: document.documentElement.scrollWidth - innerWidth,
    instance: Boolean(root.dataset.roomInstance),
  };
}

await verifyTable('manila', async (env) => {
  await withTable(
    env,
    {
      game,
      scene: 'entry',
      seed: 9372,
      names: ['潮汐', '月白', '风铃'],
      lobby: true,
    },
    async ({ open, host, send, hostToken, tokens, view, submissions }) => {
      const first = await open('phone', tokens[0]);
      const guest = await open('phone', tokens[1]);
      const desktop = await open('desktop', tokens[2]);
      const admin = await open('host');
      const clients = [first, guest, desktop];
      const seats = tokens.map((t) => view(t).self.seatId);
      const docs = await Promise.all(
        clients.map((c) => c.frame.locator('html').elementHandle()),
      );
      const inert = (c) => c.page.locator('[data-player-root][inert]');
      const guard = (c, d) =>
        c.page.locator(
          '.phone-orientation-guard[open][data-turn-to=' + d + ']',
        );
      const visible = (c) => c.page.locator('[data-player-root]:not([inert])');
      const playable = (c) =>
        c.frame.locator(
          'html[data-horizontal-table][data-player-layout=wide]:not([data-table-obscured]) .mh-table[data-role=player]',
        );
      await first.frame.locator('.box-screen').waitFor();
      await first.capture('box', measure);
      const before = submissions();
      const preferences = first.frame.locator('.unified-settings-panel');
      await first.frame
        .getByRole('button', { name: '设置', exact: true })
        .tap();
      await preferences
        .getByRole('button', { name: '视频', exact: true })
        .tap();
      const optIn = preferences.getByRole('switch', { name: '立体桌面' });
      assert.equal(await optIn.getAttribute('aria-checked'), 'true');
      await optIn.tap();
      assert.equal(await optIn.getAttribute('aria-checked'), 'false');
      await optIn.evaluate((el) => el.blur());
      await first.frame.locator('.scene-preference').evaluate(async (node) => {
        await Promise.all(
          node
            .getAnimations({ subtree: true })
            .filter((a) => a.effect?.getTiming().iterations === 1)
            .map((a) => a.finished.catch(() => {})),
        );
      });
      await first.capture('light', measure);
      await first.page.keyboard.press('Escape');
      await preferences.waitFor({ state: 'detached' });
      await first.page.setViewportSize(phoneBox);
      await guard(first, 'landscape').waitFor();
      await inert(first).waitFor();
      await first.page.keyboard.press('Escape');
      await guard(first, 'landscape').waitFor();
      await first.page.setViewportSize(phoneTable);
      await visible(first).waitFor();
      assert.equal(submissions(), before);
      await guest.page.evaluate(() => {
        // A browser refusal must not lock the table or opt out other seats.
        window.requestCount = 0;
        Object.defineProperty(document, 'fullscreenEnabled', {
          value: true,
          configurable: true,
        });
        document.documentElement.requestFullscreen = async (options) => {
          window.requestCount++;
          window.navHint = options?.navigationUI;
          throw new DOMException('fixture', 'NotAllowedError');
        };
      });
      for (const c of [first, guest]) {
        await c.page.setViewportSize(phoneBox);
        await guard(c, 'landscape').waitFor();
      }
      await send(hostToken, { type: 'start' });
      if (host().paused) await send(hostToken, { type: 'resume' });
      await Promise.all([...clients, admin].map((c) => c.sync()));
      const started = submissions();
      for (const c of [first, guest]) {
        await guard(c, 'landscape').waitFor();
        await inert(c).waitFor();
        await c.frame
          .locator('html[data-table-obscured]')
          .waitFor({ state: 'attached' });
        assert.equal(
          c.page.workers().filter((w) => w.url().endsWith('/scene-worker.js'))
            .length,
          0,
        );
      }
      assert.equal(await guest.page.evaluate(() => window.requestCount), 0);
      await guest.page.getByRole('button', { name: '横屏并全屏' }).tap();
      await guest.page.getByText(/手动横放设备/).waitFor();
      assert.deepEqual(
        await guest.page.evaluate(() => [window.requestCount, window.navHint]),
        [1, 'hide'],
      );
      await guest.capture('turn', measure);
      for (const c of [first, guest]) {
        await c.page.setViewportSize(phoneTable);
        await visible(c).waitFor();
        await playable(c).waitFor();
        const m = await c.capture('table', measure);
        assert.equal(m.surface, 'landscape');
        assert.equal(m.width, 844);
        assert.equal(m.height, 390);
        assert(m.overflow <= 1);
      }
      await playable(desktop).waitFor();
      await admin.frame.locator('.mh-table[data-role=host]').waitFor();
      await first.frame
        .locator('main[data-quality=light] .mh-view[data-render=plain]')
        .waitFor();
      assert.equal(await first.frame.locator('.tm-pilot-stage').count(), 0);
      assert.equal(
        first.page.workers().filter((w) => w.url().endsWith('/scene-worker.js'))
          .length,
        0,
      );
      await guest.frame
        .locator(
          '.mh-view[data-render=stage] [data-frame=ready][data-drawn=yes] canvas[data-renderer]',
        )
        .waitFor({ timeout: 40000 });
      assert.equal(await first.frame.locator('.mh-offer').count(), 4);
      assert.equal(await guest.frame.locator('.mh-offer').count(), 4);
      assert.equal(host().gameView.self, null);
      assert.equal(await admin.frame.locator('[data-wallet-seat]').count(), 0);
      for (const [i, c] of clients.entries()) {
        assert.equal(
          await c.frame
            .locator('[data-wallet-seat]')
            .getAttribute('data-wallet-seat'),
          seats[i],
        );
      }
      assert.equal(submissions(), started);
      await guest.frame
        .getByRole('link', { name: '返回大厅', exact: true })
        .tap();
      assert.deepEqual(guest.page.viewportSize(), phoneTable);
      await visible(guest).waitFor();
      await guest.frame.getByRole('link', { name: '进入牌桌' }).tap();
      assert.equal(await guard(guest, 'landscape').count(), 0);
      assert.equal(await guest.page.evaluate(() => window.requestCount), 2);
      await guest.page.setViewportSize(phoneTable);
      await visible(guest).waitFor();
      await playable(guest).waitFor();
      assert.equal(submissions(), started);
      await send(hostToken, { type: 'end', returnToLobby: true });
      for (const c of [first, guest]) {
        assert.deepEqual(c.page.viewportSize(), phoneTable);
        assert.equal(await guard(c, 'landscape').count(), 0);
        await visible(c).waitFor();
        await c.frame.locator('.box-screen').waitFor();
      }
      await desktop.frame.locator('.box-screen').waitFor();
      for (const documentHandle of docs) {
        assert(
          await documentHandle.evaluate(
            (node) => node === document.documentElement,
          ),
        );
        await documentHandle.dispose();
      }
      assert.equal(submissions(), started + 1);
      assert.deepEqual(
        tokens.map((t) => view(t).self.seatId),
        seats,
      );
      env.report.entry = {
        seats: seats.length,
        sameDocument: true,
        manualRotation: true,
        boxRestored: true,
        isolatedPreference: true,
      };
    },
  );
});
