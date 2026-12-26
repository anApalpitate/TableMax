import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { sweepScene } from '../support/scene-sweep.mjs';
import * as avalon from '../../../games/avalon/index.ts';
import * as uno from '../../../games/uno/index.ts';
import * as rummikub from '../../../games/rummikub/index.ts';
import * as pokemon from '../../../games/pokemon-encounters/index.ts';
import * as ra from '../../../games/ra/index.ts';
import * as power from '../../../games/power-grid/index.ts';
const tables = {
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
  const layers = [...root.querySelectorAll('[data-scene-plane]')]
    .filter((s) => s.clientWidth && s.clientHeight)
    .map((svg) => {
      const a = svg.firstElementChild?.getBoundingClientRect();
      const matrix = svg.getScreenCTM();
      const box = svg.getBoundingClientRect();
      const { width, height } = svg.viewBox.baseVal;
      const center = new DOMPoint(width / 2, height / 2).matrixTransform(
        matrix,
      );
      const error = Math.hypot(
        center.x - box.left - box.width / 2,
        center.y - box.top - box.height / 2,
      );
      return {
        decorative: svg.getAttribute('aria-hidden') === 'true',
        inert: getComputedStyle(svg).pointerEvents === 'none',
        width: svg.clientWidth,
        height: svg.clientHeight,
        error,
        uniform: Math.abs(matrix.a - matrix.d) < 0.001,
        finite: !!a && Number.isFinite(a.x + a.y + a.width + a.height),
      };
    });
  // The connection wrapper intentionally uses display: contents. Only the
  // mounted game owns a CSS box (the player's document may be an iframe).
  const screens = root.querySelectorAll('main');
  const rect = screens[0]?.getBoundingClientRect();
  const style = screens[0] && getComputedStyle(screens[0]);
  return {
    layers,
    rack: [
      ...root.querySelectorAll('.rk-rack[data-own-rack] button[data-tile-id]'),
    ].map((el) => {
      const box = el.getBoundingClientRect(),
        edge = el.closest('.rk-rack-section').getBoundingClientRect();
      return {
        height: box.height,
        width: box.width,
        top: box.top,
        inside:
          box.top >= edge.top &&
          box.bottom <= edge.bottom &&
          box.left >= edge.left &&
          box.right <= edge.right,
      };
    }),
    content: style && {
      width:
        screens[0].clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight),
      height:
        screens[0].clientHeight -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom),
    },
    progress: [
      ...root.querySelectorAll(
        '.pokemon-screen.host .decision-progress .progress-label',
      ),
    ].map((el) => {
      const b = el.getBoundingClientRect();
      const title = el.closest('.decision-status').getBoundingClientRect();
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
    map: [...root.querySelectorAll('.pg-map-frame')]
      .find((el) => el.clientWidth > 0)
      ?.getBoundingClientRect()
      .toJSON(),
    stage: root
      .querySelector(
        '.uno-table,.av-council,.rk-table,.pg-board,.ra-table,.pokemon-screen',
      )
      ?.getBoundingClientRect()
      .toJSON(),
    screens: screens.length,
    rootWidth: rect?.width ?? 0,
    rootHeight: rect?.height ?? 0,
    client: [innerWidth, innerHeight],
    over: root.ownerDocument.documentElement.scrollWidth - innerWidth,
  };
}
async function checkCompactScroll(scene, client, submissions) {
  const selector = {
    'power-grid': '.pg-phone-table .pg-waiting .pg-income-trigger',
    rummikub: '.rk-rack[data-own-rack] button[data-tile-id]',
    uno: '.uno-hand-scroll .uno-hand-card',
  }[scene];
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
  await client.capture('reachable-320x568', geometry);
  if (scene === 'power-grid') {
    await target.tap();
    const card = client.frame.locator('.pg-income-dialog[open]');
    await card.waitFor();
    await card.getByRole('button', { name: '关闭发电收益' }).tap();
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
    const [game, n, selector] = tables[scene];
    await withTable(
      env,
      { scene, game, seed: 19, names: names.slice(0, n) },
      async ({ host, open, tokens, send, hostToken, submissions }) => {
        if (host().paused) await send(hostToken, { type: 'resume' });
        const admin = await open('host'),
          player = await open('desktop', tokens[0]),
          phone = await open('phone', tokens[1]);
        const clients = [admin, player, phone];
        for (const client of clients)
          await client.frame.locator('main' + selector).waitFor();
        const rev = host().revision;
        await sweepScene(env, clients, {
          label: 'sizing',
          measure: geometry,
          risks: [
            '390x660',
            '2560x1440',
            '2560x1600',
            '3440x1440',
            '3840x2160',
          ],
          async check(m, row, client) {
            if (
              row.device === 'phone' &&
              row.width === 320 &&
              row.height === 568
            ) {
              const result = await checkCompactScroll(
                scene,
                client,
                submissions,
              );
              if (result) (env.report.reach ??= {})[scene] = result;
            }
            assert.equal(m.screens, 1, row.name);
            if (scene === 'rummikub' && row.device === 'desktop') {
              assert.equal(
                m.rack.length,
                14,
                'Initial rack must expose every dealt tile',
              );
              assert.equal(new Set(m.rack.map((r) => r.top)).size, 2, row.name);
              assert(
                m.rack.every(
                  (r) =>
                    r.inside &&
                    r.width >= 44 &&
                    r.height >= 44 &&
                    r.width / r.height > 0.52,
                ),
                JSON.stringify({ name: row.name, rack: m.rack }),
              );
            }
            if (scene === 'power-grid' && row.width === 3840) {
              assert(
                m.content.width >= 0.84 * m.client[0] &&
                  m.content.height >= 0.84 * m.client[1],
                JSON.stringify({ row: row.name, content: m.content }),
              );
              assert(
                m.map?.width > 0.73 * m.client[0] &&
                  m.map?.height > 0.63 * m.client[1],
                JSON.stringify({ row: row.name, map: m.map }),
              );
            }
            if (row.device === 'desktop' && row.width === 3840) {
              assert(m.client[0] > m.client[1] && m.client[0] > 1920, row.name);
              if (scene === 'avalon') {
                assert(
                  m.stage.height > m.client[1] * 0.52 &&
                    m.stage.width / m.stage.height < 2.45,
                  JSON.stringify(m.stage),
                );
              }
              if (scene === 'uno') {
                assert(
                  m.content.width > m.client[0] * 0.8 &&
                    m.content.height > m.client[1] * 0.8,
                  JSON.stringify(m.content),
                );
                assert(
                  m.stage.width > m.client[0] * 0.4 &&
                    m.stage.height > m.client[1] * 0.5,
                  row.name,
                );
              }
              if (scene === 'rummikub') {
                assert(
                  m.content.width > m.client[0] * 0.8 &&
                    m.content.height > m.client[1] * 0.8,
                  JSON.stringify(m.content),
                );
                assert(
                  m.stage.width > m.client[0] * 0.52 &&
                    m.stage.height > m.client[1] * 0.5,
                  row.name,
                );
              }
            }
            if (scene === 'pokemon-encounters' && row.device === 'host') {
              assert.equal(m.layers.length, n, row.name);
              assert.equal(m.progress.length, n, row.name);
              assert(
                m.progress.every((p) => p.contained && p.front && p.text >= 16),
                JSON.stringify({ name: row.name, progress: m.progress }),
              );
            }
            assert(
              m.rootWidth > 0 && m.rootHeight > 0 && m.over <= 1,
              row.name,
            );
            if (
              ['uno', 'rummikub', 'avalon'].includes(scene) &&
              row.device === 'host'
            )
              assert.equal(m.layers.length, 1, row.name);
            if (
              ['uno', 'rummikub', 'avalon'].includes(scene) &&
              row.device === 'host' &&
              row.width >= 1920
            ) {
              assert(
                m.stage.width >
                  Math.min(row.width, (row.height * 16) / 9) * 0.58,
                row.name,
              );
              assert(m.stage.height > row.height * 0.5, row.name);
              if (scene === 'uno')
                assert(m.stage.width > m.stage.height * 1.65, row.name);
            }
            assert(
              m.layers.every(
                (l) =>
                  l.finite &&
                  l.inert &&
                  l.decorative &&
                  l.error <= 1 &&
                  l.uniform,
              ),
              row.name,
            );
          },
        });
        assert.equal(host().revision, rev);
        assert.equal(host().gameView.self ?? null, null);
      },
    );
  }
});
