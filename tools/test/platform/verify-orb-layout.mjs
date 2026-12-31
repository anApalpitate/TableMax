import assert from 'node:assert/strict';
import { createGameRegistry } from '../../../apps/server/src/game-registry.ts';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { checkTablePaint } from '../support/table-scene.mjs';

function measure() {
  const button = document.querySelector('.interaction-orb');
  const rect = button.getBoundingClientRect();
  const field = document.querySelector(
    'main.spatial-table[data-table-active][data-player-table] .table-playfield',
  );
  const bounds = field.getBoundingClientRect();
  const menu = field.querySelector('header [aria-label="设置"]');
  const targets = new Set();
  for (const [dx, dy] of [
    [0, 0],
    [-15, 0],
    [15, 0],
    [0, 15],
    [0, -15],
  ]) {
    const stack = document.elementsFromPoint(
      rect.x + rect.width / 2 + dx,
      rect.y + rect.height / 2 + dy,
    );
    for (const element of stack) {
      const control = element.closest(
        'button,a,input,select,textarea,summary,[role="button"]',
      );
      if (
        control &&
        !control.closest('.interaction-layer') &&
        !control.matches(':disabled')
      )
        targets.add(control.tagName + ' ' + control.className);
    }
  }
  return {
    coveredControls: [...targets],
    horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
    toolbarHeight: menu.closest('header').getBoundingClientRect().height,
    top: bounds.top,
    right: bounds.right,
    size: [rect.width, rect.height],
    reachable: button.contains(
      document.elementFromPoint(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
      ),
    ),
    width: innerWidth,
    height: innerHeight,
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
    default: button.dataset.defaultPosition === 'true',
    scroll: scrollY,
  };
}

await verifyTable('catalog', async (env) => {
  const registry = createGameRegistry();
  env.report.tables = [];
  const blocked = [];
  function inspect(scene, metrics) {
    if (metrics.coveredControls.length || metrics.horizontalOverflow > 1)
      blocked.push({ scene, metrics });
  }
  for (const entry of registry.catalog()) {
    for (const { id: variant } of entry.variants?.length
      ? entry.variants
      : [{}]) {
      const game = await registry.load(entry.id, variant);
      const scene = [entry.id, variant].filter(Boolean).join('-');
      const names = Array.from(
        { length: entry.min },
        (_, i) => '玩家' + (i + 1),
      );
      await withTable(
        env,
        { scene, game, names, seed: 1 },
        async ({ open, tokens, host }) => {
          const player = await open('phone', tokens[0]);
          const { page, frame } = player;
          const orb = frame.locator('.interaction-orb');
          const loaded = async () => {
            await checkTablePaint(frame, entry.id, player.device);
            await orb.waitFor();
            assert.ok(page.url().includes('/player/game'));
            assert.equal(host().game.id, entry.id);
          };
          await loaded();
          const check = async (client = player) => {
            const m = await client.measureScreen(measure);
            // Spatial tables reserve the last 56px of the safe menu row.
            assert.ok(
              m.default &&
                m.reachable &&
                m.size.every((n) => n >= 44) &&
                Math.abs(m.y - (m.top + 24)) < 1 &&
                Math.abs(m.x - (m.right - 28)) < 1,
              scene + ' default position: ' + JSON.stringify(m),
            );
            return m;
          };
          const initial = await check();
          await page.reload();
          await loaded();
          const reloaded = await check();
          await player.capture('entry', measure);
          env.report.tables.push({ scene, initial, reloaded });
          inspect(scene + '-initial', initial);
          inspect(scene + '-reload', reloaded);
          const wide = page.viewportSize();
          await page.setViewportSize({ width: 320, height: 568 });
          await frame.locator('[data-turn-to=landscape][open]').waitFor();
          assert.equal(
            await frame.locator('[data-player-root][inert]').count(),
            1,
          );
          await page.setViewportSize({ width: 568, height: 320 });
          await frame
            .locator('[data-turn-to=landscape][open]')
            .waitFor({ state: 'detached' });
          await loaded();
          const narrow = await check();
          inspect(scene + '-narrow', narrow);
          assert.ok(
            narrow.toolbarHeight <= 60,
            scene + ' narrow toolbar wraps',
          );
          await player.capture('narrow', measure);
          await page.setViewportSize(wide);
          await loaded();
          inspect(scene + '-returned', await check());
          const desktop = await open('desktop', tokens[0]);
          await checkTablePaint(desktop.frame, entry.id, desktop.device);
          inspect(scene + '-desktop', await check(desktop));
          await desktop.capture('wide', measure);
          await desktop.page.close();
          if (entry.id !== 'modern-art') return;

          const button = await orb.boundingBox();
          const x = button.x + button.width / 2,
            y = button.y + button.height / 2;
          await page.mouse.move(x, y);
          await page.mouse.down();
          await frame.locator('.interaction-orb[data-open="true"]').waitFor();
          await page.keyboard.press('Escape');
          await page.mouse.up();
          await frame.locator('.interaction-orb[data-open="false"]').waitFor();
          await check();
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x - 120, y + 180, { steps: 4 });
          await page.mouse.up();
          const dragged = await player.measureScreen(measure);
          assert.ok(
            !dragged.default &&
              Math.abs(dragged.x - initial.x + 120) < 2 &&
              Math.abs(dragged.y - initial.y - 180) < 2,
          );
          await page.reload();
          await loaded();
          const restored = await player.measureScreen(measure);
          assert.ok(
            !restored.default &&
              Math.abs(restored.x - dragged.x) < 1 &&
              Math.abs(restored.y - dragged.y) < 1,
          );
          env.report.drag = { dragged, restored };
        },
      );
    }
  }
  assert.ok(env.report.drag);
  env.report.blocked = blocked;
  assert.deepEqual(
    blocked,
    [],
    'Default interaction buttons must leave player controls reachable',
  );
});
