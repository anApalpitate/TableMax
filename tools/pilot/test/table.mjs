import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { launchTestBrowser } from '../../test/support/browser-test.mjs';
import { openStudy } from '../study.mjs';
import { library } from '../library.mjs';

const { PNG } = createRequire(
  new URL('../../../apps/server/package.json', import.meta.url),
)('pngjs');
const engine = process.argv.includes('--webkit') ? 'webkit' : 'edge';
const players = [
  '青屿',
  '白帆',
  '晴空',
  '海潮',
  '新月',
  '枫叶',
  '芦苇',
  '小朵',
  '樱桃',
  '墨云',
];
export const button = (page, name) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
export const object = (page, id) =>
  page.locator('[data-object="' + id + '"]').first();
export const action = (page, id) =>
  page.locator('[data-act="' + id + '"]').first();
export const choice = (page, id) =>
  page.locator('[data-choice="' + id + '"]').first();
export const info = (page) =>
  page.locator('.pilot-board').evaluate((node) => ({ ...node.dataset }));
export const revision = (page) =>
  page.locator('.pilot-board').getAttribute('data-revision');
export async function saved(page, from) {
  await page.waitForFunction(
    (previous) => {
      const root = document.querySelector('.pilot-board');
      return (
        root &&
        root.dataset.revision !== previous &&
        root.dataset.ready === 'true'
      );
    },
    from,
    { timeout: 24000 },
  );
}

export async function ready(page, game) {
  const target =
    game === 'manila'
      ? '[data-frame=ready]'
      : game === 'ra'
        ? '.sun-bank[data-art=painted]'
        : game === 'uno'
          ? '.u8-table[data-art=painted]'
          : '.pilot-playfield [aria-label="游戏菜单"]';
  await page.locator(target).waitFor({ timeout: 62000 });
  await page.locator('.pilot-board[data-ready="true"]').waitFor();
}
export async function turnPhone(page, size) {
  await page.setViewportSize({ width: size[0], height: size[1] });
  if (size[0] < size[1]) {
    await page.getByRole('alertdialog', { name: '请横放手机' }).waitFor();
    assert.ok(
      await page.locator('.pilot-board').evaluate((node) => node.inert),
    );
  } else {
    await page.locator('.pilot-curtain').waitFor({ state: 'hidden' });
    await page.waitForFunction(
      () => !document.querySelector('.pilot-board')?.inert,
    );
  }
}

/** A WebGL context may be live while the compositor shows only the CSS
 * background. Compare against this same view without the canvas. No reference
 * bitmap, particular palette, camera angle or panel position is required. */
export async function rendered(page) {
  const canvas = page.locator('.pilot-playfield canvas').first();
  await canvas.waitFor({ state: 'visible' });
  const rect = await canvas.boundingBox();
  assert.ok(rect && rect.width > 0 && rect.height > 0);
  const shot = async () =>
    PNG.sync.read(await page.screenshot({ scale: 'css', caret: 'initial' }));
  const visible = await shot();
  const visibility = await canvas.evaluate((node) => {
    const value = node.style.visibility;
    node.style.visibility = 'hidden';
    return value;
  });
  let hidden;
  try {
    hidden = await shot();
  } finally {
    await canvas.evaluate(
      (node, value) => (node.style.visibility = value),
      visibility,
    );
  }
  const width = visible.width;
  assert.equal(hidden.width, width);
  assert.equal(hidden.height, visible.height);
  const changed = [0, 0, 0, 0];
  for (
    let y = Math.ceil(Math.max(0, rect.y));
    y < Math.min(rect.y + rect.height, visible.height);
    y += 3
  )
    for (
      let x = Math.ceil(Math.max(0, rect.x));
      x < Math.min(rect.x + rect.width, width);
      x += 3
    ) {
      const i = (y * width + x) * 4;
      const difference = [0, 1, 2].reduce(
        (sum, c) => sum + Math.abs(visible.data[i + c] - hidden.data[i + c]),
        0,
      );
      if (difference > 24)
        changed[
          Number(x > rect.x + rect.width / 2) +
            2 * Number(y > rect.y + rect.height / 2)
        ]++;
    }
  assert.ok(
    changed.every((n) => n > 12),
    'Missing 3D image after compositing: ' + changed.join(','),
  );
}

export async function withScreens(
  { game, mode = 'play', humans = 1, still = false, setup, prepared = false },
  run,
) {
  const app = await openStudy(
    process.argv.includes('--single') ? game : undefined,
  );
  const browser = await launchTestBrowser({
    channel: 'msedge',
    headless: true,
  });
  let secondary;
  const errors = [],
    times = [];
  const name = library[game].name;
  const reducedMotion = still ? 'reduce' : 'no-preference';
  const start = performance.now();
  const mark = (...args) =>
    times.push([Math.round(performance.now() - start), ...args]);
  try {
    if (engine === 'webkit')
      secondary = await launchTestBrowser({
        webkitFixture: true,
        headless: true,
      });
    const host = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion,
    });
    function track(p) {
      p.setDefaultTimeout(16500);
      p.on('pageerror', (err) => errors.push(err.message.slice(0, 140)));
      p.on('console', (msg) => {
        if (
          msg.type() === 'error' &&
          /WebGL.+INVALID|SCRIPT ERROR|Uncaught|Failed to load resource.+404/.test(
            msg.text(),
          )
        )
          errors.push(msg.text().slice(0, 180));
      });
    }
    track(host);
    await host.goto(app.url);
    if (mode !== 'play')
      await button(
        host,
        mode === 'raise' ? '多人追价' : game === 'ra' ? '必须出价' : '第 13 格',
      ).click();
    assert.ok(
      !(await host.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .some((r) => r.name.includes('.wasm')),
      )),
    );
    await button(host, new RegExp('开桌 · ' + name)).click();
    const url = await host.locator('.pilot-invite a').getAttribute('href');
    assert.equal(new URL(url).hostname, '127.0.0.1');
    assert.equal(url, new URL(url).origin + '/');
    mark('opened');
    const phones = [];
    const all = [host];
    for (let i = 0; i < humans; i++) {
      const phone = await (secondary ?? browser).newPage({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: i === 0 ? 1.5 : 1,
        hasTouch: true,
        isMobile: true,
        reducedMotion,
      });
      track(phone);
      phones.push(phone);
      all.push(phone);
      await setup?.(phone, i);
      await phone.goto(url);
      await phone.getByRole('textbox').fill(players[i]);
      await button(phone, '入座').tap();
      await button(phone, '准备').waitFor();
      mark('seated', i + 1);
    }
    const min =
      library[game].modes.find((v) => v.code === mode)?.seats ??
      library[game].players[0];
    if (humans < min) await button(host, /补齐/).click();
    await host
      .locator('.pilot-crew li')
      .nth(Math.max(humans, min) - 1)
      .waitFor();
    for (const [i, p] of phones.entries()) {
      await button(p, '准备').tap();
      await p.setViewportSize(
        i ? { width: 568, height: 320 } : { width: 844, height: 390 },
      );
    }
    if (prepared && game === 'manila')
      await Promise.all(
        all.map((p) =>
          p.waitForFunction(
            () =>
              document.querySelector('[data-progress=prepared]') ||
              !window.OffscreenCanvas ||
              !HTMLCanvasElement.prototype.transferControlToOffscreen,
            null,
            { timeout: 56000 },
          ),
        ),
      );
    mark('start');
    await button(phones[0], '开始试玩').tap();
    await Promise.all(
      all.map(async (p, i) => {
        await ready(p, game);
        mark('rendered', i);
      }),
    );
    const value = await run({ host, phones, all, app, mark });
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({ engine, game, mode, humans, still, times, value }),
    );
    return value;
  } catch (err) {
    console.error(
      JSON.stringify({
        engine,
        game,
        mode,
        humans,
        times,
        errors: errors.slice(0, 4),
      }),
    );
    throw err;
  } finally {
    await secondary?.close();
    await browser.close();
    await app.close();
  }
}
