import assert from 'node:assert/strict';
import * as game from '../../../../games/modern-art/index.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { phoneBox, phoneTable } from '../../support/viewport-matrix.mjs';

const names = ['青梅', '栗子', '橙子'];
async function aim(page) {
  await page.locator('.interaction-orb').focus();
  await page.keyboard.down('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.up('Enter');
  await page.locator('.interaction-aim').waitFor();
}
async function center(target) {
  const box = await target.boundingBox();
  assert(box);
  return [box.x + box.width / 2, box.y + box.height / 2];
}
async function verify(env) {
  await withTable(
    env,
    { game, names, scene: 'lobby', lobby: true, seed: 19 },
    async ({ open, host, submissions, tokens }) => {
      const h = (await open('host')).page;
      const remove = h.locator('.room-table__remove').first();
      await remove.focus();
      await h.keyboard.press('Enter');
      const cancel = h
        .locator('.decision-dialog')
        .getByRole('button', { name: '取消', exact: true });
      await cancel.waitFor();
      assert(
        await cancel.evaluate((el) => {
          const style = getComputedStyle(el);
          const pad =
            parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth);
          const rect = el.getBoundingClientRect();
          const area = el.parentElement.getBoundingClientRect();
          return (
            el === document.activeElement &&
            pad > 0 &&
            rect.left - pad >= area.left &&
            rect.bottom + pad <= area.bottom
          );
        }),
      );
      await cancel.click();
      const p = (await open('phone', tokens[0])).page;
      const ready = p.getByRole('button', { name: '取消准备', exact: true });
      await ready.waitFor();
      const before = [host().revision, submissions()];
      await aim(p);
      const overlay = p.locator('.interaction-aim');
      await ready.focus();
      await p.keyboard.press('Enter');
      await p.keyboard.press('Space');
      await p.keyboard.press('Tab');
      assert(
        await overlay
          .locator('button')
          .evaluate((el) => document.activeElement === el),
      );
      await p.keyboard.press('Escape');
      await overlay.waitFor({ state: 'detached' });
      await aim(p);
      await p.setViewportSize(phoneBox);
      await p.locator('.phone-orientation-guard[open]').waitFor();
      await p.setViewportSize(phoneTable);
      await p
        .locator('.phone-orientation-guard')
        .waitFor({ state: 'detached' });
      assert.equal(await overlay.count(), 0);
      assert.deepEqual([host().revision, submissions()], before);
      await aim(p);
      // A resize notification can arrive after the guard has gone and input
      // has resumed. Only a change in the gesture's coordinates cancels it.
      await p.evaluate(() => window.dispatchEvent(new Event('resize')));
      assert(await overlay.isVisible(), 'late resize cancelled the new aim');
      await p.touchscreen.tap(...(await center(ready)));
      await p
        .locator('.interaction-shot')
        .first()
        .waitFor({ state: 'attached' });
      await ready.waitFor();
      const orb = p.locator('.interaction-orb');
      await p.mouse.move(...(await center(orb)));
      await p.mouse.down();
      await p.evaluate(() => window.dispatchEvent(new Event('resize')));
      const wheel = p.locator('.interaction-wheel');
      await wheel.waitFor();
      await p.setViewportSize({ width: 740, height: 360 });
      await wheel.waitFor({ state: 'detached' });
      await p.mouse.up();
      assert.equal(await overlay.count(), 0);
      await aim(p);
      await p.setViewportSize(phoneTable);
      await overlay.waitFor({ state: 'detached' });
      assert.deepEqual([host().revision, submissions()], before);
      await p.evaluate(() => {
        window.leaked = 0;
        document
          .querySelector('.room-root')
          .addEventListener('click', () => window.leaked++, true);
      });
      await aim(p);
      await p.locator('.interaction-aim button').tap();
      await p.locator('.interaction-aim').waitFor({ state: 'detached' });
      assert.equal(await p.evaluate(() => window.leaked), 0);
      assert.deepEqual([host().revision, submissions()], before);
      await ready.tap();
      await p
        .getByRole('button', { name: '我准备好了', exact: true })
        .waitFor();
      assert.equal(submissions(), before[1] + 1);
      const turn = (await open('phone', null, { entryPortrait: true })).page;
      const guard = turn.locator('.phone-orientation-guard[open]');
      await guard.waitFor();
      const real = await turn.evaluate(() => {
        // Mutate the live orientation object captured at mount, so this
        // exercises the rejection path on the original fullscreen controller.
        window.lockRequests = 0;
        const stale = screen.orientation ?? new EventTarget();
        Object.defineProperties(stale, {
          type: { value: 'portrait-primary', configurable: true },
          lock: {
            value: async () => {
              window.lockRequests++;
              throw new DOMException('fixture', 'NotSupportedError');
            },
            configurable: true,
          },
        });
        if (!screen.orientation)
          Object.defineProperty(screen, 'orientation', {
            value: stale,
            configurable: true,
          });
        return !!document.fullscreenEnabled;
      });
      await guard.locator('button').tap();
      await guard.getByText(/手动横放/).waitFor();
      if (real)
        assert(
          await turn.evaluate(
            () => document.fullscreenElement === document.documentElement,
          ),
        );
      assert(
        await guard.evaluate((el) => {
          const room = document.querySelector('[data-player-root]');
          return (
            room.inert &&
            getComputedStyle(room).opacity === '0' &&
            el.contains(
              document.elementFromPoint(innerWidth / 2, innerHeight / 2),
            )
          );
        }),
      );
      // Chromium cannot change native window bounds in actual fullscreen.
      if (real) {
        assert.equal(await turn.evaluate(() => window.lockRequests), 1);
        await turn.evaluate(() => document.exitFullscreen());
      }
      await turn.setViewportSize(phoneTable);
      await guard.waitFor({ state: 'detached' });
      await turn.locator('#nickname').fill('雪梨');
      await turn.setViewportSize(phoneBox);
      await guard.waitFor();
      await turn.setViewportSize(phoneTable);
      await guard.waitFor({ state: 'detached' });
      assert.equal(await turn.locator('#nickname').inputValue(), '雪梨');
      await turn.addInitScript(() => {
        Object.defineProperty(navigator, 'userAgent', {
          value: navigator.userAgent + ' MicroMessenger/8.0',
        });
        Object.defineProperty(document, 'fullscreenEnabled', { value: false });
        Object.defineProperty(screen, 'orientation', {
          value: { type: 'portrait-primary' },
        });
      });
      await turn.setViewportSize(phoneBox);
      await turn.reload();
      await guard.getByText(/微信.*浏览器/).waitFor();
      await guard.locator('button').tap();
      await guard.getByText(/手动横放/).waitFor();
      await turn.setViewportSize(phoneTable);
      await guard.waitFor({ state: 'detached' });
      await turn.locator('#nickname').waitFor();
      env.report.fullscreen = real;
    },
  );
  await withTable(
    env,
    { game, names, scene: 'gallery', seed: 19, surface: 'flat' },
    async ({ open, tokens, submissions }) => {
      const p = (await open('phone', tokens[0])).page;
      const button = (label) =>
        p.locator('.ma-nav [aria-label="' + label + '"]');
      await button('行情').waitFor();
      const before = submissions();
      await aim(p);
      const [x, y] = await center(button('行情'));
      await p.touchscreen.tap(x, y);
      const shot = p.locator('.interaction-shot').first();
      await shot.waitFor({ state: 'attached' });
      const hit = await shot.evaluate((el) =>
        ['--hit-x', '--hit-y'].map((k) =>
          parseFloat(el.style.getPropertyValue(k)),
        ),
      );
      assert(Math.abs(hit[0] - x) < 2 && Math.abs(hit[1] - y) < 2);
      assert.equal(await p.locator('.ma-ledger').count(), 0);
      const desk = await open('desktop', tokens[1], { surface: 'spatial' });
      const admin = await open('host', undefined, { surface: 'spatial' });
      for (const [client, width] of [
        [p, 568],
        [p, 740],
        [p, 844],
        [desk.page, 1280],
        [admin.page, 1280],
      ]) {
        const touch = client === p;
        const activate = (target) => (touch ? target.tap() : target.click());
        const labels = ['行情', '馆藏', '记录'];
        if (client !== admin.page) labels.unshift('手牌');
        else
          assert.equal(
            await client.locator('.ma-nav [aria-label="手牌"]').count(),
            0,
          );

        await client.setViewportSize({
          width,
          height: !touch
            ? 720
            : width === 568
              ? 320
              : width === 740
                ? 360
                : 390,
        });
        for (const label of labels) {
          await activate(
            client.locator('.ma-nav [aria-label="' + label + '"]'),
          );
          const page = client.locator('.ma-page');
          await page.waitFor();
          const result = await page.evaluate((el) => {
            el.scrollTop = el.scrollHeight;
            const frame = el.getBoundingClientRect();
            return {
              top: frame.top,
              bottom: frame.bottom,
              remaining: el.scrollHeight - el.clientHeight - el.scrollTop,
              height: innerHeight,
              extra: el.scrollWidth - el.clientWidth,
              scroll: el.scrollTop,
            };
          });
          assert(
            result.top >= 0 &&
              result.bottom <= result.height + 1 &&
              result.remaining <= 1 &&
              result.extra <= 1,
            JSON.stringify({ width, label, result }),
          );
          if (label === '手牌' && width === 568) assert(result.scroll > 0);
          await activate(client.locator('.ma-ledger header button').last());
          await page.waitFor({ state: 'hidden' });
        }
      }
      assert.equal(submissions(), before);
    },
  );
}
await verifyTable('modern-art', verify);
