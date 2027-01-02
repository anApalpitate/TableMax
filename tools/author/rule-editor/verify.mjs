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
  for (const g of [1, 0]) {
    await p.locator('.game').nth(g).click();
    for (let i = 0; i < 4; i++) {
      await p.locator('.list button').nth(i).click();
      const title = await p.locator('#title').innerText();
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
      }
      if (!g && i === 2) {
        assert.equal(await section.locator('[data-guide-image]').count(), 6);
        await section.locator('[data-guide-image]').first().click();
        await f.locator('dialog[open]').waitFor();
        await f.locator('dialog[open] button').click();
      }
      if (g && i === 2)
        assert.equal(await section.locator('h4 .ma-kind').count(), 5);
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
  console.log('checked both games, new entities, preview, notes and export');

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
