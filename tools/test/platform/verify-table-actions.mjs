import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { withBlockedSave } from '../support/blocked-save.mjs';
import { checkTablePaint } from '../support/table-scene.mjs';

// Exercise the default surface through the real box. Use a stable deal for
// each game's first decision. No scene, guide or private hand in the lobby.
const options = {
  uno: { count: 3 },
  'power-grid': { count: 3 },
  'pokemon-encounters': { count: 3, variantId: 'original' },
  rummikub: { count: 3 },
  'modern-art': { count: 3 },
  avalon: { count: 5, variantId: 'configured' },
};
const button = (frame, name) =>
  frame.getByRole('button', { name, exact: true });
const wide = { width: 844, height: 390 },
  portrait = { width: 390, height: 844 };
const close = async (frame) => button(frame, '关闭面板').last().click();
const waitBoard = async ({ frame }) =>
  frame
    .locator('main.spatial-table .table-playfield > :first-child')
    .first()
    .waitFor();
const openMenu = async ({ frame }) => {
  await frame
    .locator('.table-playfield')
    .getByRole('button', { name: '设置', exact: true })
    .first()
    .click();
  await frame.locator('dialog.table-menu[open]').waitFor();
};
async function checkOrb(p, game, label) {
  const orb = p.frame.locator('body > .interaction-layer .interaction-orb');
  await orb.waitFor();
  await orb.evaluate(async (el) => {
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
    await Promise.allSettled(
      el
        .getAnimations()
        .filter((a) => a instanceof CSSTransition)
        .map((a) => a.finished),
    );
  });
  const measure = await orb.evaluate((el) => {
    const d = el.ownerDocument,
      r = el.getBoundingClientRect(),
      header = d.querySelector(
        '.table-playfield header:has([aria-label="设置"])',
      );
    const overlaps = [
      ...d.querySelectorAll(
        '.table-playfield :is(button,input,select,a[href])',
      ),
    ].filter((b) => {
      const rect = b.getBoundingClientRect();
      return (
        !!rect.width &&
        !!rect.height &&
        Math.min(rect.right, r.right) > Math.max(rect.left, r.left) &&
        Math.min(rect.bottom, r.bottom) > Math.max(rect.top, r.top) &&
        !b.closest('[inert]')
      );
    });
    return {
      rect: [r.left, r.top, r.width, r.height],
      overlaps: overlaps.map(
        (b) => b.getAttribute('aria-label') || b.textContent?.slice(0, 24),
      ),
      heading: [header?.clientWidth, header?.scrollWidth],
    };
  });
  console.log(game, label, JSON.stringify(measure));
  assert.equal(measure.overlaps.length, 0);
  assert(measure.rect[2] >= 44 && measure.rect[3] >= 44);
}
const back = async (frame) => button(frame, '返回').last().click();
const waitUntil = async (predicate, label) => {
  const t = performance.now();
  while (!predicate()) {
    assert(performance.now() - t < 7500, label);
    await new Promise((r) => setTimeout(r, 25));
  }
};

const resources = (frame) =>
  frame.locator('html').evaluate((el) =>
    el.ownerDocument.defaultView.performance
      .getEntriesByType('resource')
      .map((e) => new URL(e.name).pathname)
      .filter((p) => /\/(table|guide)-[^/]+\.js$/.test(p)),
  );
await verifyTable('catalog', async (env) => {
  const results = (env.report.tables = {});
  for (const id of Object.keys(options)) {
    const { rules, bot } = await import('../../../games/' + id + '/index.ts');
    const { count, variantId } = options[id];
    const game = { rules, bot, variantId };
    const names = ['朝云', '小船', '晚霞', '静海', '晴天'].slice(0, count);
    await withTable(
      env,
      { game, scene: id, seed: 11, names, lobby: true },
      async ({
        host,
        open,
        send,
        view,
        service,
        tokens,
        hostToken,
        committed,
      }) => {
        assert.equal(host().game.id, id);
        const h = await open('host');
        const active = id === 'rummikub' || id === 'uno' ? 2 : 0;
        const p = await open('phone', tokens[active]);
        for (const client of [h, p]) {
          const { frame } = client;
          await frame.locator('.box-screen').waitFor();
          assert.equal(await frame.locator('.table-playfield').count(), 0);
          await button(frame, '设置').first().click();
          const d = frame.locator('dialog[open]').last();
          await button(d, '游戏').click();
          await button(d, '视频').click();
          assert.equal(
            await d
              .getByRole('switch', { name: '立体桌面' })
              .getAttribute('aria-checked'),
            'true',
          );
          await close(frame);
          assert.deepEqual(await resources(frame), []);
        }
        await button(h.frame, '开始游戏').click();
        await waitUntil(() => host().status === 'playing', 'start');
        assert.deepEqual(p.page.viewportSize(), wide);
        await Promise.all([waitBoard(h), waitBoard(p)]);
        assert.equal(host().gameView.self ?? null, null);
        const mine = view(tokens[active]);
        assert.equal(mine.self.role, 'player');
        assert.equal(host().self.role, 'host');
        assert.equal(host().self.seatId, null);
        assert.equal(host().actions.length, 0);
        if (id === 'pokemon-encounters') {
          assert.equal(mine.actions.length, 6);
          assert(mine.decisionId);
          assert.equal(mine.gameView.peek ?? null, null);
          assert.equal(host().gameView.peek ?? null, null);
        } else assert.equal(mine.gameView.self?.seatId, mine.self.seatId);
        const start = host().revision;
        for (const client of [h, p]) {
          const { page, frame } = client;
          await client.sync();
          const board = frame.locator('.table-playfield');
          const actual = await board.evaluate((el) => [
            el.clientWidth,
            el.clientHeight,
            el.firstElementChild.clientWidth,
            el.firstElementChild.clientHeight,
          ]);
          const size = page.viewportSize();
          assert.deepEqual(actual, [
            size.width,
            size.height,
            size.width,
            size.height,
          ]);
          const chunks = await resources(frame);
          assert.equal(chunks.length, 1);
          assert.match(chunks[0], /\/table-/);
          await checkTablePaint(frame, id, client.device);
          if (client === p) await checkOrb(p, id, 'wide');
          await client.capture('opening', () => [innerWidth, innerHeight]);
          await openMenu(client);
          const dialog = frame.locator('dialog.table-menu[open]');
          assert.equal(
            await dialog.getByRole('link', { name: '返回大厅' }).count(),
            0,
          );
          assert.equal(
            await button(dialog, '牌桌管理').count(),
            client === h ? 1 : 0,
          );
          assert.equal(await button(dialog, '决策点回退').count(), 0);
          await button(dialog, '规则').click();
          const guide = dialog.locator('.table-guide');
          await guide.locator('article section img').first().waitFor();
          const count = await guide
            .locator('article img')
            .evaluateAll(async (images) => {
              await Promise.all(images.map((img) => img.decode()));
              return images.length;
            });
          assert(count >= 3);
          assert((await resources(frame)).some((p) => p.includes('/guide-')));
          await back(frame);
          await button(dialog, '游戏').click();
          await dialog
            .locator('[aria-label="游戏设置"][data-locked]')
            .waitFor();
          await button(dialog, '视频').click();
          await dialog.getByRole('switch', { name: '立体桌面' }).waitFor();
          await close(frame);
        }
        assert.equal(host().revision, start);
        await p.page.setViewportSize({ width: 568, height: 320 });
        await checkOrb(p, id, 'short');
        await p.capture('compact', () => [innerWidth, innerHeight]);
        await openMenu(p);
        await button(p.frame, '规则').click();
        await p.frame
          .locator('dialog .table-guide img')
          .last()
          .waitFor({ state: 'attached' });
        await p.frame
          .locator('.table-guide .box-overlay-panel__content')
          .evaluate((el) => (el.scrollTop = el.scrollHeight));
        await back(p.frame);
        await button(p.frame, '视频').click();
        await p.frame
          .getByRole('switch', { name: '立体桌面' })
          .scrollIntoViewIfNeeded();
        await close(p.frame);
        if (id === 'pokemon-encounters') {
          const slot = p.frame.locator('button[data-spot="0"]').first();
          await slot.tap();
          await slot.focus();
          assert.equal(await slot.getAttribute('aria-pressed'), 'true');
        }
        await p.page.setViewportSize(portrait);
        await p.page.locator('[data-turn-to="landscape"][open]').waitFor();
        assert(await p.page.locator('[data-player-root][inert]').count());
        await p.page.keyboard.press('Enter');
        assert.equal(host().revision, start);
        await p.page.setViewportSize(wide);
        await waitBoard(p);
        if (id === 'pokemon-encounters') {
          const slot = p.frame.locator('button[data-spot="0"]').first();
          await p.frame
            .locator('button[data-spot="0"][aria-pressed=true]')
            .first()
            .waitFor();
          const focused = await slot.evaluate(async (el) => {
            await new Promise((done) =>
              requestAnimationFrame(() => requestAnimationFrame(done)),
            );
            return el === el.ownerDocument.activeElement;
          });
          assert(focused, 'selected target lost focus on rotation');
          const flip = p.frame.locator('button.pk-action.pk-primary');
          assert.match(await flip.innerText(), /^翻开/);
          const toggle = async () => {
            const d = p.frame.locator('dialog[open]').last();
            await button(d, '视频').click();
            await d.getByRole('switch', { name: '立体桌面' }).click();
            await close(p.frame);
          };
          await openMenu(p);
          await toggle();
          await checkTablePaint(p.frame, id, p.device, true);
          assert.equal(await slot.getAttribute('aria-pressed'), 'true');
          await openMenu(p);
          await toggle();
          await waitBoard(p);
          assert.equal(await slot.getAttribute('aria-pressed'), 'true');
          assert.equal(host().revision, start);
          const peer = tokens[1];
          await send(peer, {
            type: 'game',
            decisionId: view(peer).decisionId,
            action: { type: 'initial-flip', slot: 1 },
          });
          await p.sync();
          assert.equal(await slot.getAttribute('aria-pressed'), 'true');
          const before = host().revision;
          const decision = view(tokens[0]).decisionId;
          await withBlockedSave(env, id, async () => {
            await flip.tap();
            await p.frame
              .locator('.spatial-table:visible .table-feedback')
              .getByText('操作未确认保存，请检查本地存储后重试。', {
                exact: true,
              })
              .waitFor();
            assert.equal(await p.frame.locator('.feedback:visible').count(), 1);
            await p.frame
              .locator('button.pk-action.pk-primary:enabled')
              .waitFor();
            assert.equal(host().revision, before);
            assert.equal(view(tokens[0]).decisionId, decision);
            assert.equal(await slot.getAttribute('aria-pressed'), 'true');
            assert.equal(
              await p.frame
                .locator('.toolbar-save-feedback[data-visible="true"]')
                .count(),
              0,
            );
            committed();
          });
          const original = service.room.command.bind(service.room);
          const status = service.room.commandStatus.bind(service.room);
          const queued = Promise.withResolvers(),
            ack = Promise.withResolvers();
          const requests = [],
            statuses = [];
          let firstId;
          service.room.command = async (token, message) => {
            if (message.command.type !== 'game')
              return original(token, message);
            firstId ??= message.actionId;
            requests.push(message.actionId === firstId);
            await queued.promise;
            const result = await original(token, message);
            await ack.promise;
            return result;
          };
          service.room.commandStatus = (token, message) => {
            const response = status(token, message);
            statuses.push([message.actionId === firstId, response.status]);
            return response;
          };
          try {
            await flip.tap();
            await waitUntil(() => statuses.length > 0, 'initial status');
            assert.deepEqual(statuses[0], [true, 'unknown']);
            await p.frame
              .locator('.spatial-table:visible .table-feedback')
              .getByText('尚未收到保存确认，请重试确认。', { exact: true })
              .waitFor();
            assert.equal(await flip.isDisabled(), true);
            assert.equal(before, host().revision);
            assert.equal(await slot.getAttribute('aria-pressed'), 'true');
            queued.resolve();
            await waitUntil(
              () => statuses.some((s) => s[1] === 'completed'),
              'same-command status receipt',
            );
            await p.sync();
            await h.sync();
            await p.frame
              .locator('.table-feedback .session-feedback')
              .waitFor({ state: 'detached' });
            assert(statuses.every((s) => s[0]));
            assert.deepEqual(requests, [true]);
            assert.equal(host().revision, before + 1);
            committed();
            assert.equal(host().gameView.initialDone.length, 2);
            assert.equal(
              await p.frame.locator('.toolbar-save-feedback').count(),
              0,
            );
          } finally {
            queued.resolve();
            ack.resolve();
            service.room.command = original;
            service.room.commandStatus = status;
          }
          const old = host();
          assert(old.history.length >= 2);
          await send(hostToken, {
            type: 'rollback',
            checkpointId: old.history.at(-1).id,
          });
          assert.equal(host().branch, old.branch + 1);
          assert(host().paused);
          await p.sync();
          await h.sync();
          await button(h.frame, '继续游戏').click();
          await waitUntil(() => !host().paused, 'resume rollback');
          await p.sync();
          await p.frame
            .locator('button[data-spot="0"]:enabled')
            .first()
            .waitFor();
          assert.equal(await slot.getAttribute('aria-pressed'), 'false');
          committed();
        }
        if (id !== 'pokemon-encounters') {
          const commandButtons = {
            uno: () => p.frame.locator('button[data-u=accept]'),
            rummikub: () => button(p.frame, '摸一张并结束回合'),
            'power-grid': () => button(p.frame, '确定区域'),
            'modern-art': () => p.frame.locator('.ma-rack .ma-go'),
            avalon: () => button(p.frame, '收起并确认身份'),
          };
          assert(view(tokens[active]).decisionId, 'expected an active seat');
          if (id === 'power-grid')
            for (const region of ['西北', '西南', '南部'])
              await button(p.frame, region).tap();
          if (id === 'modern-art') {
            await p.page.setViewportSize({ width: 568, height: 320 });
            await p.frame
              .locator('.ma-rack button[aria-label^="预选"]')
              .first()
              .tap();
            const confirm = p.frame.locator('.ma-rack .ma-go');
            await confirm.tap({ trial: true });
            await p.capture('offer', () => [innerWidth, innerHeight]);
          }
          if (id === 'avalon') await button(p.frame, '查看并确认身份').tap();
          assert.equal(host().revision, start, 'preview changed server');
          const control = commandButtons[id]();
          await p.commit(control, { observer: h });
          await p.sync();
          await p.frame
            .locator('.toolbar-save-feedback[data-visible=true]')
            .waitFor();
          assert.equal(host().revision, start + 1);
          committed();
        }
        await openMenu(h);
        await button(h.frame, '牌桌管理').click();
        await button(h.frame, '暂停游戏').click();
        await waitUntil(() => host().paused, 'pause');
        await close(h.frame);
        await button(h.frame, '继续游戏').click();
        await waitUntil(() => !host().paused, 'resume');
        await Promise.all([h.sync(), p.sync()]);
        committed();
        const before = host().revision;
        const beforeExit = p.page.viewportSize();
        assert(beforeExit.width > beforeExit.height);
        await p.frame
          .getByRole('link', { name: '返回大厅', exact: true })
          .tap();
        assert.deepEqual(p.page.viewportSize(), beforeExit);
        assert.equal(await p.page.locator('[data-turn-to]').count(), 0);
        await p.frame.locator('.box-screen').waitFor();
        await p.frame.getByRole('link', { name: '进入牌桌' }).click();
        await waitBoard(p);
        assert.deepEqual(p.page.viewportSize(), beforeExit);
        // A real tap can grant page fullscreen. Chromium on macOS rejects a
        // window bounds change until the browser has left fullscreen.
        await p.page.evaluate(async () => {
          if (document.fullscreenElement) await document.exitFullscreen();
        });
        await p.page.setViewportSize(wide);
        await waitBoard(p);
        assert.equal(before, host().revision);
        results[id] = { saved: true, reentered: true, orientation: true };
        assert.deepEqual(env.report.errors, []);
      },
    );
  }
});
