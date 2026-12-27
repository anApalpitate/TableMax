import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { sweepScene } from '../support/scene-sweep.mjs';
import { checkTablePaint, tableSelector } from '../support/table-scene.mjs';
import * as gallery from '../../../games/modern-art/index.ts';
import * as avalon from '../../../games/avalon/index.ts';
import * as uno from '../../../games/uno/index.ts';
import * as rummikub from '../../../games/rummikub/index.ts';
import * as pokemon from '../../../games/pokemon-encounters/index.ts';
import * as ra from '../../../games/ra/index.ts';
import * as power from '../../../games/power-grid/index.ts';
const tables = {
  'modern-art': [gallery, 5, '.ma-screen'],
  uno: [uno, 6, '.uno-screen'],
  rummikub: [rummikub, 4, '.rk-screen'],
  avalon: [avalon, 10, '.avalon-screen'],
  'pokemon-encounters': [pokemon, 6, '.pokemon-screen'],
  ra: [ra, 5, '.ra-table'],
  'power-grid': [power, 6, '.pg-screen'],
};
const names = [
  '八个汉字测试玩家',
  'SixteenLetterABC',
  '云帆ArtStudio12',
  '三月',
  '夏日',
  '秋叶',
  '冬雪',
  '桃枝',
  '青苔',
  '月白',
];
function geometry(root) {
  // The connection wrapper intentionally uses display: contents. Only the
  // mounted game owns a CSS box (the player's document may be an iframe).
  const screens = root.querySelectorAll('main:not(main main)');
  const rect = screens[0]?.getBoundingClientRect();
  return {
    rack: [
      ...root.querySelectorAll(
        '.rk-rack[data-own-rack] button[data-tile-id],.rm-rack button[data-rm-tile]',
      ),
    ].map((el) => {
      const box = el.getBoundingClientRect(),
        edge = el.closest('.rk-rack-section,.rm-rack').getBoundingClientRect();
      return {
        height: box.height,
        width: box.width,
        inside:
          box.top >= edge.top &&
          box.bottom <= edge.bottom &&
          box.left >= edge.left &&
          box.right <= edge.right,
      };
    }),
    progress: [
      ...root.querySelectorAll(
        '.pokemon-screen.host .decision-progress .progress-label,.pk-meadow[data-role=host] .pk-seat .pk-sign > b',
      ),
    ].map((el) => {
      const b = el.getBoundingClientRect();
      const title = el
        .closest('.decision-status,.pk-seat')
        .getBoundingClientRect();
      const visible = document.elementFromPoint(
        b.x + b.width / 2,
        b.y + b.height / 2,
      );
      return {
        contained: b.top >= title.top - 1 && b.bottom <= title.bottom + 1,
        front: el.contains(visible) || visible?.contains(el),
        text: parseFloat(getComputedStyle(el).fontSize),
      };
    }),
    surface: [
      ...root.querySelectorAll(
        '.uno-table,.av-council,.rk-table,.rm-felt,.pg-map-frame,.ra-table,.pokemon-screen,.ma-screen,.u8-paper,.ma-hall,.avl-hall,.sun-flat,.pk-tray,.mh-view,canvas',
      ),
    ].some((node) => {
      const box = node.getBoundingClientRect();
      return (
        node.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        }) &&
        box.width > 0 &&
        box.height > 0 &&
        box.bottom > 0 &&
        box.top < innerHeight &&
        box.right > 0 &&
        box.left < innerWidth
      );
    }),
    screens: screens.length,
    rootWidth: rect?.width ?? 0,
    rootHeight: rect?.height ?? 0,
    client: [innerWidth, innerHeight],
    over: root.ownerDocument.documentElement.scrollWidth - innerWidth,
  };
}
async function checkCompactScroll(scene, client, submissions, current) {
  const selector = (
    current
      ? {
          'power-grid': '.kw-progress',
          rummikub: '.rm-rack button[data-rm-tile]',
          uno: '.u8-palm button[data-u=card]',
        }
      : {
          'power-grid': '.pg-phone-table .pg-waiting .pg-income-trigger',
          rummikub: '.rk-rack[data-own-rack] button[data-tile-id]',
          uno: '.uno-hand-scroll .uno-hand-card',
        }
  )[scene];
  if (!selector) return;
  const before = submissions();
  const target = client.frame.locator(selector).last();
  await target.waitFor({ state: 'attached' });
  const result = await target.evaluate(async (el) => {
    const doc = el.ownerDocument;
    const parents = [];
    for (let node = el.parentElement; node; node = node.parentElement) {
      if (
        node.scrollWidth > node.clientWidth ||
        node.scrollHeight > node.clientHeight
      )
        parents.push([node, node.scrollLeft, node.scrollTop]);
    }
    const inspect = () => {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      return {
        width: r.width,
        height: r.height,
        inside:
          r.left >= -1 &&
          r.top >= -1 &&
          r.right <= innerWidth + 1 &&
          r.bottom <= innerHeight + 1,
        hit: el.contains(doc.elementFromPoint(x, y)),
      };
    };
    const first = inspect();
    el.scrollIntoView({
      block: 'center',
      inline: 'center',
      behavior: 'instant',
    });
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    const last = inspect();
    const moved = parents.some(
      ([node, x, y]) => node.scrollLeft !== x || node.scrollTop !== y,
    );
    return { first, last, moved };
  });
  assert(
    result.last.inside &&
      result.last.hit &&
      Math.min(result.last.width, result.last.height) >= 43.9,
    JSON.stringify({ scene, result }),
  );
  if (!result.first.hit) assert(result.moved);
  // Waiting seats may browse a disabled card, they cannot play it.
  result.interactive = await target.isEnabled();
  if (result.interactive) await target.tap({ trial: true });
  else
    assert(
      await target.evaluate(
        (el) => el.getAttribute('aria-disabled') === 'true' || el.disabled,
      ),
    );
  await client.capture('reachable-568x320', geometry);
  if (scene === 'power-grid') {
    await target.tap();
    const card = client.frame.locator(
      current ? '.kw-tariff' : '.pg-income-dialog[open]',
    );
    await card.waitFor();
    if (current) {
      assert.equal(await card.locator('[data-current]').count(), 21);
      const orb = client.frame.locator('.interaction-orb');
      await orb.waitFor({ state: 'hidden' });
      await client.frame.getByRole('button', { name: '关闭资料' }).tap();
      await orb.waitFor({ state: 'visible' });
    } else await card.getByRole('button', { name: '关闭发电收益' }).tap();
    await card.waitFor({ state: 'detached' });
  }
  assert.equal(
    submissions(),
    before,
    'Browsing an edge object submitted a game command',
  );
  return result;
}
await verifyTable('catalog', async (env) => {
  const include =
    process.env.TABLEMAX_SCENE_SET?.split(',') ?? Object.keys(tables);
  assert(
    include.length && include.every((game) => Object.hasOwn(tables, game)),
  );
  for (const scene of include) {
    const [game, n, legacy] = tables[scene];
    // Both qualities share a composition and the same reachability checks.
    for (const surface of tableSelector(scene)
      ? ['flat', undefined]
      : [undefined]) {
      const current = Boolean(tableSelector(scene));
      const selector = current ? tableSelector(scene) : 'main' + legacy;
      await withTable(
        env,
        {
          scene: surface ? scene + '-light' : scene,
          game,
          seed: 19,
          names: names.slice(0, n),
          surface,
        },
        async ({ host, open, tokens, send, hostToken, submissions }) => {
          if (host().paused) await send(hostToken, { type: 'resume' });
          const admin = await open('host'),
            player = await open('desktop', tokens[0]),
            phone = await open('phone', tokens[1]);
          const clients = [admin, player, phone];
          for (const client of clients) {
            await client.frame.locator(selector).waitFor();
            if (current)
              await checkTablePaint(
                client.frame,
                scene,
                client.device,
                surface === 'flat',
              );
            if (surface === 'flat')
              assert.equal(
                await client.frame.locator('[data-table-scene]').count(),
                0,
              );
          }
          const rev = host().revision;
          await sweepScene(env, clients, {
            label: 'sizing',
            measure: geometry,
            risks: [
              '660x390',
              '2560x1440',
              '2560x1600',
              '3440x1440',
              '3840x2160',
            ],
            async check(m, row, client) {
              if (
                row.device === 'phone' &&
                row.width === 568 &&
                row.height === 320
              ) {
                const result = await checkCompactScroll(
                  scene,
                  client,
                  submissions,
                  current,
                );
                if (result)
                  (env.report.reach ??= {})[
                    surface ? scene + '-light' : scene
                  ] = result;
              }
              assert.equal(m.screens, 1, row.name);
              if (scene === 'rummikub' && row.device === 'desktop') {
                assert.equal(
                  m.rack.length,
                  14,
                  'Initial rack must expose every dealt tile',
                );
                assert(
                  m.rack.every(
                    (r) => r.inside && r.width >= 44 && r.height >= 44,
                  ),
                  JSON.stringify({ name: row.name, rack: m.rack }),
                );
              }
              // Verify that the game is in view without prescribing a screen
              // percentage, internal layer count, material or arrangement.
              assert.ok(m.surface, row.name + ' missing game surface');
              if (scene === 'pokemon-encounters' && row.device === 'host') {
                assert.equal(m.progress.length, n, row.name);
                assert(
                  m.progress.every(
                    (p) => p.contained && p.front && p.text >= 16,
                  ),
                  JSON.stringify({ name: row.name, progress: m.progress }),
                );
              }
              assert(
                m.rootWidth > 0 && m.rootHeight > 0 && m.over <= 1,
                row.name,
              );
            },
          });
          assert.equal(host().revision, rev);
          assert.equal(host().gameView.self ?? null, null);
        },
      );
    }
  }
});
