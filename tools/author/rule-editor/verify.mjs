import { launchTestBrowser } from '../../test/support/browser-test.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Use a fresh profile. Never write the editor under test or an earlier draft.
const [file, legacy, ...copies] = process.argv.slice(2);
const original = copies.length ? readFileSync(file) : null;
if (!file) throw Error('Expected an offline editor path');
const browser = await launchTestBrowser({ headless: true, channel: 'msedge' });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 820 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.context().setOffline(true);
  await p.goto(pathToFileURL(file).href);
  await p.waitForSelector('#body h4');
  const f = p.frameLocator('iframe');
  const click = async (selector) => p.locator(selector).first().click();
  const checkTags = async (ids) => {
    for (const selector of ids)
      assert(await p.locator(selector).count(), selector);
  };
  const download = async (selector) => {
    const [dl] = await Promise.all([
      p.waitForEvent('download'),
      click(selector),
    ]);
    return readFileSync(await dl.path(), 'utf8');
  };
  const count = Number(await p.locator('#count').textContent());
  const games = [
    '宝可梦奇遇',
    '现代艺术',
    '拉密',
    'UNO',
    '阿瓦隆',
    '马尼拉',
    '太阳神',
    '电力公司',
  ];
  assert.deepEqual(await p.locator('.game span').allTextContents(), games);
  for (let g = games.length - 1; g >= 0; g--) {
    await p.locator('.game').nth(g).click();
    const n = g === 0 ? 4 : g === 7 ? 6 : 5;
    assert.equal(await p.locator('.list button').count(), n);
    assert.equal(
      await p
        .locator('.list button')
        .last()
        .locator('span')
        .first()
        .textContent(),
      'Q&A',
    );
    if (g >= 2) {
      assert(await p.locator('#amount').isHidden());
      await caret();
      await click('#pick');
      assert.equal(
        await p.locator('#choices button').count(),
        [3, 5, 8, 11, 26, 8][g - 2],
      );
      if (g === 6) {
        const faces = await p
          .locator('#choices [data-ra-face]')
          .evaluateAll(async (nodes) =>
            Promise.all(
              nodes.map(async (node) => {
                const icon = getComputedStyle(node, '::before');
                const image = new Image();
                image.src = icon.backgroundImage.slice(5, -2);
                await image.decode();
                return {
                  face: node.dataset.raFace,
                  small:
                    parseFloat(icon.height) <=
                    1.3 * parseFloat(getComputedStyle(node).fontSize),
                  loaded: image.naturalWidth > 0,
                };
              }),
            ),
          );
        assert.equal(new Set(faces.map((f) => f.face)).size, 23);
        assert(faces.every((f) => f.small && f.loaded));
      }
      const key = await p
        .locator('#choices [data-rule-object]')
        .first()
        .getAttribute('data-rule-object');
      await click('#choices button');
      assert(
        await p
          .locator('#body p:first-of-type [data-rule-object="' + key + '"]')
          .count(),
      );
      await click('#undo');
    }
    for (let i = 0; i < n; i++) {
      await p.locator('.list button').nth(i).click();
      const title = await p.locator('#title').innerText();
      if (i === n - 1) {
        assert.equal(title, 'Q&A');
        assert((await p.locator('#body p strong').count()) >= 3);
      }
      if (g === 1 && i === 3) {
        const gap = await p
          .locator('#body [data-rule-block=special]')
          .evaluate(
            (el) =>
              el.getBoundingClientRect().top -
              el.previousElementSibling.getBoundingClientRect().bottom,
          );
        assert(gap <= 25, 'Editor fifth painting gap ' + gap);
      }
      await click('#mode');
      const section = f.locator('article section:visible');
      await section.waitFor();
      assert((await section.locator('h3').innerText()).includes(title));
      for (const size of ['#desktop', '#mobileView']) {
        await click(size);
        assert(
          await f
            .locator('article')
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        );
        assert(!/千元|\u00b7/.test(await section.innerText()));
        if (g === 1 && i === 3) {
          const distance = await section
            .locator('[data-rule-block=special]')
            .evaluate(
              (el) =>
                el.getBoundingClientRect().top -
                el.previousElementSibling.getBoundingClientRect().bottom,
            );
          assert(distance <= 25, 'Preview fifth painting gap ' + distance);
        }
        if (g === 3 && i === 3) {
          const row = section.locator('dt').nth(1);
          assert(
            await row.evaluate(
              (el) =>
                new Set(
                  [...el.querySelectorAll('[data-rule-object]')].map((item) =>
                    Math.round(item.getBoundingClientRect().top),
                  ),
                ).size === 1,
            ),
            'UNO scoring group should fit on one line',
          );
          assert.deepEqual(await section.locator('dd em').allTextContents(), [
            '20 分',
            '50 分',
          ]);
        }
        if (g === 3) {
          const plain = await section.evaluate((el) => {
            const copy = el.cloneNode(true);
            copy
              .querySelectorAll('[data-rule-object]')
              .forEach((item) => item.remove());
            return copy.textContent;
          });
          assert(
            !/\+[24]|跳过|变色|反转/.test(plain),
            'UNO name outside badge: ' + title,
          );
        }
      }
      if (!g && i === 2) {
        assert.equal(await section.locator('[data-guide-image]').count(), 6);
        await section.locator('[data-guide-image]').first().click();
        await f.locator('dialog[open]').waitFor();
        await f.locator('dialog[open] button').click();
      }
      if (g === 1 && i === 2)
        assert.equal(await section.locator('h4 .ma-kind').count(), 5);
      if (g >= 2) {
        const objects = section.locator('[data-rule-object]');
        assert.deepEqual(
          await objects.allTextContents(),
          await p.locator('#leaf [data-rule-object]').allTextContents(),
        );
        assert.deepEqual(
          await section.locator('table tr').allTextContents(),
          await p.locator('#leaf table tr').allTextContents(),
        );
        if (await section.locator('.tm-figure').count()) {
          await section.locator('.tm-figure').click();
          await f.locator('dialog[open] img').evaluate((img) => img.decode());
          await f.locator('dialog[open] button').click();
        }
      }
      await click('#closeView');
    }
  }
  async function caret() {
    await p.locator('#body p').first().click();
    await p
      .locator('#body p')
      .first()
      .evaluate((el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        r.collapse(false);
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
      });
  }
  await p.locator('.list button').first().click();
  await caret();
  await click('#pick');
  assert.equal(await p.locator('#choices button').count(), 16);
  await click('#choices button');
  await checkTags(['#body p [data-rule-object^="card:"]']);
  await caret();
  await click('[data-block="note"]');
  await checkTags(['#body p:first-of-type[data-rule-block="note"]']);
  await p.locator('.game').nth(1).click();
  await caret();
  await click('#pick');
  assert.equal(await p.locator('#choices button').count(), 5);
  await click('#choices button');
  await caret();
  await click('#amount');
  await p.locator('#cashText').fill('82');
  await click('#cashOK');
  await caret();
  await click('[data-block="special"]');
  await p.locator('#title').fill('修订流程');
  await p.locator('#label').fill('试读');
  await p.locator('#caption').fill('保留图注');
  await checkTags([
    '#body p:first-of-type .ma-cash',
    '#body p:first-of-type .ma-kind',
    '#body p:first-of-type[data-rule-block=special]',
  ]);
  await click('#newNote');
  await p.locator('#noteText').fill('保留批注');
  await click('#noteOK');
  await click('.noteActions button');
  await click('#closePanel');
  await p.locator('#undo').click();
  await p.locator('#redo').click();
  await p.reload();
  assert.equal(await p.locator('#title').innerText(), '修订流程');
  const md = await download('#export');
  assert(
    md.includes('保留批注') &&
      md.includes('特殊规则') &&
      md.includes('金额 82') &&
      md.includes('保留图注') &&
      md.includes('卡图 火箭队'),
  );
  for (const title of games) assert(md.includes('# ' + title + '\n'));
  assert(
    md.includes('| 人数 |') && md.includes('34 电币') && !md.includes('\u00b7'),
  );
  const html = await download('#save');
  const q = await browser.newPage();
  q.setDefaultTimeout(4000);
  q.on('pageerror', (e) => errors.push(e.message));
  await q.context().setOffline(true);
  await q.setContent(html);
  await q.waitForSelector('#body h4');
  assert.equal(await q.locator('#label').inputValue(), '试读');
  assert.equal(await q.locator('#count').innerText(), String(count + 1));
  await q.locator('#mode').click();
  await q.frameLocator('iframe').locator('.tm-book').waitFor();
  assert(
    (
      await q.frameLocator('iframe').locator('section:visible').innerText()
    ).includes('82'),
  );
  await q.locator('#closeView').click();
  await q.locator('#title').fill('继续编辑');
  console.log('checked all games, terms, tables, preview, notes and export');

  if (legacy) {
    const q2 = await browser.newPage();
    q2.setDefaultTimeout(5000);
    await q2.goto(pathToFileURL(file).href);
    await q2.waitForSelector('#body h4');
    const p = q2;
    const old = await browser.newPage();
    old.setDefaultTimeout(3500);
    await old.goto(pathToFileURL(legacy).href);
    await old.locator('.list button').nth(2).click();
    await old.locator('#caption').fill('旧图注');
    await old.locator('#title').fill('能力改稿');
    await old.locator('#body p').first().click();
    await old.keyboard.press('Home');
    await old.keyboard.insertText('旧稿段落');
    await old.locator('#newNote').click();
    await old.locator('#noteText').fill('旧稿批注');
    await old.locator('#noteOK').click();
    const [d] = await Promise.all([
      old.waitForEvent('download'),
      old.locator('#save').click(),
    ]);
    const doc = readFileSync(await d.path());
    const count = Number(await p.locator('#count').innerText());
    await p
      .locator('#importFile')
      .setInputFiles({ name: '旧稿.html', mimeType: 'text/html', buffer: doc });
    await p.waitForSelector('#diff[open]');
    assert.equal(await p.locator('#changes details').count(), 3);
    await p.locator('#apply').click();
    assert.equal(await p.locator('#title').innerText(), '能力改稿');
    assert.equal(await p.locator('#caption').innerText(), '旧图注');
    await p.locator('#pic').evaluate((img) => img.decode());
    assert.equal(await p.locator('#count').innerText(), String(count + 1));
    assert.equal(await p.locator('#body [data-guide-image]').count(), 6);
    console.log('legacy imported and conflicting new body preserved');
  }
  // Hand-edit a chapter in an isolated copy, leaving the supplied draft intact.
  const demo = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  demo.setDefaultTimeout(3500);
  demo.on('pageerror', (e) => errors.push(e.message));
  await demo.context().setOffline(true);
  await demo.goto(pathToFileURL(file).href);
  const tool = (key) => demo.locator('[data-layout="' + key + '"]').click();
  const block = demo.locator('#body');
  const inBody = async (count = 0) => {
    await block.evaluate((el, n) => {
      el.focus();
      const first = el.querySelector(':scope > p');
      const r = document.createRange();
      r.selectNodeContents(first);
      if (n === 0) r.collapse(false);
      if (n > 1) r.setEndAfter(el.querySelectorAll(':scope > p')[n - 1]);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    }, count);
  };
  const rewind = () => demo.locator('#undo').click();
  const start = await block.innerHTML();
  for (const type of ['ol', 'ul', 'example', 'dl', 'qa', 'small']) {
    await inBody(2);
    await tool(type);
    const match = {
      example: 'aside h4',
      qa: 'p strong',
      dl: 'dl dt',
      ol: 'ol li',
      ul: 'ul li',
      small: 'small',
    }[type];
    assert(await block.locator(match).count(), type);
    assert.notEqual(await block.innerHTML(), start, type);
    await rewind();
    assert.equal(await block.innerHTML(), start, 'undo ' + type);
  }
  await inBody();
  await demo.locator('#quick button').first().click();
  assert(await block.locator('p:first-of-type [data-rule-object]').count());
  await rewind();
  await inBody();
  await demo.locator('#ability').click();
  assert.equal(await demo.locator('#choices button').count(), 6);
  await demo.locator('#choices button').first().click();
  assert.equal(await block.locator('.pk-ability-row').count(), 1);
  await inBody();
  await tool('example');
  await demo.keyboard.insertText('示例段落校验');
  assert(
    (await block.locator('aside').first().innerText()).includes('示例段落校验'),
  );
  await inBody();
  await tool('table');
  await demo.locator('#rows').fill('2');
  await demo.locator('#cols').fill('3');
  await demo.locator('#dimensions button').click();
  const grid = block.locator('table').first();
  await demo.keyboard.insertText('类型');
  assert.equal((await grid.locator('th').first().textContent()).trim(), '类型');
  await grid.locator('td').first().click();
  await demo.keyboard.insertText('数字牌');
  await grid.locator('td').first().dblclick();
  await demo.keyboard.press('Control+Alt+1');
  assert.equal(await grid.locator('td dfn').count(), 1);
  for (const [cmd, n] of [
    ['col', 8],
    ['row', 12],
    ['removeCol', 9],
    ['removeRow', 6],
  ]) {
    await grid.locator('td').first().click();
    await tool('table');
    await demo.locator('[data-grid="' + cmd + '"]').click();
    assert.equal(await grid.locator('td').count(), n, cmd);
  }
  await grid.locator('td').first().click();
  await tool('table');
  await demo.locator('[data-grid="remove"]').click();
  assert.equal(await block.locator('table').count(), 0);
  await rewind();
  assert.equal(await grid.locator('td').count(), 6);
  await demo.reload();
  await demo.locator('#mode').click();
  const preview = demo
    .frameLocator('iframe')
    .locator('article section:visible');
  assert.equal(await preview.locator('td').count(), 6);
  assert.equal(await preview.locator('.pk-ability-row').count(), 1);
  assert((await preview.innerText()).includes('示例段落校验'));
  await demo.locator('#closeView').click();
  for (const [width, height] of [
    [844, 390],
    [390, 844],
    [568, 320],
  ]) {
    await demo.setViewportSize({ width, height });
    assert(
      await demo.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  }

  const [additional] = await Promise.all([
    demo.waitForEvent('download'),
    demo.locator('#save').click(),
  ]);
  const reloaded = await browser.newPage();
  reloaded.on('pageerror', (e) => errors.push(e.message));
  await reloaded.context().setOffline(true);
  await reloaded.setContent(readFileSync(await additional.path(), 'utf8'));
  assert.equal(await reloaded.locator('#body table td').count(), 6);
  assert.equal(await reloaded.locator('#body [data-guide-image]').count(), 1);
  assert(
    (await reloaded.locator('#body').innerText()).includes('示例段落校验'),
  );
  await reloaded.locator('#mode').click();
  const restoredFrame = reloaded.frameLocator('iframe');
  await restoredFrame
    .locator('article section:visible [data-guide-image]')
    .click();
  await restoredFrame
    .locator('dialog[open] img')
    .first()
    .evaluate((img) => img.decode());
  await reloaded.close();
  await demo.close();
  console.log(
    'checked quick tokens, layouts, card art, cell formatting, grid edits and undo',
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

// Optional, explicit test copies only. Registration never deletes a file.
if (copies.length) {
  const { hash, recordOutputs } =
    await import('../../maintenance/task-outputs.mjs');
  assert.deepEqual(readFileSync(file), original);
  recordOutputs(
    process.cwd(),
    process.env.TABLEMAX_TASK_ID,
    'scratch',
    copies,
    {
      verifiedRuleEditor: { path: file, sha256: hash(original) },
    },
  );
}
