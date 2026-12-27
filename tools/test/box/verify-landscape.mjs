import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { phoneTable, phoneBox } from '../support/viewport-matrix.mjs';
import * as game from '../../../games/pokemon-encounters/index.ts';

const btn = (frame, name) => frame.getByRole('button', { name, exact: true });
const view = () => [
  innerWidth,
  innerHeight,
  document.documentElement.scrollWidth,
];
async function reachable(el) {
  await el.waitFor();
  const { hit, x, y, w, h } = await el.evaluate((node) => {
    const r = node.getBoundingClientRect();
    return {
      x: r.left,
      y: r.top,
      w: r.width,
      h: r.height,
      hit:
        r.left >= 0 &&
        r.top >= 0 &&
        r.right <= innerWidth + 1 &&
        r.bottom <= innerHeight + 1 &&
        node.contains(
          document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
        ),
    };
  });
  assert(
    hit && w >= 43.9 && h >= 43.9,
    el.toString() + JSON.stringify({ hit, x, y, w, h }),
  );
}

await verifyTable('catalog', async (env) => {
  await withTable(
    env,
    {
      game,
      names: ['雾海', '红霞'],
      catalog: true,
      lobby: true,
      scene: 'landscape',
    },
    async ({ open, host, send, hostToken, tokens }) => {
      const h = await open('host'),
        phone = await open('phone', null, { entryPortrait: true }),
        desk = await open('desktop', tokens[0]);
      const p = phone.page,
        a = h.page;
      const guard = p.locator('.phone-orientation-guard[open]');
      await guard.waitFor();
      assert.equal(await p.locator('[data-player-root][inert]').count(), 1);
      const rev = host().revision;
      await p.evaluate(() => {
        window.requests = [];
        Object.defineProperty(document, 'fullscreenEnabled', {
          value: true,
          configurable: true,
        });
        Object.defineProperty(document, 'fullscreenElement', {
          get() {
            return window.inFull ? document.documentElement : null;
          },
          configurable: true,
        });
        document.documentElement.requestFullscreen = async (options) => {
          window.requests.push(options.navigationUI);
          window.inFull = true;
          document.dispatchEvent(new Event('fullscreenchange'));
        };
        Object.defineProperty(screen.orientation, 'lock', {
          value: async (orientation) => {
            window.requests.push(orientation);
            throw new DOMException('fixture', 'NotSupportedError');
          },
          configurable: true,
        });
      });
      await btn(guard, '横屏并全屏').tap();
      await guard.getByText(/手动横放/).waitFor();
      assert.deepEqual(await p.evaluate(() => window.requests), [
        'hide',
        'landscape',
      ]);
      await p.setViewportSize(phoneTable);
      await guard.waitFor({ state: 'detached' });
      await p.evaluate(() => {
        window.inFull = false;
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      const name = p.locator('#nickname');
      for (const [width, height] of [
        [568, 320],
        [667, 375],
        [844, 390],
        [932, 430],
        [1024, 600],
      ]) {
        await p.setViewportSize({ width, height });
        await phone.sync();
        await phone.capture('join-' + width, view);
        assert(
          (await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          )) <= 1,
        );
        await reachable(name);
        await reachable(btn(p, '加入牌桌'));
        await reachable(btn(p, '选择头像'));
        await reachable(btn(p, '换手机进入'));
      }
      await p.setViewportSize(phoneTable);
      await name.fill('小船');
      await p.setViewportSize(phoneBox);
      await guard.waitFor();
      await p.keyboard.press('Escape');
      assert(await guard.isVisible());
      await p.setViewportSize(phoneTable);
      await guard.waitFor({ state: 'detached' });
      assert.equal(await name.inputValue(), '小船');
      assert.equal(host().revision, rev);
      await btn(p, '选择头像').tap();
      const chooser = p.locator('.avatar-picker');
      await chooser.waitFor();
      assert.equal(await chooser.locator('[data-avatar-id]').count(), 26);
      await chooser.locator('button[data-avatar-id]:enabled').first().tap();
      await chooser.waitFor({ state: 'detached' });
      await btn(p, '加入牌桌').tap();
      await btn(p, '我准备好了').waitFor();
      assert.equal(host().seats.length, 3);
      await btn(p, '我准备好了').tap();
      await btn(p, '取消准备').waitFor();
      await desk.sync();
      const d = desk.page;
      assert.equal(await d.locator('iframe,[data-player-toggle]').count(), 0);
      await btn(d, '更换头像').click();
      const faces = d.locator('.avatar-picker .avatar-choice:enabled');
      await faces.first().waitFor();
      await desk.capture('avatars', view);
      await d.emulateMedia({ reducedMotion: 'no-preference' });
      const sample = faces.first(),
        pic = sample.locator('img');
      const src = await pic.getAttribute('src');
      await sample.hover({ position: { x: 12, y: 22 } });
      await d.waitForFunction(
        (prev) =>
          document
            .querySelector('.avatar-picker .avatar-choice:enabled img')
            ?.getAttribute('src') !== prev,
        src,
      );
      await d.keyboard.press('Escape');
      await d.emulateMedia({ reducedMotion: 'reduce' });
      await a.addInitScript(() => {
        let snap = {
          supported: true,
          phase: 'idle',
          currentVersion: '1.0.9',
          manualUrl: '',
        };
        const listeners = new Set();
        window.updatePhase = (patch) => {
          snap = { ...snap, ...patch };
          listeners.forEach((fn) => fn(snap));
          return snap;
        };
        window.tablemaxUpdate = {
          subscribe(fn) {
            listeners.add(fn);
            return () => listeners.delete(fn);
          },
          read: async () => snap,
          check: async () =>
            window.updatePhase({
              phase: 'available',
              targetVersion: '1.0.10',
              notes: '本地演示数据。此处显示新版本的功能与修复说明。',
            }),
          download: async () =>
            window.updatePhase({
              phase: 'downloading',
              totalBytes: 42000000,
              downloadedBytes: 21000000,
            }),
          cancel: async () => window.updatePhase({ phase: 'available' }),
          apply: async () => {
            throw Error('fixture must never apply');
          },
        };
      });
      await a.reload();
      await h.sync();
      await btn(a, '程序更新').click();
      await btn(a, '检查更新').click();
      await btn(a, '下载新版').click();
      const progress = a.getByRole('progressbar', { name: '下载进度' });
      await progress.waitFor();
      assert.equal(await progress.getAttribute('value'), '50');
      await h.capture('update', view);
      await btn(a, '取消下载').click();
      await btn(a, '下载新版').waitFor();
      await a.keyboard.press('Escape');
      await h.sync();
      await btn(a, '开始游戏').click();
      await a.locator('.pk-meadow').waitFor();
      if (host().paused) await send(hostToken, { type: 'resume' });
      await h.sync();
      await a.getByRole('link', { name: '返回大厅' }).click();
      await btn(a, '结束游戏').waitFor();
      await h.capture('ongoing', view);
      await btn(a, '程序更新').click();
      await a.evaluate(() => window.updatePhase({ phase: 'ready' }));
      const apply = btn(a, '保存并重启更新');
      await apply.waitFor();
      assert(await apply.isDisabled());
      await a.keyboard.press('Escape');
      await btn(a, '结束游戏').click();
      await a
        .getByRole('dialog', { name: '结束游戏' })
        .getByText(/座位会保留/)
        .waitFor();
      await btn(a, '取消').click();
      assert.equal(host().status, 'playing');
      await d.locator('.pk-meadow').waitFor();
      assert.deepEqual(
        await d
          .locator('.pk-meadow')
          .evaluate((el) => [el.clientWidth, el.clientHeight]),
        [1280, 720],
      );
      await d.getByRole('link', { name: '返回大厅' }).hover();
      await d.locator('body>.toolbar-hint').waitFor();
      await desk.capture('return', view);
      await btn(d, '图鉴').click();
      const dex = d.locator('.pk-dex');
      await dex.waitFor();
      await btn(d, '能力牌').click();
      await desk.capture('dex', view);
      await btn(d, '关闭手册').click();
      await d.getByRole('link', { name: '返回大厅' }).click();
      await d.locator('.box-screen').waitFor();
      assert.deepEqual(env.report.errors, []);
      env.report.checks = {
        admission: true,
        portrait: true,
        fullscreenAndLockRequested: true,
        updateBridge: 'fixture',
        directLayout: true,
        noInstallerRun: true,
      };
    },
  );
});
