import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { checkTablePaint } from '../support/table-scene.mjs';
import * as game from '../../../games/pokemon-encounters/index.ts';
const ctl = (root, name, role = 'button') =>
  root.getByRole(role, { name, exact: true });
const panel = (c) => c.frame.locator('.unified-settings-panel');
const toggle = (c, name) => ctl(panel(c), name, 'switch');
const use = async (c, target) =>
  c.device === 'phone' ? target.tap() : target.click();
const openOptions = async (c) => {
  await use(c, ctl(c.frame, '设置'));
  const sheet = panel(c);
  await sheet.waitFor();
  await use(c, ctl(sheet, '游戏'));
};
const close = async (c) => {
  await use(c, ctl(panel(c), '关闭面板'));
  await panel(c).waitFor({ state: 'detached' });
};
const read = async (c, name, checked) => {
  const b = toggle(c, name);
  await b.waitFor();
  assert.equal(await b.count(), 1, name);
  assert.equal(await b.getAttribute('aria-checked'), String(checked), name);
};
function layout(root) {
  const box = root.ownerDocument.querySelector('.unified-settings-panel');
  const section = box.querySelector('.settings-section:not([hidden])');
  const playfield = box.querySelector('.box-overlay-panel__content');
  const header = box.querySelector('.panel-heading');
  const center = (el) =>
    el.getBoundingClientRect().x + el.getBoundingClientRect().width / 2;
  const tracks = [
    ...section.querySelectorAll('[role=switch] .settings-switch'),
  ].map((t) => {
    const row = t.closest('button').parentElement;
    return row.getBoundingClientRect().right - t.getBoundingClientRect().right;
  });
  const orb = box.ownerDocument
    .querySelector('.interaction-orb')
    ?.getBoundingClientRect();
  const overlaps = orb
    ? [...box.querySelectorAll('button, input, select, output')]
        .filter((el) => {
          if (el.closest('[hidden]') || el.closest('.interaction-layer'))
            return false;
          const r = el.getBoundingClientRect();
          return (
            r.width &&
            r.height &&
            Math.min(r.bottom, orb.bottom) > Math.max(r.top, orb.top) &&
            Math.min(r.right, orb.right) > Math.max(r.left, orb.left)
          );
        })
        .map((el) => el.className)
    : [];
  const controls = [
    ...section.querySelectorAll('button[role=switch],input[type=range]'),
  ];
  const body = playfield.getBoundingClientRect();
  const top = box
    .querySelector('.settings-tabs')
    .getBoundingClientRect().bottom;
  return {
    overlaps,
    titleOffset: Math.abs(center(header) - center(header.querySelector('h2'))),
    overflow: playfield.scrollWidth - playfield.clientWidth,
    align: tracks.length ? Math.max(...tracks) - Math.min(...tracks) : 0,
    clipped: controls.filter((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.left < body.left - 1 ||
        r.right > body.right + 1 ||
        r.bottom > body.bottom + 1 ||
        r.top < top - 1
      );
    }).length,
    hit: [...section.querySelectorAll('[role=switch]')].every(
      (el) => Math.min(el.offsetHeight, el.offsetWidth) >= 44,
    ),
  };
}
async function snap(c, label) {
  const m = await c.capture(label, layout);
  assert.deepEqual(m.overlaps, [], label + ' ' + c.device);
  assert.equal(
    await c.frame.locator('.sun-post').count(),
    0,
    'Opening settings must not imply a pending move',
  );
  if (c.device === 'phone' && label === 'locked')
    assert.equal(m.clipped, 0, JSON.stringify(m));
  assert(
    m.titleOffset <= 1 && m.align <= 2 && m.overflow <= 1 && m.hit,
    JSON.stringify({ label, device: c.device, m }),
  );
}
async function noScene(c) {
  const assets = await c.frame.locator('body').evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((r) => new URL(r.name).pathname)
      .filter((p) =>
        /\/(?:table|official|guide)-[^/]+\.js$|\.(?:wasm|pck)$/.test(p),
      ),
  );
  assert.deepEqual(assets, []);
}
await verifyTable('catalog', async (env) => {
  await withTable(
    env,
    {
      game,
      catalog: true,
      lobby: true,
      scene: 'options',
      names: ['北辰', '林间', '南星'],
      seed: 11,
    },
    async ({ open, host, view, send, hostToken, tokens, submissions }) => {
      const a = await open('host'),
        p = await open('phone', tokens[1]),
        d = await open('desktop', tokens[2]);
      const clients = [a, p, d];
      const sync = () => Promise.all(clients.map((c) => c.sync()));
      const pick = async (gameId) => {
        await send(hostToken, { type: 'select-game', gameId });
        await sync();
        assert.equal(host().game.id, gameId);
      };
      const before = submissions();
      for (const c of clients) {
        await openOptions(c);
        if (c !== a) await read(c, '自动切换视角', false);
        else assert.equal(await toggle(c, '自动切换视角').count(), 0);
        await toggle(c, '本机新手引导').waitFor();
        await snap(c, 'pokemon');
        await noScene(c);
      }
      await toggle(p, '自动切换视角').tap();
      await read(p, '自动切换视角', true);
      await read(d, '自动切换视角', false);
      await p.page.reload();
      await p.sync();
      await openOptions(p);
      await read(p, '自动切换视角', true);
      assert.equal(submissions(), before);
      await pick('ra');
      for (const c of clients) {
        await read(c, '公开计分', false);
        assert.equal(await toggle(c, '公开计分').isEnabled(), c === a);
        assert.equal(await toggle(c, '自动切换视角').count(), 0);
        if (c !== a) await read(c, '玩家拍卖推船', false);
        else assert.equal(await toggle(c, '玩家拍卖推船').count(), 0);
        await snap(c, 'river');
      }
      await toggle(p, '玩家拍卖推船').tap();
      await read(p, '玩家拍卖推船', true);
      await toggle(a, '公开计分').click();
      await ctl(panel(a), '视频').click();
      await ctl(panel(a), '游戏').click();
      await read(a, '公开计分', true);
      assert.equal(submissions(), before + 1);
      await ctl(panel(a), '保存规则').click();
      await panel(p)
        .getByRole('switch', { name: '公开计分', checked: true })
        .waitFor();
      await sync();
      assert.equal(host().game.setup.publicScoring, true);
      for (const c of clients) {
        await noScene(c);
        await close(c);
      }
      for (const t of tokens)
        if (!host().seats.find((s) => s.id === view(t).self.seatId).ready)
          await send(t, { type: 'ready', ready: true });
      await send(hostToken, { type: 'start' });
      await p.page.setViewportSize({ width: 844, height: 390 });
      await sync();
      for (const c of clients) {
        await checkTablePaint(c.frame, 'ra', c.device);
        await use(c, ctl(c.frame, '游戏菜单'));
        await openOptions(c);
        await read(c, '公开计分', true);
        assert(await toggle(c, '公开计分').isDisabled());
        assert.equal(await ctl(panel(c), '保存规则').count(), 0);
        if (c !== a) await read(c, '玩家拍卖推船', c === p);
        await snap(c, 'locked');
        if (c === p) {
          await ctl(panel(p), '基本').tap();
          await snap(p, 'sound');
          await p.page.setViewportSize({ width: 568, height: 320 });
          await snap(p, 'sound-short');
          await ctl(panel(p), '游戏').tap();
          await snap(p, 'rules-short');
          const stored = await p.frame.locator('body').evaluate(() => {
            const original = Storage.prototype.setItem;
            Storage.prototype.setItem = function (k, v) {
              if (k === 'tablemax:ra:auction-push-boat')
                throw new DOMException('Full', 'QuotaExceededError');
              return original.call(this, k, v);
            };
            return localStorage.getItem('tablemax:ra:auction-push-boat');
          });
          assert.equal(stored, '1');
          await toggle(p, '玩家拍卖推船').tap();
          await read(p, '玩家拍卖推船', false);
          await p.page.setViewportSize({ width: 844, height: 390 });
        }
        await close(c);
      }
      await send(hostToken, { type: 'end', returnToLobby: true });
      assert.deepEqual(p.page.viewportSize(), { width: 844, height: 390 });
      await sync();
      for (const c of clients) await c.frame.locator('.box-screen').waitFor();
      await pick('uno');
      for (const c of clients) {
        await openOptions(c);
        await toggle(c, '补牌传递').waitFor();
        assert.equal(await toggle(c, '玩家拍卖推船').count(), 0);
        await snap(c, 'uno');
      }
      await pick('pokemon-encounters');
      await read(p, '自动切换视角', true);
      assert.equal(await toggle(p, '补牌传递').count(), 0);
      assert.equal(host().seats.length, 3);
      for (const c of clients) await close(c);
      const visit = async (c, name, title, verify) => {
        const actions = submissions();
        const opener = ctl(c.frame, name);
        await use(c, opener);
        const page = c.frame.getByRole('dialog', { name: title, exact: true });
        await page.waitFor();
        if (c.device === 'phone') {
          const free = await page.evaluate((el) => {
            const orb = el.ownerDocument
              .querySelector('.interaction-orb[data-default-position]')
              ?.getBoundingClientRect();
            const close = el
              .querySelector('.panel-heading button')
              ?.getBoundingClientRect();
            return (
              !orb ||
              (!!close &&
                (orb.left >= close.right ||
                  orb.bottom <= close.top ||
                  orb.top >= close.bottom ||
                  orb.right <= close.left))
            );
          });
          assert(free, title + ' close target conflicts with interaction orb');
        }
        await verify(page);
        await use(c, ctl(page, '关闭面板'));
        await page.waitFor({ state: 'detached' });
        assert.equal(submissions(), actions);
      };
      await visit(a, '座位设置', '座位设置', async (page) => {
        for (const name of ['北辰', '林间', '南星'])
          assert((await page.innerText()).includes(name));
      });
      await visit(a, '人机等级说明', '人机等级说明', (page) =>
        page.locator('.bot-information__level').first().waitFor(),
      );
      await visit(a, '连接帮助', '连接帮助', async (page) => {
        await page.locator('.connection-help__address select').waitFor();
        await a.capture('help', () => [innerWidth, innerHeight]);
      });
      const manage = ctl(a.frame, '牌桌管理');
      await manage.hover();
      const tip = a.frame.locator('#tm-toolbar-hint');
      await tip.waitFor();
      assert.equal(await tip.textContent(), '牌桌管理');
      assert(
        await tip.evaluate((t) => {
          const r = t.getBoundingClientRect();
          return (
            r.right <= innerWidth &&
            r.left >= 0 &&
            r.bottom <= innerHeight &&
            r.top >= 0 &&
            getComputedStyle(t).pointerEvents === 'none'
          );
        }),
      );
      await a.capture('hint', () => [innerWidth, innerHeight]);
      await visit(a, '牌桌管理', '牌桌管理', async (page) => {
        assert.equal(await tip.count(), 0);
        await page.locator('.room-management-action-buttons').waitFor();
        await a.capture('manage', () => [innerWidth, innerHeight]);
      });
      await visit(p, '更换头像', '选择头像', async (page) => {
        const presets = page.locator('.avatar-choice[data-avatar-id] img');
        assert.equal(await presets.count(), 26);
        assert.equal(
          await presets.evaluateAll(
            (imgs) => new Set(imgs.map((i) => i.src)).size,
          ),
          26,
        );
        assert(
          await presets.evaluateAll((imgs) =>
            imgs.every((i) => i.src.startsWith('data:image/')),
          ),
        );
        await p.capture('characters', () => [innerWidth, innerHeight]);
      });
      // Only this isolated browser tab loses Canvas export. Its normal
      // desktop counterpart has already exercised the original drawing path.
      await d.page.addInitScript(() => {
        const exportImage = HTMLCanvasElement.prototype.toDataURL;
        HTMLCanvasElement.prototype.toDataURL = function (...args) {
          if (this.width === 192 && this.height === 192)
            throw new Error('Canvas export unavailable');
          return exportImage.apply(this, args);
        };
      });
      await d.page.reload();
      await d.sync();
      const began = performance.now();
      await visit(d, '更换头像', '选择头像', async (page) => {
        const images = page.locator('.avatar-choice[data-avatar-id] img');
        await images.last().waitFor();
        const stats = await images.evaluateAll(async (imgs) => {
          await Promise.all(imgs.map((img) => img.decode()));
          const sources = new Set(imgs.map((img) => img.currentSrc));
          return {
            total: imgs.length,
            distinct: sources.size,
            dataBytes: [...sources].reduce((sum, src) => sum + src.length, 0),
            dimensions: imgs.every(
              (img) => img.naturalWidth === 192 && img.naturalHeight === 192,
            ),
            local: [...sources].every((src) =>
              src.startsWith('data:image/png;base64,'),
            ),
            standalone: performance
              .getEntriesByType('resource')
              .filter((r) => /\/avatar-\d+[-.].*webp/.test(r.name)).length,
          };
        });
        assert.equal(stats.total, 26);
        assert.equal(stats.distinct, 26);
        assert(stats.local && stats.dimensions);
        assert.equal(stats.standalone, 0);
        assert(stats.dataBytes < 5_200_000);
        env.report.portraits = {
          ...stats,
          dialogAndDecodeMs: Math.round(performance.now() - began),
        };
        await d.capture('fallback', () => [innerWidth, innerHeight]);
      });
      const catalog = host().catalog.filter((g) => !g.planned);
      assert.equal(catalog.length, 8);
      const guides = [];
      for (const game of catalog) {
        if (host().game.id !== game.id) await pick(game.id);
        const selected = host().game;
        console.log('Checking box guide', game.id);
        for (const c of [a, p]) {
          await visit(c, '玩法说明', '游戏介绍', async (page) => {
            await page.locator('.game-overview__goal').waitFor();
            assert.equal(await page.locator('h3').textContent(), selected.name);
            assert.equal(
              await page.locator('.game-overview__players').innerText(),
              selected.min + '–' + selected.max + ' 位玩家',
            );
            const steps = await page
              .locator('.game-overview__steps article')
              .count();
            assert(steps > 0);
            if (game.id === 'ra') {
              assert.equal(steps, 3);
              assert.equal(
                await page.locator('img.game-overview__illustration').count(),
                3,
              );
              await c.capture('ra-introduction', () => [
                innerWidth,
                innerHeight,
              ]);
            }
            assert.equal(
              await page.locator('.game-overview__illustration').count(),
              steps,
            );
            await page
              .locator('img')
              .evaluateAll((list) =>
                Promise.all(list.map((img) => img.decode())),
              );
            assert(
              await page.evaluate(
                (node) => node.scrollWidth <= node.clientWidth + 1,
              ),
            );
          });
        }
        guides.push(game.id);
      }
      env.report.checks = {
        guides,
        lobbyPanels: true,
        settingsRoundTrip: true,
        privateChoices: true,
        isolatedDraft: true,
        gameSetupSaved: true,
        lockedDuringPlay: true,
      };
    },
  );
});
