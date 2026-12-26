import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { digest, localFile } from '../runner/evidence.mjs';
import { launchTestBrowser } from './browser-test.mjs';
import { activeTask, recordOutputs } from '../../maintenance/task-outputs.mjs';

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
const tracked = activeTask(process.cwd(), task);
await mkdir(join(output, '..'), { recursive: true });
await mkdir(output, { recursive: !tracked });
const shots = [];
const config = await readFile(localFile(work, id + '.gallery.json'), 'utf8');
const { groups, limitations, comparison, earlier, seated } = JSON.parse(config);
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
const root = process.cwd();
const read = async (p) => readFile(localFile(root, p));
const json = async (p) => JSON.parse(await read(p));
const audit = async () => {
  if (!comparison) return null;
  assert(valid(comparison));
  const file =
    'artifacts/maintenance/' +
    task +
    '/review/' +
    comparison +
    '/comparison.json';
  const summary = await json(file);
  assert(
    summary.result === 'passed' &&
      summary.task === task &&
      summary.after.joint &&
      summary.version === 1,
  );
  report.comparison = {
    file,
    sha256: digest(await read(file)),
    signature: summary.after.web.signature,
  };
  return summary;
};
const proof = await audit();
let archive;
if (earlier) {
  assert(valid(earlier.task) && valid(earlier.id) && earlier.task !== task);
  archive = await json(
    'artifacts/maintenance/' +
      earlier.task +
      '/review/' +
      earlier.id +
      '/report.json',
  );
  assert(
    archive.result === 'passed' &&
      archive.id === earlier.id &&
      archive.task === earlier.task &&
      !archive.errors.length,
  );
}
async function signedFrames(base, run) {
  assert(
    seated && seated.run === run && /^[a-f0-9]{64}$/.test(seated.identity),
  );
  const bytes = await read(base + 'report.json'),
    path = base + 'screenshot-index.json',
    indexBytes = await read(path);
  assert.equal(digest(bytes), seated.report);
  assert.equal(digest(indexBytes), seated.index);
  const signed = JSON.parse(bytes),
    index = JSON.parse(indexBytes);
  assert.equal(signed.status, 'passed');
  assert.equal(signed.dataIdentity.buildSha256, seated.identity);
  assert(
    signed.results.length > 0 &&
      index.records.length === signed.results.length * 3,
  );
  const captures = [];
  for (const row of signed.results) {
    assert(
      row.status === 'passed' &&
        row.synced.reloaded &&
        row.synced.resume > row.synced.pause,
    );
    assert.match(row.releaseId, /^[a-f0-9]{64}$/);
    assert.deepEqual(
      row.roles.map((s) => s.role).sort(),
      Object.keys(roles).sort(),
    );
    for (const view of row.roles) {
      assert(
        view.verifiedMembers >= 2 &&
          view.geometry.visible &&
          view.geometry.overflow <= 1,
      );
      assert(
        view.role === 'host'
          ? view.seat === 0
          : view.seat >= 1 && view.seat <= row.seats,
      );
      const files = index.records.filter(
        (f) => f.path === view.shot && f.sha256 === view.sha256,
      );
      assert.equal(files.length, 1);
      const { width, height } = files[0];
      captures.push({
        name: view.shot,
        device: view.role,
        seat: view.seat,
        game: row.gameId,
        releaseId: row.releaseId,
        sha256: view.sha256,
        viewport: { width, height },
      });
    }
  }
  report.seated = { ...seated, buildVersion: signed.dataIdentity.buildVersion };
  return { result: 'passed', id: run, task, captures };
}
async function frame(key, device, caption, side) {
  const [run, name, area = 'ui'] = key;
  assert(
    valid(run) &&
      /^[a-zA-Z0-9_.-]+\.png$/.test(name) &&
      ['ui', 'matrix', 'seated'].includes(area),
  );
  const sourceTask = side === 'historical' ? earlier.task : task;
  const base =
    'artifacts/maintenance/' + sourceTask + '/' + area + '/' + run + '/';
  const fullTable = area === 'seated';
  if (fullTable) assert(side === 'current' && sourceTask === task);
  if (!cache.has(base))
    cache.set(
      base,
      fullTable
        ? await signedFrames(base, run)
        : await json(base + 'report.json'),
    );
  const entry = cache.get(base);
  assert(
    entry.result === 'passed' && entry.id === run && entry.task === sourceTask,
    run,
  );
  assert(Object.hasOwn(roles, device));
  const studio = name === 'studio.png';
  const shots = entry.captures.filter(
    (s) => s.name === (studio ? entry.review?.at + '.png' : name),
  );
  assert.equal(
    shots.length,
    1,
    'Missing or ambiguous rendering: ' + run + '/' + name,
  );
  const shot = shots[0];
  assert(
    (fullTable
      ? shot.name.endsWith('-' + device + '.png')
      : shot.name.includes('-' + device + '-')) &&
      (!shot.device || shot.device === device),
    'Wrong role: ' + name,
  );
  if (studio)
    assert(
      side === 'current' &&
        device === 'host' &&
        entry.review?.view === 'host' &&
        entry.review.verified &&
        entry.review.screenshot?.device === 'host' &&
        entry.review.screenshot.name === name,
      'Only an audited public editor view is allowed',
    );
  const record = studio ? entry.review.screenshot : shot;
  const path = base + name;
  const full = localFile(root, path);
  const bytes = await readFile(full);
  assert.equal(record.sha256, digest(bytes), path);
  assert.equal(bytes.readUInt32BE(16), record.viewport.width);
  assert.equal(bytes.readUInt32BE(20), record.viewport.height);
  const view = record.viewport.width + 'x' + record.viewport.height;
  if (side === 'historical') {
    assert(
      archive.renderings.some(
        (s) =>
          s.path === path &&
          s.role === device &&
          s.viewport === view &&
          s.revision === shot.revision &&
          s.sha256 === shot.sha256 &&
          s.game === entry.game,
      ),
      'Missing archived rendering',
    );
  } else if (proof && !fullTable) {
    if (studio)
      assert.equal(
        entry.web.signature,
        proof.after.web.signature,
        'Different studio build',
      );
    else {
      const source = side === 'previous' ? proof.before : proof.after;
      const item = source?.shots.find((s) => s.path === path);
      assert(
        item &&
          item.device === device &&
          item.revision === shot.revision &&
          item.sha256 === shot.sha256,
        'Frame outside the reviewed set',
      );
      assert.equal(
        digest(await read(base + 'report.json')),
        source.cases.find((s) => s.run === run).sha256,
        'Modified source report',
      );
    }
  }
  const image = relative(work, full).replaceAll('\\', '/');
  const reportFile = relative(
    work,
    localFile(root, base + 'report.json'),
  ).replaceAll('\\', '/');
  const identity = studio
    ? '开发工具 · 公开投影'
    : roles[device] + (shot.seat ? ' · 席 ' + shot.seat : '');
  const info =
    identity +
    ' · ' +
    view.replace('x', ' × ') +
    (fullTable
      ? ' · 本地 ' + report.seated.buildVersion
      : ' · 存档版本 ' + shot.revision);
  const figure = 'view-' + panels.length;
  panels.push(
    '<figure class="' +
      device +
      '" id="' +
      figure +
      '" data-origin="' +
      escape(reportFile) +
      '" data-filename="' +
      escape(run + '/' + name) +
      '" data-caption="' +
      escape(caption) +
      '" data-info="' +
      escape(info) +
      '" data-hash="' +
      record.sha256 +
      '"><figcaption><b>' +
      escape(caption) +
      '</b>' +
      escape(info) +
      '</figcaption><img tabindex="0" role="button" loading="lazy" alt="' +
      escape(caption + ' · ' + info) +
      '" src="' +
      escape(image) +
      '"></figure>',
  );
  report.renderings.push({
    path,
    side,
    kind: 'actual-rendering',
    surface: fullTable
      ? 'signed-runtime'
      : studio
        ? 'public-editor'
        : 'source-game',
    role: device,
    viewport: view,
    sha256: record.sha256,
    revision: shot.revision,
    game: fullTable ? shot.game : entry.game,
    releaseId: shot.releaseId,
    seat: shot.seat,
    generation: shot.generation,
    branch: shot.branch,
  });
  return figure;
}
// Only a recorded sequence attached to the selected primary client can
// accompany a source frame. Keep the two clocks and projections separate.
const clips = [];
report.sequences = [];
async function sequence(key, device) {
  const [run, name, area = 'ui'] = key;
  assert(proof && area === 'ui' && ['host', 'phone'].includes(device));
  const entry = cache.get('artifacts/maintenance/' + task + '/ui/' + run + '/');
  assert(entry?.joint && !entry.review);
  const shot = entry.captures.find(
    (s) => s.name === name && s.device === device,
  );
  assert(
    shot &&
      shot.label === 'arrived' &&
      shot.clientNumber ===
        1 +
          entry.audit.clients.findIndex(
            (c) => c.scene === shot.scene && c.device === device,
          ),
    'Expected primary arrival camera',
  );
  const folder = device === 'host' ? 'public-film' : 'phone-film';
  const film = device === 'host' ? entry.film : entry.phoneFilm;
  const path = 'ui/' + run + '/' + folder + '/';
  const raw = await readFile(localFile(work, path + 'frames.json'));
  assert.equal(digest(raw), film.index, 'Wrong movie index');
  const data = JSON.parse(raw);
  assert(
    data.length > 1 &&
      data.length === film.count &&
      data[0].ms === 0 &&
      data.at(-1).ms === film.duration,
  );
  const tags = [];
  for (const [index, row] of data.entries()) {
    assert.equal(row.name, 'frame-' + index + '.jpg');
    assert(
      Number.isSafeInteger(row.ms) &&
        row.ms >= 0 &&
        (!index || row.ms >= data[index - 1].ms),
    );
    const file = path + row.name;
    const bytes = await readFile(localFile(work, file));
    assert(
      bytes[0] === 255 && bytes[1] === 216 && digest(bytes) === row.sha256,
      'Changed recording ' + file,
    );
    tags.push(
      '<img alt="" data-ms="' + row.ms + '" src="' + escape(file) + '">',
    );
  }
  const element = 'clip-' + clips.length;
  clips.push('<template id="' + element + '">' + tags.join('') + '</template>');
  report.sequences.push({
    run,
    device,
    seat: shot.seat,
    index: film.index,
    duration: film.duration,
    count: data.length,
    element,
  });
  return element;
}

for (const group of groups) {
  assert(group.title && group.summary && group.heading && group.items.length);
  for (const item of group.items) {
    assert(item.note && item.title);
    const begin = report.renderings.length;
    const primary = item.after;
    if (item.after?.[2] === 'seated')
      assert(
        !item.before && !item.historical && !item.study,
        'Separate signed evidence from source fixtures',
      );
    if (item.historical) {
      assert(archive && item.before && !item.study);
      assert.equal(item.historical[1], item.after[1]);
      item.historical = await frame(
        item.historical,
        item.role,
        '革新前',
        'historical',
      );
    }
    if (item.before)
      item.before = await frame(
        item.before,
        item.role,
        item.old ?? (proof ? '本轮开始' : '改前'),
        item.study ? 'study' : 'previous',
      );
    item.after = await frame(
      item.after,
      item.role,
      item.new ?? (proof ? '当前' : '改后'),
      'current',
    );
    if (item.replay) {
      assert(
        item.replay === true && !item.historical && !item.before && !item.study,
      );
      item.replay = await sequence(primary, item.role);
    }
    const frames = report.renderings.slice(begin);
    const b = frames.at(-1);
    for (const a of frames.slice(0, -1)) {
      assert.equal(a.game, b.game);
      assert.equal(a.viewport, b.viewport);
      assert.equal(a.revision, b.revision, 'Incomparable save revisions');
      if (a.seat !== undefined && b.seat !== undefined)
        assert.equal(a.seat, b.seat);
      if (a.branch !== undefined && b.branch !== undefined)
        assert.equal(a.branch, b.branch);
      if (a.generation !== undefined && b.generation !== undefined)
        assert.equal(a.generation, b.generation);
      if (proof && a.side === 'previous')
        assert(
          proof.comparison?.paired.some(
            (p) => p.before === a.path && p.after === b.path,
          ),
          'Different scenes or cameras',
        );
      if (a.side === 'study')
        assert(
          a.path.slice(0, a.path.lastIndexOf('/')) ===
            b.path.slice(0, b.path.lastIndexOf('/')) && a.kind === b.kind,
          'Use a single controlled trial',
        );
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
  .replace('<!--recordings-->', () => clips.join('\n'))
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
        const name = 'screen-' + i + '-' + j + '.png';
        await page.screenshot({ path: join(output, name) });
        shots.push(name);
      }
      if (item.before) {
        await page.locator('[data-mode=both]').click();
        await now(2);
        await page.locator('[data-mode=before]').click();
        await now(1);
        await page.locator('[data-mode=split]').click();
        await now(2);
        const cut = page.getByLabel('对照分界');
        await cut.press('Home');
        await cut.press('ArrowRight');
        assert.equal(await cut.inputValue(), '1');
        const fit = await page
          .locator('figure.active img')
          .evaluateAll((nodes) =>
            nodes.map((el) => {
              const b = el.getBoundingClientRect();
              return [b.x, b.y, b.width, b.height];
            }),
          );
        assert(
          fit[0].every((v, i) => Math.abs(v - fit[1][i]) < 1),
          JSON.stringify({ title: item.title, fit }),
        );
        await cut.press('End');
        assert.equal(await cut.inputValue(), '100');
        if (item.historical) {
          await page.locator('#recent').click();
          await now(2);
          assert(await page.locator('#' + item.before).isVisible());
          await page.locator('#oldest').click();
          await now(2);
          assert(await page.locator('#' + item.historical).isVisible());
        }
        await page.locator('[data-mode=after]').click();
      }
      if (item.replay) {
        const button = page.locator('#playback'),
          slider = page.getByLabel('航行帧');
        const film = report.sequences.find((c) => c.element === item.replay);
        await slider.press('End');
        await now(1);
        assert(
          (
            await page.locator('figure.active img').getAttribute('src')
          ).endsWith('/frame-' + (film.count - 1) + '.jpg'),
        );
        await slider.press('Home');
        await now(1);
        assert(
          (
            await page.locator('figure.active img').getAttribute('src')
          ).endsWith('/frame-0.jpg'),
        );
        await button.click();
        await page.waitForFunction(
          () =>
            document.querySelector('#playback').getAttribute('aria-pressed') ===
              'true' && document.querySelector('#frame').valueAsNumber > 0,
        );
        await button.click();
        const paused = await slider.inputValue();
        assert(Number(paused) > 0 && Number(paused) < film.count - 1);
        assert.equal(await button.getAttribute('aria-pressed'), 'false');
        await button.click();
        await page.waitForFunction(
          (last) => document.querySelector('#frame').valueAsNumber === last,
          film.count - 1,
        );
        await now(1);
        await page.locator('#poster').click();
        await now(1);
        assert(
          (
            await page.locator('figure.active img').getAttribute('src')
          ).endsWith('.png'),
        );
        film.played = true;
      }
      report.checked++;
    }
  }
  await page.locator('figure.active img').click();
  await page.locator('dialog[open]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator('nav button').first().click();
  await page.locator('[data-mode=after]').click();
  await page.evaluate(() => scrollTo(0, 0));
  await now(1);
  const start = await page.locator('figure.active img').boundingBox();
  assert(start.y >= 0 && start.y + start.height <= 721, JSON.stringify(start));
  await page.screenshot({ path: join(output, 'desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: join(output, 'mobile.png') });
  shots.push('desktop.png', 'mobile.png');

  const device = page.getByLabel('筛选视角');
  for (const role of ['host', 'phone', 'desktop']) {
    if (!groups[0].items.some((s) => s.role === role)) continue;
    await device.selectOption(role);
    await now(1);
    assert.equal(await page.locator('figure.active.' + role).count(), 1);
  }
  await device.selectOption('all');
  await page.locator('nav button').first().click();
  const key = page.getByLabel('选择局面');
  if (groups[0].items.length > 1) {
    await key.selectOption('1');
    const link = page.url();
    assert(link.endsWith('#1-2'));
    await page.reload();
    assert.equal(await key.inputValue(), '1');
    await now(1);
  }
  await page.locator('nav button').first().click();
  await page.setViewportSize({ width: 320, height: 568 });
  await now(1);
  await page.locator('#credits summary').click();
  assert((await page.locator('#credits a').count()) > 0);
  await now(1);
  await page.locator('#credits summary').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('nav button').first().click();
  await page.locator('.step button').last().click();
  await now(1);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.getByLabel('选择局面').inputValue(), '0');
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
  if (tracked && report.result === 'passed') {
    const base = tracked.output + '/review/' + id + '/';
    recordOutputs(
      root,
      task,
      'gallery',
      [
        tracked.work + '/' + id + '.html',
        base + 'report.json',
        ...shots.map((name) => base + name),
      ],
      { run: id },
    );
  }
}
