import assert from 'node:assert/strict';
import {
  checkTablePaint,
  displayResources,
  hasTableChunks,
  tableSelector,
} from './table-scene.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { join } from 'node:path';
import { AVATAR_PRESETS } from '../../../packages/protocol/src/avatars.ts';
import { captureBrowserScreenshot } from './screenshots.mjs';
import { digest } from '../runner/evidence.mjs';

// This is a normal table with synthetic players and distinct browser
// contexts. The host never joins. No connection or player token is logged.
export async function checkSignedClients({
  browser,
  release,
  code,
  blobs,
  marker,
  output,
  io,
  service,
}) {
  const { view, command, origin, hostToken } = service;
  const { gameId, variantId, releaseId } = release;
  const names = [
    '星河',
    '林间',
    '青葵',
    '海边',
    '流萤',
    '山川',
    '雨燕',
    '石竹',
    '薄荷',
    '云杉',
    '国槐',
    '碧空',
  ];
  const count = release.module.catalog.max;
  assert(Number.isInteger(count) && count >= 2 && count <= names.length);
  const result = { gameId, releaseId, seats: count, roles: [] };
  const gameTable = hasTableChunks(gameId, code);
  const chunks = gameTable
    ? code.files.filter((f) => /^web\/assets\/.+\.js$/.test(f.path))
    : [];
  const expected = [
    release.module.entries.web,
    ...release.module.styles,
    ...chunks.map((f) => f.path),
  ].map((path) => {
    const file = code.files.find((f) => f.path === path);
    assert(
      file &&
        path.startsWith('web/') &&
        Number.isSafeInteger(file.size) &&
        file.size > 0,
    );
    return {
      path: '/game-packages/' + releaseId + '/' + path,
      sha256: file.sha256,
      bytes: file.size,
    };
  });
  assert(expected.length > 1);
  const sceneId = gameId + '/table.pck';
  const pack = release.resourceMap[sceneId];
  const godot = Boolean(pack && (!gameTable || gameId === 'manila'));
  if (pack) {
    const resource = blobs.find(
      (blob) => blob.id === pack.blobId && blob.kind === 'resources',
    );
    const file = resource?.files.find((f) => f.path === pack.path);
    assert(file, 'No scene member for ' + gameId);
    if (godot)
      expected.push({
        path: '/game-packages/' + releaseId + '/resources/' + sceneId,
        bytes: file.size,
        sha256: file.sha256,
      });
  }
  const players = [],
    pages = [],
    issues = [];
  async function post(endpoint, body) {
    const response = await fetch(origin + '/api/session/' + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    const data = await response.json();
    assert(response.ok && data.ok, gameId + ' ' + endpoint + ' failed');
    return data;
  }
  try {
    if ((await view()).game?.id !== gameId)
      await command({ type: 'select-game', gameId });
    if (variantId && (await view()).game?.releaseRef !== releaseId)
      await command({ type: 'select-variant', variantId });
    assert.equal((await view()).game.releaseRef, releaseId);
    if (!(await view()).joinOpen)
      await command({ type: 'join-open', open: true });
    for (let i = 0; i < count; i++) {
      const { token } = await post('join', {
        name: names[i],
        avatarId: AVATAR_PRESETS[i].id,
        requestKey: randomBytes(32).toString('hex'),
      });
      const socket = io(origin, {
        auth: { token },
        transports: ['websocket'],
        forceNew: true,
        reconnection: false,
      });
      players.push({ token, socket, seat: i + 1 });
      await once(socket, 'room:view', { signal: AbortSignal.timeout(8000) });
      const { revision, instanceId, branch } = (await post('view', { token }))
        .view;
      const reply = await socket.timeout(6000).emitWithAck('room:command', {
        revision,
        instanceId,
        branch,
        actionId: randomUUID(),
        command: { type: 'ready', ready: true },
      });
      assert(reply.ok, 'Unable to ready a test seat');
    }
    const fresh = await command({ type: 'start' });
    assert.equal(fresh.seats.length, count);
    assert.equal(fresh.game.releaseRef, releaseId);
    assert(
      !fresh.self.seatId &&
        fresh.self.role === 'host' &&
        fresh.actions.length === 0,
    );
    const seats = await Promise.all(
      players.map(async ({ token, seat }) => {
        const { view: own } = await post('view', { token });
        assert(
          own.self.role === 'player' &&
            own.self.seatId === fresh.seats[seat - 1].id,
        );
        assert.equal(own.game.releaseRef, releaseId);
        assert.equal(own.instanceId, fresh.instanceId);
        return { token, seat, active: !!own.actions.length };
      }),
    );
    const active = seats.find((p) => p.active),
      other = seats.find((p) => p !== active);
    assert(active && other);
    const clients = [];
    for (const [role, account] of [
      ['host', { token: hostToken, seat: 0 }],
      ['desktop', other],
      ['phone', active],
    ]) {
      const phone = role === 'phone',
        admin = role === 'host';
      const page = await browser.newPage({
        viewport: phone
          ? { width: 844, height: 390 }
          : { width: 1280, height: 720 },
        ...(phone
          ? {
              hasTouch: true,
              isMobile: true,
              userAgent:
                'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
            }
          : {}),
        reducedMotion: 'reduce',
      });
      pages.push(page);
      page.setDefaultTimeout(12000);
      await page.addInitScript(
        ({ origin, admin, token }) => {
          if (location.origin !== origin) return;
          if (admin) sessionStorage.setItem('tablemax-host', token);
          else {
            localStorage.setItem('tablemax-player', token);
            localStorage.setItem('tablemax-workspace-display-mode-v2', 'wide');
          }
        },
        { origin, admin, token: account.token },
      );
      const received = new Map();
      await page.route('**/*', (route) => {
        if (new URL(route.request().url()).origin === origin)
          return route.continue();
        issues.push(role + ' non-local request');
        return route.abort();
      });
      page.on('pageerror', (err) => issues.push(role + ' ' + err.name));
      page.on('response', (response) => {
        const path = new URL(response.url()).pathname;
        if (response.status() >= 400)
          issues.push(role + ' status ' + response.status());
        if (!path.startsWith('/game-packages/')) return;
        if (!path.startsWith('/game-packages/' + releaseId + '/'))
          issues.push(role + ' unexpected release');
        if (gameTable && !godot && path.endsWith('/' + sceneId))
          issues.push(role + ' unexpected legacy scene download');
        if (expected.some((f) => f.path === path) && response.ok())
          received.set(path, response);
      });
      const frame = admin
        ? page
        : page.frameLocator('iframe[data-player-frame]');
      async function sync(current) {
        assert.equal(current.instanceId, fresh.instanceId);
        assert.equal(current.branch, fresh.branch);
        const root = frame
          .locator(
            '.room-root[data-room-instance="' +
              current.instanceId +
              '"][data-room-branch="' +
              current.branch +
              '"][data-room-revision="' +
              current.revision +
              '"]',
          )
          .locator(gameTable ? tableSelector(gameId) : '[' + marker + ']')
          .first();
        await root.waitFor();
        return root;
      }
      async function loaded() {
        if (!admin)
          await page
            .locator(
              '[data-table-surface=landscape] iframe[data-player-frame]:not([inert])',
            )
            .waitFor();
        if (gameTable) {
          const paint = await checkTablePaint(frame, gameId, role);
          assert.equal(paint.resources, 0);
          const signedGuide = expected.find((f) =>
            /\/guide-[^/]+\.js$/.test(f.path),
          );
          const signedScene = expected.find((f) =>
            /\/(?:table|official)-[^/]+\.js$/.test(f.path),
          );
          assert(received.has(signedScene.path), role + ' missing scene chunk');
          assert(
            !received.has(signedGuide.path),
            role + ' loaded guide before request',
          );
          const click = (target) => (phone ? target.tap() : target.click());
          await click(
            frame
              .getByRole('button', { name: '游戏菜单', exact: true })
              .first(),
          );
          const panel = frame.locator('dialog.table-menu[open]');
          await click(panel.getByRole('button', { name: '设置', exact: true }));
          const options = panel.locator('.unified-settings-panel');
          const environment = options.getByRole('switch', {
            name: '环境音',
            exact: true,
          });
          assert.equal(
            await environment.getAttribute('aria-checked'),
            String(admin),
          );
          await click(
            options.getByRole('button', { name: '游戏', exact: true }),
          );
          const local = {
            'pokemon-encounters': '自动切换视角',
            ra: '玩家拍卖推船',
          }[gameId];
          if (local) {
            const control = options.getByRole('switch', {
              name: local,
              exact: true,
            });
            if (admin) assert.equal(await control.count(), 0);
            else {
              assert.equal(await control.getAttribute('aria-checked'), 'false');
              assert(await control.isEnabled());
            }
          }
          const rule = { ra: '公开计分', uno: '补牌传递' }[gameId];
          if (rule)
            assert(
              await options
                .getByRole('switch', { name: rule, exact: true })
                .isDisabled(),
            );
          await click(
            options.getByRole('button', { name: '视频', exact: true }),
          );
          if (phone)
            assert.equal(
              await options.locator('.display-settings-fields').count(),
              0,
            );
          await click(
            options.getByRole('button', { name: '返回', exact: true }),
          );
          await click(panel.getByRole('button', { name: '规则', exact: true }));
          const illustrations = panel.locator('.table-guide img');
          await illustrations.first().waitFor();
          assert((await illustrations.count()) > 0);
          await illustrations.evaluateAll((images) =>
            Promise.all(images.map((image) => image.decode())),
          );
          await click(panel.getByRole('button', { name: '关闭面板' }));
          await panel.waitFor({ state: 'detached' });
          assert(received.has(signedGuide.path), role + ' missing guide chunk');
        } else if (godot) {
          await frame
            .locator('[data-table-scene=ready] canvas')
            .waitFor({ timeout: 40000 });
          assert.equal(
            await frame.locator('[data-table-scene] canvas').count(),
            1,
          );
        }
        assert.equal(
          received.size,
          expected.length,
          'Signed entry or style missing',
        );
        for (const file of expected) {
          const response = received.get(file.path);
          assert(response);
          const body = await response.body();
          assert.equal(body.length, file.bytes, role + ' mapped length');
          assert.equal(digest(body), file.sha256, role + ' mapped bytes');
        }
        assert.deepEqual(issues, []);
      }
      const started = performance.now();
      await page.goto(origin + (admin ? '/host/game' : '/player/game'));
      const root = await sync(fresh);
      const mountedMs = performance.now() - started;
      await loaded();
      const geometry = await root.evaluate(async (node) => {
        const doc = node.ownerDocument;
        await doc.fonts.ready;
        const images = [...doc.images].filter(
          (img) => img.loading !== 'lazy' && img.currentSrc,
        );
        await Promise.all(images.map((img) => img.decode()));
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        );
        const b = node.getBoundingClientRect();
        return {
          width: innerWidth,
          height: innerHeight,
          visible: b.width > 0 && b.height > 0 && b.top < innerHeight,
          overflow: doc.documentElement.scrollWidth - innerWidth,
          images: images.length,
          buttons: node.querySelectorAll('button').length,
          scene: node.closest('main.spatial-table[data-table-active]')
            ? 'table'
            : (node.querySelector('[data-table-scene]')?.dataset.tableScene ??
              'flat'),
          wasmRequests: performance
            .getEntriesByType('resource')
            .filter((r) => r.name.endsWith('/godot.wasm')).length,
        };
      });
      assert(
        geometry.visible && geometry.buttons > 0 && geometry.overflow <= 1,
        JSON.stringify({ gameId, role, geometry }),
      );
      assert.equal(
        geometry.scene,
        gameTable ? 'table' : godot ? 'ready' : 'flat',
      );
      geometry.wasmRequests += (await displayResources(page)).filter(
        (r) => r.type === 'wasm',
      ).length;
      assert.equal(geometry.wasmRequests, godot ? 1 : 0);
      const shot =
        gameId + '-' + (variantId ?? 'default') + '-' + role + '.png';
      const image = await captureBrowserScreenshot(page, {
        path: join(output, shot),
        animations: 'disabled',
      });
      result.roles.push({
        role,
        seat: account.seat,
        geometry,
        mountedMs,
        shot,
        sha256: digest(image),
        verifiedMembers: received.size,
        verifiedBytes: expected.reduce((sum, f) => sum + f.bytes, 0),
      });
      clients.push({ sync, page, loaded, received });
    }
    const paused = await command({ type: 'pause' });
    assert(paused.paused);
    await Promise.all(clients.map((c) => c.sync(paused)));
    const resumed = await command({ type: 'resume' });
    assert(!resumed.paused);
    await Promise.all(clients.map((c) => c.sync(resumed)));
    const mobile = clients[2];
    mobile.received.clear();
    await mobile.page.reload();
    await mobile.sync(resumed);
    await mobile.loaded();
    if (gameTable) {
      const hostPage = clients[0].page;
      await hostPage
        .getByRole('button', { name: '游戏菜单', exact: true })
        .first()
        .click();
      await hostPage.locator('dialog.table-menu[open] a[href="/host"]').click();
      await hostPage.locator('.box-screen').waitFor();
      await hostPage
        .getByRole('button', { name: '玩法说明', exact: true })
        .click();
      const intro = hostPage.getByRole('dialog', {
        name: '游戏介绍',
        exact: true,
      });
      await intro.locator('.game-overview__goal').waitFor();
      const illustrations = intro.locator('img.game-overview__illustration');
      if (gameId === 'ra') assert.equal(await illustrations.count(), 3);
      const urls = await illustrations.evaluateAll(async (images) =>
        Promise.all(
          images.map(async (img) => {
            await img.decode();
            return new URL(img.src).pathname;
          }),
        ),
      );
      for (const url of urls)
        assert(
          url.startsWith(
            '/game-packages/' + releaseId + '/resources/' + gameId + '/',
          ),
          gameId + ' cross-release illustration',
        );
      result.overview = {
        steps: await intro.locator('article').count(),
        signedImages: urls.length,
      };
      assert(result.overview.steps > 0);
      await intro.getByRole('button', { name: '关闭面板' }).click();
    }
    const end = await view();
    assert.equal(end.revision, resumed.revision);
    assert.equal(end.instanceId, fresh.instanceId);
    assert.equal(end.game.releaseRef, releaseId);
    assert.deepEqual(issues, []);
    result.synced = {
      pause: paused.revision,
      resume: resumed.revision,
      reloaded: true,
    };
    result.status = 'passed';
    return result;
  } finally {
    await Promise.all(pages.map((page) => page.close()));
    for (const p of players) p.socket.disconnect();
  }
}
