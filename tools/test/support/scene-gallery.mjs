import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { digest, localFile } from '../runner/evidence.mjs';
import { launchTestBrowser } from './browser-test.mjs';

assertWorkspaceRoot();
const [task, id, ...extra] = process.argv.slice(2);
const valid = (value) =>
  typeof value === 'string' && /^[a-z][a-z0-9-]{0,69}$/.test(value);
assert(valid(task) && valid(id) && !extra.length);
const work = localFile(process.cwd(), 'tmp/' + task);
const output = localFile(
  process.cwd(),
  'artifacts/maintenance/' + task + '/review/' + id,
);
await mkdir(output, { recursive: true });
const config = await readFile(localFile(work, id + '.gallery.json'), 'utf8');
const { groups, limitations } = JSON.parse(config);
const html = localFile(work, id + '.html');
const panels = [];
const report = {
  id,
  task,
  config: digest(config),
  renderings: [],
  errors: [],
  checked: 0,
  result: 'running',
};
const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const roles = { phone: '手机玩家', desktop: '电脑玩家', host: '管理展示' };
const cache = new Map();
async function frame(key, device, caption) {
  const [run, name] = key;
  assert(valid(run) && /^[a-zA-Z0-9_.-]+\.png$/.test(name));
  const base = 'artifacts/maintenance/' + task + '/ui/' + run + '/';
  if (!cache.has(run))
    cache.set(
      run,
      JSON.parse(
        await readFile(localFile(process.cwd(), base + 'report.json'), 'utf8'),
      ),
    );
  const entry = cache.get(run);
  assert(
    entry.result === 'passed' && entry.id === run && entry.task === task,
    run,
  );
  assert(Object.hasOwn(roles, device));
  const shots = entry.captures.filter((shot) => shot.name === name);
  assert.equal(
    shots.length,
    1,
    'Missing or ambiguous rendering: ' + run + '/' + name,
  );
  assert(name.includes('-' + device + '-'), 'Wrong role: ' + name);
  const shot = shots[0],
    path = base + name;
  const full = localFile(process.cwd(), path);
  const bytes = await readFile(full);
  assert.equal(shot.sha256, digest(bytes), path);
  assert.equal(bytes.readUInt32BE(16), shot.viewport.width);
  assert.equal(bytes.readUInt32BE(20), shot.viewport.height);
  const view = shot.viewport.width + 'x' + shot.viewport.height;
  const image = relative(work, full).replaceAll('\\', '/');
  const info = roles[device] + ' · ' + view.replace('x', ' × ');
  const figure = 'view-' + panels.length;
  panels.push(
    '<figure class="' +
      device +
      '" id="' +
      figure +
      '"><figcaption><b>' +
      escape(caption) +
      '</b>' +
      info +
      '</figcaption><img tabindex="0" role="button" loading="lazy" alt="' +
      escape(caption + ' · ' + info) +
      '" src="' +
      escape(image) +
      '"></figure>',
  );
  report.renderings.push({
    path,
    kind: 'actual-rendering',
    role: device,
    viewport: view,
    sha256: shot.sha256,
    revision: shot.revision,
    game: entry.game,
  });
  return figure;
}
for (const group of groups) {
  assert(group.title && group.summary && group.heading && group.items.length);
  for (const item of group.items) {
    assert(item.note && item.title);
    if (item.before)
      item.before = await frame(item.before, item.role, item.old ?? '改前');
    item.after = await frame(item.after, item.role, item.new ?? '改后');
    if (item.before) {
      const [a, b] = report.renderings.slice(-2);
      assert.equal(a.game, b.game);
      assert.equal(a.viewport, b.viewport);
      assert.equal(a.revision, b.revision, 'Incomparable save revisions');
    }
  }
}
const source = await readFile(
  new URL('./scene-gallery.html', import.meta.url),
  'utf8',
);
const doc = source
  .replace('<!--limits-->', () => escape(limitations))
  .replace('<!--figures-->', () => panels.join('\n'))
  .replace(/\/\*list\*\/\s*\[\]/, () =>
    JSON.stringify(groups).replaceAll('<', '\\u003c'),
  );
await writeFile(html, doc, { flag: 'wx' });
process.env.TEMP = process.env.TMP = work;
const browser = await launchTestBrowser({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => report.errors.push(e.message));
  await page.route(/^https?:/, (route) => {
    report.errors.push('external dependency');
    return route.abort();
  });
  await page.goto(pathToFileURL(resolve(html)).href);
  const now = async (n) => {
    const images = page.locator('figure.active img');
    assert.equal(await images.count(), n);
    await images.evaluateAll((list) =>
      Promise.all(list.map((x) => x.decode())),
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  };
  for (const [i, g] of groups.entries()) {
    await page.locator('nav button').nth(i).click();
    for (const [j, item] of g.items.entries()) {
      await page.getByLabel('选择局面').selectOption(String(j));
      await page.locator('[data-mode=after]').click();
      await now(1);
      if ((i === 0 && j === 0) || item.proof) {
        await page.screenshot({
          path: join(output, 'screen-' + i + '-' + j + '.png'),
        });
      }
      if (item.before) {
        await page.locator('[data-mode=both]').click();
        await now(2);
        await page.locator('[data-mode=before]').click();
        await now(1);
      }
      report.checked++;
    }
  }
  await page.locator('figure.active img').click();
  await page.locator('dialog[open]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('nav button').first().click();
  await page.locator('[data-mode=after]').click();
  await page.locator('.step button').last().click();
  await now(1);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('select').inputValue(), '0');
  await now(1);
  assert.deepEqual(report.errors, []);
  report.html = digest(doc);
  report.result = 'passed';
} finally {
  await browser.close();
  await writeFile(
    join(output, 'report.json'),
    JSON.stringify(report, null, 2) + '\n',
    { flag: 'wx' },
  );
}
