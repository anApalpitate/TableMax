import assert from 'node:assert/strict';
import { once } from 'node:events';
import { withTable, verifyTable } from '../support/source-table.mjs';
import { measureTableReading, names } from '../support/table-readability.mjs';
import { checkTablePaint } from '../support/table-scene.mjs';

async function inspectIconHints(client) {
  const p = client.page;
  const home = p.getByRole('link', { name: '返回大厅', exact: true });
  const menu = p
    .locator('.table-playfield header')
    .getByRole('button', { name: '游戏菜单', exact: true });
  const tooltip = p.locator('#tm-toolbar-hint');
  const gesture = await p.context().newCDPSession(p);
  const before = client.checkpoint();
  try {
    for (const button of [home, menu]) {
      const rect = await button.boundingBox();
      const pt = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      await gesture.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [pt],
      });
      try {
        await tooltip.waitFor();
      } finally {
        await gesture.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        });
      }
      await tooltip.waitFor();
      if (button === home) {
        assert.equal(await tooltip.textContent(), '返回大厅');
        await client.capture('hold', measureTableReading);
      }
      assert(await home.isVisible());
      assert.equal(await p.locator('.table-menu[open]').count(), 0);
      await p.keyboard.press('Escape');
      await tooltip.waitFor({ state: 'detached' });
      assert.equal(await p.locator('.table-menu[open]').count(), 0);
    }
    await menu.tap();
    await p.locator('.table-menu[open]').waitFor();
    await p.getByRole('button', { name: '关闭面板' }).last().tap();
    await p.locator('.table-menu[open]').waitFor({ state: 'detached' });
    await home.hover();
    await tooltip.waitFor();
    const r = await tooltip.boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 8 });
    await p.waitForTimeout(175);
    assert(await tooltip.isVisible(), 'Pointer can rest over the label');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.table-menu[open]').count(), 0);
    assert.deepEqual(client.checkpoint(), before);
  } finally {
    await gesture.detach();
  }
}

function visibility(root) {
  const check = (selector) => {
    const node = root.querySelector(selector);
    if (!node) return false;
    const b = node.getBoundingClientRect();
    return (
      b.width > 0 &&
      b.height > 0 &&
      node.contains(
        document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2),
      )
    );
  };
  return {
    notice: check('.table-notice'),
    home: check('.table-notice .tm-home'),
    menu: check('.table-notice button:last-of-type'),
    feedback: Boolean(
      root
        .querySelector('.table-feedback[data-reconnecting=true] .feedback')
        ?.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
    ),
    reading: Boolean(
      root.querySelector(
        '.table-playfield dialog[open],.table-playfield [aria-modal=true]',
      ),
    ),
  };
}

const logButtons = { uno: '本局记录', avalon: '圆桌纪事', manila: '航次账册' };
await verifyTable('catalog', async (env) => {
  for (const id of ['uno', 'avalon', 'manila', 'power-grid']) {
    const game = await import('../../../games/' + id + '/index.ts');
    await withTable(
      env,
      {
        game,
        seed: 117,
        scene: id,
        names: names.slice(0, id === 'avalon' ? 5 : 3),
      },
      async ({ host, hostToken, open, send, tokens, service, submissions }) => {
        if (host().paused) await send(hostToken, { type: 'resume' });
        await send(hostToken, { type: 'set-play-mode', mode: 'test' });
        // Test an interrupted private client on this isolated service only.
        const upgrade =
          id === 'uno'
            ? once(service.app.server, 'upgrade', {
                signal: AbortSignal.timeout(20000),
              })
            : null;
        const c = await open('phone', tokens[1]),
          p = c.page;
        await checkTablePaint(p, id, 'phone');
        await p.setViewportSize({ width: 568, height: 320 });
        const before = submissions();
        if (upgrade) {
          const [, peer] = await upgrade;
          const stop = (route) => route.abort();
          await p.route('**/socket.io/**', stop);
          try {
            peer.destroy();
            await p.locator('.table-feedback .feedback').waitFor();
            assert((await c.capture('lost', visibility)).feedback);
            await p.getByText('正在重连，连上后可继续操作').waitFor();
            assert(
              await p
                .locator('.table-feedback')
                .evaluate(
                  (el) =>
                    el.getBoundingClientRect().top >=
                    document
                      .querySelector('.table-playfield header')
                      .getBoundingClientRect().bottom -
                      1,
                ),
            );
          } finally {
            await p.unroute('**/socket.io/**', stop);
          }
          await p
            .locator('.table-feedback .feedback')
            .waitFor({ state: 'detached', timeout: 25000 });
          await c.capture('restored', measureTableReading);
          await inspectIconHints(c);
        }
        const header = p.locator('.table-playfield header');
        if (id === 'power-grid')
          await header.locator('.kw-progress').first().tap();
        else
          await header
            .getByRole('button', { name: logButtons[id], exact: true })
            .first()
            .tap();
        await p
          .locator('.table-playfield')
          .getByRole('dialog')
          .last()
          .waitFor();
        await send(hostToken, { type: 'pause' });
        await c.sync();
        await p.locator('.table-notice').waitFor();
        const paused = await c.capture('paused-reading', visibility);
        assert(
          paused.notice && paused.home && paused.menu,
          JSON.stringify(paused),
        );
        assert.equal(await p.locator('.table-resume').count(), 0);
        assert(
          await p
            .locator('.table-pause')
            .evaluate((el) => el.contains(document.activeElement)),
        );
        if (id === 'uno') {
          await p.keyboard.press('Escape');
          const panel = p.locator('dialog.table-menu[open]');
          await panel.waitFor();
          await panel
            .getByRole('button', { name: '关闭面板', exact: true })
            .tap();
          await p.locator('dialog.table-pause[open]').waitFor();
          await p.setViewportSize({ width: 320, height: 568 });
          await p.locator('dialog.phone-orientation-guard[open]').waitFor();
          await p
            .locator('dialog.table-pause[open]')
            .waitFor({ state: 'detached' });
          await p.setViewportSize({ width: 568, height: 320 });
          await p.locator('dialog.table-pause[open]').waitFor();
          const rotated = await c.measureScreen(visibility);
          assert(rotated.home && rotated.menu, JSON.stringify(rotated));
        }
        assert.equal(submissions(), before + 1);
        await send(hostToken, { type: 'resume' });
        await c.sync();
        await p.locator('.table-notice').waitFor({ state: 'detached' });
        await c.capture('after-reading', measureTableReading);
        assert.equal(submissions(), before + 2);
      },
    );
  }
});
