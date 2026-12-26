import { readFile, writeFile } from 'node:fs/promises';
import { relative, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
const roles = { host: '管理展示', desktop: '电脑玩家', phone: '手机玩家' };

// An immutable replay of measured frames. Only the allowlisted public IDs and
// rects below cross from a per-seat diagnostic into the contact sheet.
export async function previewDocument(
  { work, output, report },
  title,
  anchorNames,
) {
  const group = new Map();
  const samples = report.samples;
  for (const sample of samples) {
    const { name, device, label, revision, origin, outer } = sample;
    assert.match(name, /^[a-z0-9-]+\.png$/);
    assert.ok(Object.hasOwn(roles, device));
    const capture = report.captures.find((c) => c.name === name);
    assert.equal(revision, capture.revision);
    assert.deepEqual(outer, capture.viewport);
    const file = join(output, name);
    assert.equal(
      createHash('sha256')
        .update(await readFile(file))
        .digest('hex'),
      capture.sha256,
    );
    const boxes = sample.anchors
      .map((a) => {
        const { id, ink } = a;
        assert.ok(ink && Object.hasOwn(anchorNames, id));
        const x = origin.x + ink.x * origin.sx;
        const y = origin.y + ink.y * origin.sy;
        const width = ink.width * origin.sx;
        const height = ink.height * origin.sy;
        const style =
          'left:' +
          (100 * x) / outer.width +
          '%;top:' +
          (100 * y) / outer.height +
          '%;width:' +
          (100 * width) / outer.width +
          '%;height:' +
          (100 * height) / outer.height +
          '%';
        const detail = [x, y, width, height]
          .map((v) => v.toFixed(1))
          .join(' / ');
        return (
          '<button data-key="' +
          escape(id) +
          '" style="' +
          style +
          '" data-rect="' +
          detail +
          '" aria-label="' +
          escape(anchorNames[id]) +
          '"><span>' +
          escape(anchorNames[id]) +
          '</span></button>'
        );
      })
      .join('');
    const url = escape(relative(work, file).replaceAll('\\', '/'));
    const section =
      '<figure><figcaption>' +
      roles[device] +
      ' · ' +
      outer.width +
      ' × ' +
      outer.height +
      ' · 保存版本 ' +
      revision +
      '</figcaption><div class="stage"><img alt="' +
      escape(title.name) +
      ' ' +
      roles[device] +
      '" src="' +
      url +
      '">' +
      boxes +
      '</div><output>选取物件，比较各端的左、上、宽、高</output></figure>';
    if (!group.has(label)) group.set(label, []);
    group.get(label).push(section);
  }
  const content = [...group]
    .map(
      ([label, panels]) =>
        '<section><h2>' +
        escape(title[label] ?? label) +
        '</h2><article>' +
        panels.join('') +
        '</article></section>',
    )
    .join('');
  const html = await readFile(
    new URL('./scene-preview.html', import.meta.url),
    'utf8',
  );
  return html
    .replace('<!--title-->', escape(title.name))
    .replace('<!--views-->', () => content);
}
export async function renderPreview(env, title, anchorNames) {
  const {
    browser,
    work,
    report: { samples },
  } = env;
  const index = join(work, 'preview.html');
  const document = await previewDocument(env, title, anchorNames);
  await writeFile(index, document, { flag: 'wx' });
  const page = await browser.newPage({
    viewport: { width: 1540, height: 950 },
  });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route(/^https?:/, (route) => {
    errors.push('External URL');
    return route.abort();
  });
  try {
    await page.goto(pathToFileURL(index).href);
    assert.equal(await page.locator('img').count(), samples.length);
    await page.evaluate(async () =>
      Promise.all([...document.images].map((i) => i.decode())),
    );
    const first = page.locator('button[data-key]').first();
    await first.focus();
    await first.press('Enter');
    const id = await first.getAttribute('data-key');
    assert.equal(
      await page.locator('button[data-key][aria-pressed=true]').count(),
      samples.filter((s) => s.anchors.some((a) => a.id === id)).length,
    );
    await page.getByRole('button', { name: '显示锚点' }).click();
    assert.equal(await first.isVisible(), false);
    await page.getByRole('button', { name: '显示锚点' }).click();
    assert.equal(await first.isVisible(), true);
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    assert.deepEqual(errors, []);
    return {
      frames: samples.length,
      linked: id,
      offline: true,
      sha256: createHash('sha256').update(document).digest('hex'),
    };
  } finally {
    await page.close();
  }
}
