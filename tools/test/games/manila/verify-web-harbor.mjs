import assert from 'node:assert/strict';
import * as game from '../../../../games/manila/index.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { displayResources } from '../../support/table-scene.mjs';

function geometry(root) {
  const rect = (el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return [x, y, width, height].map(Math.round);
  };
  const stage = root.querySelector('[data-table-scene]');
  const canvas = stage.querySelector('canvas');
  return {
    width: innerWidth,
    height: innerHeight,
    surface: rect(stage),
    pixels: canvas && [canvas.width, canvas.height],
    state: stage.dataset.tableScene,
    slots: [...root.querySelectorAll('.mn-boat')].map(rect),
    ticks: [...root.querySelectorAll('[data-mn-cell="13"]')].map(rect),
    geometry: [
      '.mn-toolbar-tools',
      '.mn-status',
      '.mn-private',
      '.mn-stand',
      '.mn-lane',
      '.mn-track',
      '.mn-lane-control',
      '.mn-lane-heading',
      '.mn-controls',
      '.mn-board-actions',
      '[data-manila-action=bid]',
    ].map((s) => {
      const el = root.querySelector(s);
      return [s, el ? rect(el) : null];
    }),
    privatePanel: !!root.querySelector('[data-mn-wallet]'),
    overflow: document.documentElement.scrollWidth - innerWidth,
    resources: performance
      .getEntriesByType('resource')
      .filter((x) => /\.(pck|wasm)$/.test(x.name))
      .map((x) => ({
        type: x.name.split('.').at(-1),
        bytes: x.encodedBodySize,
        decoded: x.decodedBodySize,
      })),
  };
}
async function painted(client) {
  const layer = client.frame.locator('[data-table-scene=ready]');
  const terminal = client.frame.locator(
    '[data-table-scene]:not([data-table-scene=pending])',
  );
  await terminal.waitFor({ state: 'attached', timeout: 40000 });
  assert.equal(
    await terminal.getAttribute('data-table-scene'),
    'ready',
    client.device + ' must draw actual WebGL',
  );
  await layer.locator('canvas').waitFor();
  await client.measureScreen(geometry);
}
await verifyTable('manila', async (env) => {
  await withTable(
    env,
    { game, scene: 'harbor3d', seed: 23882, names: ['远帆', '兰舟', '白帆'] },
    async ({
      tokens,
      view,
      act,
      host,
      open,
      send,
      hostToken,
      submissions,
      committed,
      retryLast,
    }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const actor = () => tokens.find((token) => view(token).actions.length);
      async function play(match) {
        const token = actor();
        const action = view(token).actions.find(match);
        assert(action, host().gameView.phase);
        await act(token, action);
      }
      const bidder = actor();
      const admin = await open('host');
      const initial = await open('phone', bidder);
      await Promise.all([painted(admin), painted(initial)]);
      env.report.auction = await initial.capture('auction', geometry);
      await admin.capture('auction', geometry);
      assert.equal(await initial.frame.locator('[data-commodity]').count(), 4);
      const boxes = Object.fromEntries(env.report.auction.geometry);
      const stand = boxes['.mn-stand'];
      const button = boxes['[data-manila-action=bid]'];
      assert(
        stand[1] + stand[3] <= button[1] &&
          button[1] + button[3] <= env.report.auction.height,
        JSON.stringify(boxes),
      );
      const bid = initial.frame.locator('#mn-bid-amount');
      await bid.fill('1');
      await initial.commit(
        initial.frame.locator('[data-manila-action="bid"]'),
        { observer: admin },
      );
      while (host().gameView.phase === 'auction')
        await play((a) => a.type === 'pass');
      await initial.sync();
      const share = initial.frame.locator('button[data-mn-stand="silk"]');
      const bidCount = submissions();
      await share.tap();
      await initial.frame
        .getByRole('button', { name: '确认购买', exact: true })
        .waitFor();
      await initial.capture('share', geometry);
      await initial.frame
        .locator('.mn-confirm')
        .getByText('取消', { exact: true })
        .tap();
      assert.equal(submissions(), bidCount);
      await play((a) => a.type === 'skip-share');
      await play(
        (a) =>
          a.type === 'setup' &&
          a.cargos.join() === 'silk,jade,ginseng' &&
          a.positions.join() === '5,3,1',
      );
      const mover = actor();
      const observer = tokens.find((t) => t !== mover);
      const check = async (client) => {
        client.page.on('console', (message) => {
          if (
            message.type() === 'error' ||
            message.text().includes('[table-3d]')
          )
            console.log(
              client.device,
              message.text().split('\n')[0].slice(0, 220),
            );
        });
        await painted(client);
        const g = await client.capture('harbor', geometry);
        g.resources.push(...(await displayResources(client.page)));
        assert.equal(g.slots.length, 3);
        if (client.device === 'phone') {
          assert.equal(g.ticks.length, 3);
          assert(
            g.ticks.every(([, y, , h]) => y >= 0 && y + h <= g.height + 1),
            JSON.stringify(g.ticks),
          );
        }
        assert(
          g.slots.every(
            ([x, y, w, h]) =>
              x >= 0 && y >= 0 && x + w <= g.width + 1 && y + h <= g.height + 1,
          ),
          JSON.stringify(g.slots),
        );
        assert.equal(g.privatePanel, client.device !== 'host');
        assert(g.overflow <= 1);
        assert(
          g.resources.some((x) => x.type === 'wasm' && x.decoded === 32012415),
        );
        assert(g.resources.some((x) => x.type === 'pck' && x.decoded > 0));
        return g;
      };
      await Promise.all([initial.sync(), admin.sync()]);
      env.report.public = await check(admin);
      const phone = mover === bidder ? initial : await open('phone', mover);
      env.report.player = await check(phone);
      const other =
        observer === bidder ? initial : await open('phone', observer);
      await check(other);
      const requested = view(mover).actions.find(
        (a) => a.type === 'place' && a.space === 'cargo-silk-0',
      );
      assert(requested);
      const before = submissions();
      const handle = phone.frame.locator(
        '[data-manila-drop="space:cargo-silk-0"].mn-boat-handle',
      );
      await handle.tap();
      await phone.frame
        .getByRole('button', { name: '确认派遣', exact: true })
        .waitFor();
      await phone.capture('quote', geometry);
      const toggle = async (wasEnabled) => {
        await phone.frame
          .getByRole('button', { name: '菜单', exact: true })
          .tap();
        const settings = phone.frame.locator(
          '.game-menu-settings .countdown-settings-control',
        );
        await settings.tap();
        const options = phone.frame.locator('.unified-settings-panel');
        await options.getByRole('button', { name: '视频', exact: true }).tap();
        const button = options.getByRole('switch', { name: '立体桌面' });
        assert.equal(
          await button.getAttribute('aria-checked'),
          String(wasEnabled),
        );
        await button.tap();
        assert.equal(
          await button.getAttribute('aria-checked'),
          String(!wasEnabled),
        );
        await phone.page.keyboard.press('Escape');
        await options.waitFor({ state: 'detached' });
        if (await settings.isVisible())
          await phone.page.keyboard.press('Escape');
        await settings.waitFor({ state: 'detached' });
        await phone.frame
          .getByRole('button', { name: '确认派遣', exact: true })
          .waitFor();
        assert.equal(submissions(), before);
      };
      await toggle(true);
      await phone.frame
        .locator('[data-table-scene]')
        .waitFor({ state: 'detached' });
      assert.equal(
        await other.frame.locator('[data-table-scene=ready] canvas').count(),
        1,
      );
      await toggle(false);
      await painted(phone);
      env.report.preferencePreservedSelection = true;
      for (const client of [other, admin]) {
        assert.equal(
          await client.frame
            .locator('.mn-confirm,[data-selected-space=true]')
            .count(),
          0,
        );
      }
      assert.equal(submissions(), before);
      await phone.commit(
        phone.frame.getByRole('button', { name: '确认派遣', exact: true }),
        { observer: admin },
      );
      await Promise.all([phone.sync(), other.sync()]);
      assert.equal(
        committed().spaces.find((s) => s.id === requested.space).occupant,
        view(mover).self.seatId,
      );
      await retryLast(mover, requested);
      await admin.capture('saved', geometry);
      await phone.capture('saved', geometry);
      const prior = host().revision;
      const canvas = phone.frame.locator('[data-table-scene] canvas');
      await canvas.evaluate((el) =>
        el.dispatchEvent(new Event('webglcontextlost')),
      );
      await phone.frame
        .locator('[data-table-scene=fallback]')
        .waitFor({ state: 'attached' });
      await phone.capture('lost', geometry);
      assert.equal(await canvas.count(), 0);
      assert.equal(host().revision, prior);
      await other.frame.getByRole('link', { name: '返回盒子' }).tap();
      await other.page
        .locator('.phone-orientation-guard[data-turn-to=portrait]')
        .waitFor();
      await other.page.setViewportSize({ width: 390, height: 844 });
      await other.frame.getByRole('link', { name: '进入牌桌' }).tap();
      await other.page.setViewportSize({ width: 844, height: 390 });
      await painted(other);
      assert.equal(await other.frame.locator('canvas').count(), 1);
      assert.equal(host().revision, prior);
      env.report.reentry = true;
    },
  );
});
