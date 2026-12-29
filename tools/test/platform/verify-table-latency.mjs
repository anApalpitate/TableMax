import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { checkTablePaint, tableSelector } from '../support/table-scene.mjs';
import { setup } from '../support/table-latency.mjs';

// One legal opening per table, on both transports. Keep the same page and
// connection throughout the fast, congested and recovery phases.
const openings = {
  uno: { seat: 2 },
  rummikub: { seat: 2 },
  'modern-art': { seat: 0 },
  avalon: { count: 5, variantId: 'configured', seat: 0 },
  ra: { count: 5, seed: 1 },
  manila: { seed: 23882 },
  'pokemon-encounters': { variantId: 'original', seat: 0 },
  'power-grid': { seat: 0 },
};

async function choose(page, id) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  switch (id) {
    case 'uno':
      return page.locator('button[data-u=accept]');
    case 'rummikub':
      return button('摸一张并结束回合');
    case 'modern-art':
      await page.locator('.ma-rack button[aria-label^="预选"]').first().tap();
      return page.locator('.ma-rack .ma-go');
    case 'avalon':
      await button('查看并确认身份').tap();
      return button('收起并确认身份');
    case 'ra':
      return page.locator('.sun-bank [data-object="invoke"]');
    case 'manila':
      await page.getByRole('spinbutton', { name: '出价金额' }).fill('1');
      return page.locator('.mh-table [data-act=bid]');
    case 'pokemon-encounters':
      await page.locator('button[data-spot="0"]').first().tap();
      return page.locator('button.pk-action.pk-primary');
    case 'power-grid':
      for (const region of ['西北', '西南', '南部']) await button(region).tap();
      return button('确定区域');
    default:
      throw new Error(id);
  }
}

async function exercise(id, mode, room, seat) {
  const { host, tokens, open, send, hostToken, view, committed } = room;
  if (host().paused) await send(hostToken, { type: 'resume' });
  const token =
    seat === undefined
      ? tokens.find((t) => view(t).actions.length)
      : tokens[seat];
  assert(token && view(token).decisionId, id);
  const display = await open('host', undefined, { surface: 'flat' });
  const client = await open('phone', token);
  const { page } = client;
  const wire = await setup(client, mode, tableSelector(id));
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await checkTablePaint(display.frame, id, 'host', true);
    await checkTablePaint(page, id, 'phone');
    const original = page.viewportSize();
    const initial = client.checkpoint();
    await page.setViewportSize({
      width: original.height,
      height: original.width,
    });
    await page.locator('[data-turn-to="landscape"][open]').waitFor();
    assert(await page.locator('[data-player-root][inert]').count());
    await page.keyboard.press('Enter');
    await page.setViewportSize(original);
    await page
      .locator('[data-turn-to="landscape"][open]')
      .waitFor({ state: 'hidden' });
    await checkTablePaint(page, id, 'phone');
    assert.deepEqual(client.checkpoint(), initial);
    const frame = async () => {
      const n = host().revision;
      await page.waitForFunction((n) => !!window.readTableProbe(n).received, n);
      return page.evaluate((n) => window.readTableProbe(n), n);
    };
    async function broadcast(delay, target) {
      wire.tune(delay);
      const start = performance.now();
      await send(hostToken, { type: 'set-play-mode', mode: target });
      await frame();
      const ms = Math.round(performance.now() - start);
      assert(ms >= delay - 3 && wire.counts().down > 0);
      return ms;
    }
    const fast = await broadcast(35, 'test');
    const slow = await broadcast(240, 'play');
    const before = client.checkpoint();
    const control = await choose(page, id);
    await control.waitFor();
    assert.deepEqual(client.checkpoint(), before);
    // Inspect the original control while the command is in flight.
    // Never send an extra command just to measure the pending state.
    await control.evaluate((el) => {
      el.addEventListener(
        'click',
        () => {
          const root = document.querySelector('.room-root');
          const start = performance.now();
          setTimeout(() => {
            window.pendingRevision = {
              revision: Number(root.dataset.roomRevision),
              ms: performance.now() - start,
              blocked:
                !el.isConnected ||
                el.matches(':disabled') ||
                !!el.closest('[inert]') ||
                !el.getClientRects().length,
            };
          }, 75);
        },
        { once: true, capture: true },
      );
    });
    const spike = [180, 420, 210, 95, 160, 85];
    wire.tune(spike);
    await client.commit(control, { observer: display });
    const result = await frame();
    await client.sync();
    await display.sync();
    const early = await page.evaluate(() => window.pendingRevision);
    assert.equal(early?.revision, before.revision);
    assert(early.blocked, id + ' still offers the submitted action');
    assert(early.ms < result.inputMs && wire.counts().up && wire.counts().down);
    assert(
      result.inputMs >= 2 * Math.min(...spike) - 10 &&
        result.clickToFrame >= result.inputMs,
    );
    committed();
    assert.deepEqual(host().actions, []);
    const recovered = await broadcast(35, 'test');
    const restored = await broadcast(35, 'play');
    await display.sync();
    assert.deepEqual(client.checkpoint(), {
      ...before,
      revision: before.revision + 3,
      submissions: before.submissions + 3,
    });
    committed();
    return {
      id,
      mode,
      fast,
      slow,
      pendingMs: Math.round(early.ms),
      receive: Math.round(result.inputMs),
      paint: Math.round(result.ms),
      total: Math.round(result.clickToFrame),
      recovered,
      restored,
    };
  } finally {
    wire.close();
    await page.close();
    await display.page.close();
  }
}

await verifyTable('catalog', async (env) => {
  const rows = (env.report.latency = []);
  for (const [id, { seat, variantId, seed = 11, count = 3 }] of Object.entries(
    openings,
  )) {
    const { rules, bot } = await import('../../../games/' + id + '/index.ts');
    for (const mode of ['websocket', 'polling']) {
      const scene = id + '-' + mode;
      await withTable(
        env,
        {
          game: { rules, bot, variantId },
          scene,
          seed,
          names: ['朝云', '小船', '晚霞', '静海', '晴天'].slice(0, count),
        },
        async (room) => {
          const row = await exercise(id, mode, room, seat);
          rows.push(row);
          console.log(scene, row.total, row.recovered);
        },
      );
    }
  }
  assert.equal(rows.length, 16);
});
