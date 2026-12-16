import assert from 'node:assert/strict';
import { createGameRegistry } from '../../../apps/server/src/game-registry.ts';
import { verifyTable, withTable } from '../support/source-table.mjs';

function measure() {
  const button = document.querySelector('.interaction-orb');
  const rect = button.getBoundingClientRect();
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
    reserve: document.querySelector('[data-interaction-dock]')?.className,
    toolbarHeight: document
      .querySelector('header[data-interaction-dock]')
      ?.getBoundingClientRect().height,
    width: innerWidth,
    height: innerHeight,
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
    default: button.dataset.defaultPosition === 'true',
    preferredY: getComputedStyle(document.documentElement)
      .getPropertyValue('--interaction-orb-initial-y')
      .trim(),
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
            await frame
              .locator('.room-root > :not(.game-loading)')
              .first()
              .waitFor();
            await orb.waitFor();
            assert.ok(page.url().includes('/player/game'));
            assert.equal(host().game.id, entry.id);
          };
          await loaded();
          const check = async () => {
            const m = await player.measureScreen(measure);
            const expected = Math.max(
              30,
              Math.min(
                m.height - 30,
                (m.preferredY ? Number(m.preferredY) : 0.67) * m.height,
              ),
            );
            assert.ok(
              m.default &&
                Math.abs(m.y - expected) < 1 &&
                Math.abs(m.x - (m.width - 38)) < 1,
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
          if (reloaded.reserve) {
            await page.setViewportSize({ width: 320, height: 568 });
            const narrow = await player.capture('narrow', measure);
            inspect(scene + '-narrow', narrow);
            assert.ok(
              narrow.toolbarHeight <= 60,
              scene + ' narrow toolbar wraps',
            );
            const desktop = await open('desktop', tokens[0]);
            await desktop.frame
              .locator('[data-interaction-dock]')
              .first()
              .waitFor({ state: 'attached' });
            await desktop.frame.locator('.interaction-orb').waitFor();
            inspect(scene + '-desktop', await desktop.capture('wide', measure));
          }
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
