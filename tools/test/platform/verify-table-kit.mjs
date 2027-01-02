import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { checkTablePaint } from '../support/table-scene.mjs';

const entries = {
  rummikub: [4, '[aria-label="各家战绩"]'],
  'power-grid': [6, '.kw-progress'],
  'modern-art': [5, '[aria-label="记录"]'],
  avalon: [10, '[aria-label="圆桌纪事"]'],
  uno: [6, '[aria-label="本局记录"]'],
  'pokemon-encounters': [6, '[aria-label="全桌场地"]'],
  ra: [5, '.sun-progress'],
  manila: [5, '[aria-label="航次账册"]'],
};
const names = [
  '程远',
  '青岚',
  '小夏',
  '叶深',
  '六月',
  '白露',
  '小鹿',
  '远山',
  '琥珀',
  '雨辰',
];
const button = (f, name) => f.getByRole('button', { name, exact: true });
const imageMetrics = () => [
  innerWidth,
  innerHeight,
  document.documentElement.scrollWidth,
];
async function checkScrollEnd(dialog, where) {
  const problems = await dialog.evaluate(async (root) => {
    const issues = [];
    const rect = root.getBoundingClientRect();
    if (rect.top < -1 || rect.bottom > innerHeight + 1)
      issues.push(['dialog', rect.top, rect.bottom, innerHeight]);
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (
        !el.clientHeight ||
        el.scrollHeight <= el.clientHeight + 1 ||
        !['auto', 'scroll'].includes(getComputedStyle(el).overflowY)
      )
        continue;
      const start = el.scrollTop;
      el.scrollTo({ top: el.scrollHeight, behavior: 'instant' });
      const box = el.getBoundingClientRect();
      if (
        el.scrollHeight - el.clientHeight - el.scrollTop > 1 ||
        box.bottom > innerHeight + 1 ||
        box.top < -1
      )
        issues.push([
          el.className,
          box.top,
          box.bottom,
          el.scrollHeight - el.clientHeight - el.scrollTop,
        ]);
      el.scrollTo({ top: start, behavior: 'instant' });
    }
    return issues;
  });
  assert.deepEqual(problems, [], where + ' ' + JSON.stringify(problems));
}

async function settings(frame) {
  await button(frame, '设置').first().click();
  const dialog = frame.locator('dialog.table-menu[open]');
  const s = dialog;
  await s.waitFor();
  assert.equal(
    await s.getByRole('switch', { name: '声音', exact: true }).count(),
    1,
  );
  const sizes = await s
    .locator('.settings-tabs button')
    .evaluateAll((buttons) =>
      buttons.map((button) => {
        const { width, height, x, y } = button.getBoundingClientRect();
        return {
          width,
          height,
          visible: button.contains(
            document.elementFromPoint(x + width / 2, y + height / 2),
          ),
          fits:
            button.scrollWidth <= button.clientWidth + 1 &&
            button.scrollHeight <= button.clientHeight + 1,
        };
      }),
    );
  assert(
    sizes.length >= 4 &&
      sizes.every(
        (b) =>
          b.visible &&
          b.fits &&
          b.height >= 44 &&
          Math.abs(b.width - sizes[0].width) < 1 &&
          Math.abs(b.height - sizes[0].height) < 1,
      ),
    JSON.stringify(sizes),
  );
  return s;
}
async function close(frame) {
  await frame
    .locator('dialog.table-menu[open]')
    .getByRole('button', { name: '关闭面板', exact: true })
    .last()
    .click();
  await frame.locator('dialog.table-menu[open]').waitFor({ state: 'detached' });
}
async function verifyFonts(frame) {
  const faces = await frame.locator('body').evaluate(async () => {
    const sizes = ['600 18px TMText', '750 20px TMTitle', '700 24px TMNum'];
    return Promise.all(
      sizes.map(async (face, i) =>
        (await document.fonts.load(face, i === 2 ? '6913' : '游戏设置')).map(
          (f) => f.status,
        ),
      ),
    );
  });
  assert.deepEqual(faces, [['loaded'], ['loaded'], ['loaded']]);
}
async function audio(frame, s, host) {
  const toggle = s.getByRole('switch', { name: '背景音乐', exact: true });
  const range = s.getByRole('slider', { name: '音乐音量', exact: true });
  const snapshot = async () =>
    toggle.evaluate((el) => {
      const track = el.querySelector('.settings-switch');
      const knob = getComputedStyle(track, '::after');
      return [
        el.getAttribute('aria-checked'),
        getComputedStyle(track).backgroundColor,
        knob.backgroundColor,
        new DOMMatrix(knob.transform === 'none' ? undefined : knob.transform)
          .m41,
      ];
    });
  const expected = (on) => [
    String(on),
    on ? 'rgb(21, 116, 92)' : 'rgb(217, 222, 223)',
    'rgb(255, 255, 255)',
    on ? 22 : 0,
  ];
  assert.deepEqual(await snapshot(), expected(host));
  assert.equal(await range.isEnabled(), host);
  assert.equal(await range.inputValue(), '24');
  if (!host) {
    // Inspect real Web Audio nodes. Keep the test browser muted.
    await frame.locator('body').evaluate(() => {
      const start = AudioBufferSourceNode.prototype.start;
      window.roomSources = [];
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.loop) window.roomSources.push(this);
        return start.apply(this, args);
      };
    });
  }
  await toggle.click();
  assert.deepEqual(await snapshot(), expected(!host));
  assert.equal(await range.isEnabled(), !host);
  if (!host) {
    await range.press('ArrowRight');
    assert.equal(await range.inputValue(), '25');
    await frame.locator('body').evaluate(async () => {
      const start = performance.now();
      while (window.roomSources.length < 1 && performance.now() - start < 2000)
        await new Promise((r) => requestAnimationFrame(r));
      const nodes = window.roomSources;
      if (
        nodes.length !== 1 ||
        !(nodes[0].buffer.duration >= 140 && nodes[0].buffer.duration <= 145) ||
        nodes[0].context.state !== 'running'
      )
        throw Error('Missing looped soundtrack');
    });
  }
  await toggle.click();
  assert.deepEqual(await snapshot(), expected(host));
  if (!host) {
    await frame.locator('body').evaluate(async () => {
      const ctx = window.roomSources[0].context;
      const start = performance.now();
      while (ctx.state !== 'closed' && performance.now() - start < 2000)
        await new Promise((r) => requestAnimationFrame(r));
      if (ctx.state !== 'closed') throw Error('Music did not stop');
    });
  }
}
await verifyTable('catalog', async (env) => {
  env.report.checks = [];
  for (const [id, [count, record]] of Object.entries(entries)) {
    const game = await import('../../../games/' + id + '/index.ts');
    await withTable(
      env,
      { game, scene: id, names: names.slice(0, count), seed: 11 },
      async ({ open, host, tokens, submissions, send, hostToken }) => {
        if (host().paused) await send(hostToken, { type: 'resume' });
        const admin = await open('host'),
          user = await open('phone', tokens[0]),
          desk = await open('desktop', tokens[1]);
        const before = [host().revision, submissions()];
        for (const c of [user, desk, admin]) {
          const { frame } = c;
          await checkTablePaint(frame, id, c.device);
          await verifyFonts(frame);
          const s = await settings(frame);
          if (id === 'ra') await c.capture('aligned', imageMetrics);
          if (c !== desk) await audio(frame, s, c === admin);
          if (c === user) {
            await c.capture('audio', imageMetrics);
            await button(s, '游戏').click();
            await c.capture('settings', imageMetrics);
            await button(s, '视频').click();
            await s.getByRole('switch', { name: '立体桌面' }).click();
            await close(frame);
            await checkTablePaint(frame, id, c.device, true);
            await checkTablePaint(admin.frame, id, admin.device);
            await c.capture('light', imageMetrics);
            const next = await settings(frame);
            assert.equal(
              await next
                .getByRole('slider', { name: '音乐音量', exact: true })
                .inputValue(),
              '25',
            );
          }
          await button(frame, '规则').click();
          const guide = frame.locator('.tm-guide, .tm-book');
          await guide.locator('article img').first().waitFor();
          await c.capture('guide', imageMetrics);
          await checkScrollEnd(guide, id + ' ' + c.device + ' rules');
          await guide.locator('.tm-index button').last().click();
          assert(
            await guide
              .locator('article section')
              .last()
              .evaluate((el) => document.activeElement === el),
          );
          await close(frame);
          await frame
            .locator('.table-playfield header ' + record)
            .first()
            .click();
          if (id === 'pokemon-encounters' && c !== admin) {
            const all = frame.locator('[data-pk-view=whole]');
            await all.waitFor();
            assert.equal(await all.locator('.pk-whole-seat').count(), count);
            await c.capture('whole', imageMetrics);
            await button(all, '牌堆').click();
          }
          const log = frame
            .locator('.table-playfield')
            .getByRole('dialog')
            .last();
          await log.waitFor();
          if (id === 'pokemon-encounters' && c === admin) {
            await log.locator('[data-reading=boards]').waitFor();
            await checkScrollEnd(log, 'pokemon host boards');
          }
          if (id === 'power-grid' || id === 'pokemon-encounters')
            await button(log, '记录').click();
          const rect = await log.boundingBox();
          assert(rect.width > 0 && rect.height > 0);
          await c.capture('record', imageMetrics);
          await checkScrollEnd(log, id + ' ' + c.device + ' record');
          if (c !== user) continue;
          await c.page.setViewportSize({ width: 568, height: 320 });
          await log.waitFor();
          await c.measureScreen(() => true);
          await checkScrollEnd(log, id + ' short record');
          await c.page.setViewportSize({ width: 844, height: 390 });
          if (id === 'pokemon-encounters') {
            await button(log, '图鉴').click();
            const cards = log.locator('.pk-dex article');
            assert.equal(await cards.count(), 16);
            assert.equal(await button(log, '牌堆').count(), 0);
            await c.capture('dex', imageMetrics);
            await button(log, '能力牌').tap();
            assert.equal(await cards.count(), 6);
            const trio = cards.locator(
              'img[data-portrait="special-team-rocket"]',
            );
            await trio.evaluate((img) => img.decode());
            assert(
              await trio.evaluate((img) => {
                const frame = img.closest('.pk-trio-frame');
                if (!frame) return false;
                const box = frame.getBoundingClientRect(),
                  art = img.getBoundingClientRect();
                return (
                  box.height > box.width &&
                  box.width > 0 &&
                  Math.abs(art.width / box.width - 2.885) < 0.06 &&
                  Math.abs((box.left - art.left) / box.width - 1.34) < 0.05 &&
                  getComputedStyle(frame).clipPath !== 'none' &&
                  getComputedStyle(img).filter.includes('pk-trio-matte')
                );
              }),
              'dex frames the three visible figures',
            );
            await c.capture('abilities', imageMetrics);
          }
        }
        assert.deepEqual([host().revision, submissions()], before);
        env.report.checks.push(id);
      },
    );
  }
});
