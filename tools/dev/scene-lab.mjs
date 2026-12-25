import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { assertWorkspaceRoot } from '../shared/workspace-root.mjs';
import { sceneArc } from '../../packages/web-host/src/viewport/scene.ts';
import { reviewOpening } from './scene-opening.mjs';
import { gameIds, registeredScenes } from '../test/runner/scopes.mjs';
import { digest, localFile } from '../test/runner/evidence.mjs';
import { attachSceneReview } from '../test/support/source-table.mjs';
import { probeScene } from '../test/support/scene-probe.mjs';
import { launchTestBrowser } from '../test/support/browser-test.mjs';
import { captureBrowserScreenshot } from '../test/support/screenshots.mjs';
import {
  devices,
  sceneIdentity,
  sceneSize,
  sceneSpec,
  sceneTargets,
  validateAppearance,
} from './scene-spec.mjs';

assertWorkspaceRoot();
const args = process.argv.splice(4);
const options = new Map();
for (const arg of args) {
  const row =
    /^--(case|at|view|revision|seats|input|seed|game|desktop-seat|phone-seat)=(.+)$/.exec(
      arg,
    );
  const key = row?.[1] ?? arg;
  assert(
    (row || arg === '--interactive' || arg === '--reach-only') &&
      !options.has(key),
    'Unexpected or duplicate lab argument',
  );
  options.set(key, row?.[2] ?? true);
}
const opening = options.get('case') === 'start';
const id = options.get('game');
if (opening) assert(gameIds.includes(id), 'Use a registered public game');
else
  assert(
    !options.has('game') && !options.has('seed'),
    'Existing recipes own the seed and game',
  );
const entry = opening
  ? { id: 'start', script: 'tools/dev/scene-opening.mjs' }
  : registeredScenes().find((s) => s.id === options.get('case'));
assert(
  opening ||
    (entry &&
      /^tools\/test\/(games\/[a-z-]+|box)\/verify-[a-z-]+\.mjs$/.test(
        entry.script,
      )),
  'Use a registered game or lobby fixture',
);
const at = options.get('at') ?? (opening ? 'start-host-opening' : undefined);
assert(
  typeof at === 'string' && /^[a-z0-9-]+$/.test(at),
  'Specify the capture basename with --at, without .png',
);
const view = options.get('view') ?? 'host';
assert(view === 'all' || devices.includes(view), 'Invalid view');
for (const name of ['desktop', 'phone']) {
  const seat = options.get(name + '-seat');
  if (seat !== undefined)
    assert(
      (view === 'all' || view === name) && /^(?:[1-9]|1[0-2])$/.test(seat),
      'Select an existing player seat for this view',
    );
}
const interactive = options.has('--interactive');
const reachOnly = options.has('--reach-only');
assert(
  !reachOnly || !interactive,
  'Reachability checks are isolated and unattended',
);
assert(
  !interactive || !process.env.TABLEMAX_TEST_HISTORY_RUN_ID,
  'Automation must be headless',
);
const root = process.cwd();
const source = opening
  ? 'tools/test/games/' + id + '/scene.json'
  : dirname(entry.script).replaceAll('\\', '/') + '/scene.json';
const spec = sceneSpec(root, source);
if (opening && spec.openingCore) spec.core = spec.openingCore;
const inputs = [
  source,
  entry.script,
  spec.style,
  ...[
    'scene-lab.mjs',
    'scene-opening.mjs',
    'scene-spec.mjs',
    'scene-lab.html',
    'scene-lab-client.js',
    'scene-lab.css',
  ].map((file) => 'tools/dev/' + file),
];
for (const file of inputs) localFile(root, file);
const descriptors = spec.fields.map(
  ({ label, min, max, step, start, unit }) => ({
    label,
    min,
    max,
    step,
    start,
    unit,
  }),
);
const initial = spec.fields.map((f) => f.start);
const names = spec.fields.flatMap((f) => (f.name ? [f.name] : []));
if (spec.curve) names.push(spec.curve.name);
const origin = 'http://127.0.0.1/__scene_review/';
const assets = new Map(
  await Promise.all(
    ['scene-lab.html', 'scene-lab.css', 'scene-lab-client.js'].map(
      async (file) => [
        origin + file,
        await readFile(new URL(file, import.meta.url)),
      ],
    ),
  ),
);
const address = origin + 'scene-lab.html';
let outcome;
const detach = attachSceneReview({
  inputs,
  accepts: (name) => name === at + '.png',
  finish: () => {
    assert(outcome?.verified, 'Requested checkpoint was not reached');
    return outcome;
  },
  async visit(context) {
    assert(!outcome, 'Ambiguous checkpoint');
    for (const [key, value] of [
      ['input', context.input],
      ['revision', context.revision],
      ['seats', context.seats],
    ]) {
      if (options.has(key))
        assert.equal(
          options.get(key),
          String(value),
          'Scene ' + key + ' does not match',
        );
    }
    const requested = view === 'all' ? devices : [view];
    const actors = new Map();
    for (const device of requested) {
      const requestedSeat = options.get(device + '-seat');
      const choices = context.clients.filter(
        (c) => c.device === device && c.authorized(),
      );
      const client =
        requestedSeat !== undefined
          ? choices.find((c) => c.seat === Number(requestedSeat))
          : (choices.find((c) => c.page === context.observedPage) ??
            choices[0]);
      if (device === context.device)
        assert.equal(
          client?.page,
          context.observedPage,
          'A different test seat owns the requested capture',
        );
      assert(
        client?.authorized(),
        'No authorized live ' + device + ' at this checkpoint',
      );
      const original = client.page.viewportSize();
      const stamp = sceneIdentity(context, device, client.seat);
      const main = client.frame.locator('.room-root main').first();
      await main.waitFor();
      const originalStyle = await main.evaluate(
        (node, names) =>
          names.map((n) => [
            n,
            node.style.getPropertyValue(n),
            node.style.getPropertyPriority(n),
          ]),
        names,
      );
      const previous = await client.frame.locator('html').evaluate((el) => ({
        x: el.ownerDocument.defaultView.scrollX,
        y: el.ownerDocument.defaultView.scrollY,
      }));
      actors.set(device, {
        client,
        main,
        original,
        previous,
        stamp,
        originalStyle,
        targets: sceneTargets(spec, device),
      });
    }
    const meta = {
      title: spec.title,
      name: context.name,
      revision: context.revision,
      seats: context.seats,
      fields: descriptors,
      drag: spec.drag,
      anchor: spec.anchor,
      path: spec.path,
      curve: spec.curve?.indices,
      source: spec.style,
      layout: [...actors].map(([device, a]) => ({
        device,
        ...a.original,
        stamp: a.stamp,
        seat: a.client.seat,
        anchors: a.targets.map(({ id, label, role }) => ({
          id,
          label,
          shared: role === 'public',
        })),
      })),
    };
    const stats = {
      case: entry.id,
      at,
      view,
      revision: context.revision,
      input: context.input,
      counts: {},
      viewers: meta.layout.map(({ device, seat }) => ({ device, seat })),
      observations: [],
      verified: false,
    };
    if (reachOnly) {
      assert(
        requested.includes(context.device),
        'Reachability checks must include the captured device',
      );
      stats.reach = {};
      for (const [device, { client }] of actors) {
        context.verify();
        assert(client.authorized());
        const result = await client.frame
          .locator('.room-root')
          .evaluate(verifyReach);
        stats.reach[device] = result;
        await client.sync();
        context.verify();
        assert(client.authorized());
        assert(
          result.tested > 0 &&
            result.restored &&
            result.unresolved.length === 0,
          JSON.stringify({ device, at, ...result }),
        );
      }
      stats.verified = true;
      outcome = stats;
      return;
    }
    // Never navigate the game pages, add controls to their DOM or relay a
    // selector supplied by the viewer. Only fixed game-owned CSS parameters.
    async function request(msg) {
      const actor = actors.get(msg?.device);
      assert(actor && actor.client.authorized(), 'Wrong viewer');
      context.verify();
      const { main, client, stamp, targets } = actor;
      const changes = validateAppearance(spec, stamp, msg.patch);
      const size = sceneSize(client.device, msg.width, msg.height);
      const viewport = client.page.viewportSize();
      if (viewport.width !== size.width || viewport.height !== size.height)
        await client.page.setViewportSize(size);
      await main.evaluate(
        (node, { changes, original }) => {
          for (const [key, value, priority] of original)
            node.style.setProperty(key, changes[key] ?? value, priority);
        },
        { changes, original: actor.originalStyle },
      );
      const sample = await probeScene(client, targets);
      if (!msg.scan && (spec.drag || spec.path)) {
        // A browser's measured page space can differ from both the host
        // layer and the outer preview. Keep their transforms separate.
        const local = await main.evaluate((el, selector) => {
          const stage = el.getBoundingClientRect();
          const target = selector ? el.querySelector(selector) : null;
          const visual = target?.getBoundingClientRect();
          return {
            sx: stage.width / el.offsetWidth,
            sy: stage.height / el.offsetHeight,
            visual:
              visual?.width && visual.height
                ? {
                    x: visual.x,
                    y: visual.y,
                    width: visual.width,
                    height: visual.height,
                  }
                : null,
          };
        }, spec.visual);
        assert(local.sx > 0 && local.sy > 0, 'Hidden scene');
        sample.local = local;
        const path = spec.path;
        if (path && client.device === 'host') {
          const [a, b] = path.anchors.map(
            (id) => sample.anchors.find((n) => n.id === id && n.visible)?.ink,
          );
          const values = msg.patch.values;
          if (a && b) {
            const at = (r) => ({
              x: (r.x + r.width / 2) / local.sx,
              y: (r.y + r.height / 2) / local.sy,
            });
            const points = sceneArc(at(a), at(b), {
              rise: values[path.rise],
              bend: values[path.bend],
              limit: values[path.limit],
            });
            if (points.length)
              sample.motion = {
                points: points.map(({ x, y }) => ({
                  x: x * local.sx,
                  y: y * local.sy,
                })),
                duration: values[path.duration],
              };
          }
        }
      }
      stats.observations.push({
        device: msg.device,
        size,
        net: sample.viewport,
        issues: sample.issues.filter(
          (i) =>
            i.id === 'viewport' ||
            targets.some((t) => t.id === i.id && t.role === 'public'),
        ),
        scan: msg.scan === true,
      });
      if (msg.scan !== true) {
        const bytes = await client.page.screenshot({
          type: 'png',
          animations: 'allow',
        });
        sample.image = 'data:image/png;base64,' + bytes.toString('base64');
      }
      context.verify();
      assert(client.authorized(), 'The viewer changed during measurement');
      stats.counts[client.device] = (stats.counts[client.device] ?? 0) + 1;
      return { sample, changes };
    }

    let windowBrowser;
    let control;
    let queue = Promise.resolve();
    try {
      windowBrowser = interactive
        ? await launchTestBrowser({ channel: 'msedge', headless: false })
        : context.browser;
      control = await windowBrowser.newPage({
        viewport: { width: 1550, height: 980 },
        acceptDownloads: false,
      });
      const errors = [];
      control.setDefaultTimeout(18000);
      control.on('pageerror', (err) => errors.push(err.name));
      await control.route('**/*', (route) => {
        const url = route.request().url();
        if (
          url === origin + 'favicon.ico' ||
          url === 'http://127.0.0.1/favicon.ico'
        )
          return route.fulfill({ status: 204 });
        const body = assets.get(url);
        if (!body) {
          errors.push('Unlisted request');
          return route.abort();
        }
        return route.fulfill({
          body,
          contentType:
            (url.endsWith('css')
              ? 'text/css'
              : url.endsWith('js')
                ? 'text/javascript'
                : 'text/html') + '; charset=utf-8',
          headers: {
            'Content-Security-Policy':
              "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src data:; base-uri 'none'",
          },
        });
      });
      await control.exposeBinding('inspectScene', ({ page, frame }, msg) => {
        assert(
          page === control &&
            frame === control.mainFrame() &&
            frame.url() === address,
          'Expected the review top frame',
        );
        if (msg === 'init') return meta;
        const next = queue.then(() => request(msg));
        queue = next.catch(() => {});
        return next;
      });
      await control.goto(address);
      await control.locator('[data-ready=true]').waitFor();
      if (interactive) {
        console.log('预览已就绪。关闭检查窗口后继续原局面检查。');
        await control.waitForEvent('close', { timeout: 0 });
      } else {
        await verifyControl(control, meta, stats, context.output);
      }
      assert.deepEqual(errors, []);
    } finally {
      await control?.close().catch(() => {});
      if (interactive) await windowBrowser?.close();
      await queue;
      for (const {
        client,
        main,
        original,
        previous,
        originalStyle,
      } of actors.values()) {
        await main.evaluate((node, prior) => {
          for (const [key, value, priority] of prior)
            node.style.setProperty(key, value, priority);
        }, originalStyle);
        await client.page.setViewportSize(original);
        await client.frame
          .locator('html')
          .evaluate(
            (el, { x, y }) => el.ownerDocument.defaultView.scrollTo(x, y),
            previous,
          );
        await client.sync();
        assert(client.authorized());
      }
      context.verify();
    }
    stats.verified = true;
    outcome = stats;
  },
});
try {
  if (opening) await reviewOpening(id, options);
  else await import(pathToFileURL(localFile(root, entry.script)).href);
  assert(outcome?.verified, 'Scene not visited');
} finally {
  detach();
}

async function verifyControl(page, meta, stats, output) {
  const slots = page.locator('.view');
  assert.equal(await slots.count(), meta.layout.length);
  await page.evaluate(async () =>
    Promise.all([...document.images].map((img) => img.decode())),
  );
  const revision = async () =>
    Number(await page.locator('body').getAttribute('data-version'));
  const action = async (fn) => {
    const before = await revision();
    await fn();
    await page.waitForFunction(
      (n) => Number(document.body.dataset.version) > n,
      before,
    );
  };
  const edit = page.locator('#fields input').first();
  const text = () => page.locator('#patch').inputValue().then(JSON.parse);
  const start = await text();
  assert.deepEqual(start.values, initial);
  await action(() => edit.press('ArrowRight'));
  const modified = await text();
  assert.notDeepEqual(modified, start);
  await action(() => page.locator('#undo').click());
  assert.deepEqual(await text(), start);
  await action(() => page.locator('#redo').click());
  assert.deepEqual(await text(), modified);
  await action(() => page.locator('#reset').click());
  await page.locator('details summary').click();
  await page.locator('#load').fill(JSON.stringify(modified));
  await action(() => page.locator('#restore').click());
  assert.deepEqual(await text(), modified);
  await page
    .locator('#load')
    .fill(JSON.stringify({ ...modified, stamp: 'wrong' }));
  await page.locator('#restore').click();
  await page.locator('#notice[data-error=true]').waitFor();
  assert.deepEqual(await text(), modified);
  const size = page.locator('#width');
  const before = await slots.evaluateAll((nodes) =>
    nodes.map((n) => n.querySelector('img').naturalWidth),
  );
  await action(() => size.press('ArrowLeft'));
  const after = await slots.evaluateAll((nodes) =>
    nodes.map((n) => n.querySelector('img').naturalWidth),
  );
  assert(after[0] < before[0]);
  assert.deepEqual(after.slice(1), before.slice(1));
  await action(() => size.press('ArrowRight'));
  await page.locator('#anchors').selectOption('core');
  assert.equal(
    await page.locator('.anchor[data-id=core][aria-pressed=true]').count(),
    meta.layout.length,
  );
  if (stats.case === 'projection') {
    await page.locator('#anchors').selectOption('compass');
    await action(() => page.locator('#scan').click());
    assert(stats.observations.some((o) => o.scan));
    await page.locator('#anchors').selectOption('core');
  }
  if (meta.layout.length > 1) {
    await page.locator('.view').nth(1).locator('.select-view').click();
    assert.notEqual((await text()).stamp, start.stamp);
    await page.locator('#load').fill(JSON.stringify(modified));
    await page.locator('#restore').click();
    await page.locator('#notice[data-error=true]').waitFor();
    await page.locator('.view').first().locator('.select-view').click();
  }
  await page.locator('details summary').click();
  await page.locator('aside').evaluate((n) => (n.scrollTop = 0));
  await page.locator('#outlines').click();
  assert.equal(await page.locator('.anchor:visible').count(), 0);
  await page.locator('#outlines').click();
  if (meta.drag && (await page.locator('.drag').isVisible())) {
    const b = await page.locator('.drag').boundingBox();
    await action(async () => {
      await page.mouse.move(b.x + 22, b.y + 22);
      await page.mouse.down();
      await page.mouse.move(b.x + 27, b.y + 24, { steps: 3 });
      await page.mouse.up();
    });
    const x = meta.drag[0];
    assert((await text()).values[x] > modified.values[x]);
    stats.drag = true;
  }
  await action(() => page.locator('#compare').click());
  await action(() => page.locator('#compare').click());
  if (await page.locator('#play').isVisible()) {
    const timeline = page.locator('#scrub');
    const time = await timeline.evaluate((el) => Number(el.max));
    assert.equal(time, initial[meta.path.duration]);
    const measured = async (key) => {
      await timeline.press(key);
      const point = await page.locator('.proof').evaluate((el) => {
        const p = el.getBoundingClientRect();
        return [p.x + p.width / 2, p.y + p.height / 2];
      });
      return point;
    };
    await timeline.press('ArrowRight');
    const frameA = await measured('Home'),
      frameB = await measured('End');
    const deviation = [];
    for (const [index, id] of meta.path.anchors.entries()) {
      await page.locator('#anchors').selectOption(id);
      const anchor = await slots
        .first()
        .locator('.anchor[data-id="' + id + '"]')
        .boundingBox();
      const [x, y] = index ? frameB : frameA;
      deviation.push(
        Math.hypot(
          x - anchor.x - anchor.width / 2,
          y - anchor.y - anchor.height / 2,
        ),
      );
    }
    assert(
      deviation.every((n) => n < 2),
      JSON.stringify(deviation),
    );
    stats.pathGeometry = { duration: time, deviation };
    const curve = meta.curve?.[0];
    if (curve !== undefined) {
      const first = page.locator('#curve .handle').first();
      await first.scrollIntoViewIfNeeded();
      const point = await first.boundingBox();
      const previous = await text();
      await action(async () => {
        await page.mouse.move(point.x + 22, point.y + 22);
        await page.mouse.down();
        await page.mouse.move(point.x + 41, point.y + 25, { steps: 3 });
        await page.mouse.up();
      });
      assert((await text()).values[curve] > previous.values[curve]);
      await action(() => page.locator('#undo').click());
      assert.deepEqual(await text(), previous);
      await action(() => first.press('ArrowRight'));
      const byKey = await text();
      assert(
        Math.abs(byKey.values[curve] - previous.values[curve] - 0.01) < 0.0001,
      );
      await action(() => page.locator('#f' + curve).press('ArrowRight'));
      stats.curve = { drag: true, keyboard: true, undo: true };
      await action(() =>
        page.locator('#f' + meta.path.bend).press('ArrowRight'),
      );
      assert((await text()).values[meta.path.bend] > initial[meta.path.bend]);
    }
    await page.locator('#play').click();
    await page.locator('.proof').waitFor();
    await page.locator('.proof').waitFor({ state: 'detached' });
    stats.path = true;
    await page.locator('#anchors').selectOption('core');
    await page.locator('aside').evaluate((n) => (n.scrollTop = 0));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1550, height: 980 });
  if (stats.view === 'host') {
    const screenshot = await captureBrowserScreenshot(page, {
      path: join(output, 'studio.png'),
    });
    stats.screenshot = {
      name: 'studio.png',
      sha256: digest(screenshot),
      viewport: page.viewportSize(),
      device: 'host',
    };
  }
  stats.exercises = [
    'input binding',
    'role guard',
    'edit and replay',
    'resize',
    'undo and redo',
    'anchor overlay',
    'narrow control',
  ];
}

// Read through an already opened test view. The browser keeps the actual
// node references. Do not export labels, content, seat IDs or input values.
async function verifyReach(root) {
  const doc = root.ownerDocument,
    win = doc.defaultView;
  const layer = doc.querySelector('dialog[open]') ?? root;
  const tick = () =>
    new Promise((r) =>
      win.requestAnimationFrame(() => win.requestAnimationFrame(r)),
    );
  function eligible(node) {
    const b = node.getBoundingClientRect();
    return (
      node.isConnected &&
      b.width > 0 &&
      b.height > 0 &&
      !node.matches(':disabled,[inert] *') &&
      node.checkVisibility?.({
        checkOpacity: true,
        checkVisibilityCSS: true,
      }) !== false
    );
  }
  const point = (n) => {
    const r = n.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const within = ({ x, y }) =>
    x >= 0 && y >= 0 && x < win.innerWidth && y < win.innerHeight;
  function hit(n) {
    const pos = point(n);
    return (
      eligible(n) &&
      within(pos) &&
      n.contains(doc.elementFromPoint(pos.x, pos.y))
    );
  }
  const nodes = [
    ...layer.querySelectorAll(
      'button,a[href],select,textarea,input:not([type=hidden])',
    ),
  ].filter((n) => eligible(n) && within(point(n)));
  const parents = new Map();
  for (const el of nodes) {
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (p.scrollWidth > p.clientWidth || p.scrollHeight > p.clientHeight)
        parents.set(p, [p.scrollLeft, p.scrollTop]);
    }
  }
  const restore = () => {
    for (const [p, [x, y]] of parents)
      if (p.isConnected && (p.scrollLeft !== x || p.scrollTop !== y))
        p.scrollTo({ left: x, top: y, behavior: 'instant' });
  };
  const missed = nodes.filter((n) => !hit(n));
  const settled = win.performance.now() + 1750;
  const data = {
    tested: nodes.length,
    initialMisses: missed.length,
    settled: 0,
    scrolled: 0,
    unresolved: [],
    restored: false,
  };
  try {
    for (const n of missed) {
      if (hit(n)) {
        data.settled++;
        continue;
      }
      const p = point(n);
      const moves = [...parents].some(([owner]) => owner.contains(n));
      if (moves) {
        n.scrollIntoView({
          block: 'center',
          inline: 'center',
          behavior: 'instant',
        });
        await tick();
      }
      if (!hit(n) && win.performance.now() < settled) {
        while (win.performance.now() < settled && n.isConnected && !hit(n))
          await tick();
      }
      if (hit(n)) {
        const now = point(n);
        if (Math.hypot(p.x - now.x, p.y - now.y) > 1 && moves) data.scrolled++;
        else data.settled++;
      } else
        data.unresolved.push({
          x: Math.round(p.x),
          y: Math.round(p.y),
          mounted: n.isConnected,
        });
      restore();
      await tick();
    }
  } finally {
    restore();
    await tick();
  }
  data.restored = [...parents].every(
    ([node, [x, y]]) =>
      node.isConnected &&
      Math.abs(node.scrollLeft - x) < 1 &&
      Math.abs(node.scrollTop - y) < 1,
  );
  return data;
}
