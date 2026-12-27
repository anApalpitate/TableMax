import assert from 'node:assert/strict';

// The signed game unit owns its renderer. A shipped legacy Godot pack does
// not imply that a new table should start a worker or download the pack.
const tables = {
  manila: {
    root: '.mh-table',
    ready: '.mh-view[data-render="stage"] canvas',
    renderer: 'godot',
  },
  ra: {
    root: '.sun-bank',
    ready: '.sun-bank[data-art="painted"] .sun-canvas',
    renderer: 'webgl',
  },
  rummikub: {
    root: '.rm-table',
    ready: '.rm-stage .rm-field .rm-felt',
    role: '.rm-stage',
    renderer: 'dom',
  },
  'pokemon-encounters': {
    root: '.pk-meadow',
    ready: '[data-garden="valley"] .pk-world',
    renderer: 'webgl',
  },
  'power-grid': {
    root: '.kw-table',
    ready: '.kw-table[data-stage="regions"] canvas',
    renderer: '2d',
  },
  'modern-art': {
    root: '.ma-salon',
    ready: 'canvas.ma-room[data-mode="sculpted"]',
    renderer: 'webgl',
  },
  uno: {
    root: '.u8-table',
    ready: '.u8-table[data-art="painted"] canvas.u8-lacquer',
    renderer: 'webgl',
  },
  avalon: {
    root: '.avl',
    ready: '.avl-hall canvas[data-painted="true"]',
    renderer: 'webgl',
  },
};

export function tableSelector(id) {
  const table = tables[id];
  return table
    ? `main.spatial-table[data-table-active][data-table-game="${id}"] .table-playfield ${table.root}`
    : null;
}

/** The signed code manifest, not the rendered DOM, determines which client is
 * expected. Older packages have no separate scene and guide entry points. */
export function hasTableChunks(id, code) {
  if (!tables[id]) return false;
  const chunks = code.files.filter((file) =>
    /^web\/assets\/.+\.js$/.test(file.path),
  );
  const guide = chunks.some((f) => /\/guide-[^/]+\.js$/.test(f.path));
  const scene = chunks.some((f) =>
    /\/(?:table|official)-[^/]+\.js$/.test(f.path),
  );
  assert.equal(guide, scene, id + ' incomplete table chunks');
  return scene;
}

/** Inspect an opening position. Each game must expose its real subject, a
 * reachable menu, the correct projection and a completed drawing when used. */
export async function checkTablePaint(frame, id, role, light = false) {
  const flat = {
    manila: '.mh-view[data-render=plain]',
    ra: '.sun-bank[data-art=flat] .sun-flat',
    'pokemon-encounters': '.pk-meadow[data-garden=paper] .pk-field .pk-tray',
    'modern-art': '.ma-hall:has(.ma-room[data-mode=painted])',
    avalon: '.avl-hall:has(canvas[data-painted=false])',
    uno: '.u8-table[data-art=paper]',
  };
  const table =
    light && flat[id]
      ? { ...tables[id], ready: flat[id], renderer: 'dom' }
      : tables[id];
  assert(table, 'Unknown table ' + id);
  const main = frame.locator(
    `main.spatial-table[data-table-active][data-table-game="${id}"]`,
  );
  const field = main.locator('.table-playfield');
  await field.locator(table.root).waitFor();
  assert.equal(
    await main.getAttribute('data-quality'),
    light ? 'light' : 'standard',
  );
  await field
    .locator(table.ready)
    .first()
    .waitFor({ timeout: id === 'manila' ? 65000 : 15000 });
  const view = await field.evaluate(async (element, spec) => {
    const doc = element.ownerDocument;
    await doc.fonts.ready;
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
    const root = element.querySelector(spec.root);
    const subject = element.querySelector(spec.ready);
    const actor = (spec.role ? root.querySelector(spec.role) : root).dataset;
    const rect = subject.getBoundingClientRect();
    const bounds = root.getBoundingClientRect();
    const menu = root.querySelector('header [aria-label="游戏菜单"]');
    const home = root.querySelector('header a[aria-label="返回大厅"]');
    const b = home?.getBoundingClientRect();
    const button = menu.getBoundingClientRect();
    const hit = doc.elementFromPoint(
      button.left + button.width / 2,
      button.top + button.height / 2,
    );
    const canvas = subject instanceof HTMLCanvasElement;
    const media = performance.getEntriesByType('resource');
    return {
      renderer: spec.renderer,
      role:
        actor.role ??
        (actor.host === 'true' || actor.player === 'false'
          ? 'host'
          : actor.host === 'false' || actor.player === 'true'
            ? 'player'
            : null),
      width: Math.round(bounds.width),
      height: Math.round(bounds.height),
      subject: [Math.round(rect.width), Math.round(rect.height)],
      pixels: canvas ? [subject.width, subject.height] : null,
      layers: element.querySelectorAll(spec.root).length,
      drawings: element.querySelectorAll('canvas').length,
      godot: doc.querySelectorAll('[data-table-scene]').length,
      home:
        !!b &&
        b.width >= 43.9 &&
        b.height >= 43.9 &&
        home.contains(
          doc.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2),
        ),
      menu: {
        hit: menu.contains(hit),
        width: button.width,
        height: button.height,
      },
      scripts: media
        .filter((e) => /\.js$/.test(e.name))
        .reduce((sum, e) => sum + e.encodedBodySize, 0),
      resources: media.filter((e) => /\.(?:pck|wasm)$/.test(e.name)).length,
      privateFields: root.querySelectorAll(
        '.rm-rack,.u8-palm,.pk-slot[data-move="true"],.kw-purse,.ma-rack,.avl-secret',
      ).length,
    };
  }, table);
  const host = role === 'host';
  assert.equal(view.role, host ? 'host' : 'player');
  assert.equal(view.layers, 1);
  assert.equal(view.godot, 0);
  assert.equal(
    view.drawings,
    table.renderer === 'dom' && !['avalon', 'modern-art'].includes(id) ? 0 : 1,
  );
  assert(view.width > 0 && view.height > 0 && view.subject.every((n) => n > 0));
  if (table.renderer !== 'dom') assert(view.pixels?.every((n) => n > 0));
  assert(
    view.home &&
      view.menu.hit &&
      Math.min(view.menu.width, view.menu.height) >= 43.9,
    JSON.stringify({ id, role, view }),
  );
  if (host)
    assert.equal(view.privateFields, 0, id + ' private controls on host');
  return view;
}

export async function leaveTable(client) {
  const { frame, device } = client;
  const press = (target) =>
    device === 'phone' ? target.tap() : target.click();
  const main = frame.locator('main.spatial-table[data-table-active]');
  if (await main.count()) {
    await press(main.getByRole('link', { name: '返回大厅', exact: true }));
  } else await press(frame.locator('a[href="/player"]').first());
  await frame.locator('.box-screen').waitFor();
  await frame
    .locator('.table-playfield, [data-table-scene]')
    .waitFor({ state: 'detached' });
}

export async function displayResources(page) {
  const displays = page
    .workers()
    .filter((w) => w.url().endsWith('/scene-worker.js'));
  assert(displays.length <= 1, 'Only one script host is allowed per document');
  if (!displays.length) return [];
  return displays[0].evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((x) => /\.(wasm|pck)$/.test(x.name))
      .map((x) => ({
        type: x.name.split('.').at(-1),
        bytes: x.encodedBodySize,
        decoded: x.decodedBodySize,
      })),
  );
}

// Time the playable DOM separately from the copy of Godot that paints it.
// An invisible placeholder or a successful 2D fallback is not a 3D pass.
export async function paintedTable(report, open, role, token, selector) {
  const start = performance.now();
  const client = await open(role, token);
  await client.frame.locator(selector).first().waitFor();
  const controls = performance.now() - start;
  const main = client.frame.locator('main.spatial-table[data-table-active]');
  if (await main.count()) {
    const id = await main.getAttribute('data-table-game');
    const measured = await checkTablePaint(client.frame, id, role);
    assert.equal(measured.resources, 0);
    const display = await displayResources(client.page);
    if (id === 'manila') {
      for (const type of ['wasm', 'pck'])
        assert(
          display.some((r) => r.type === type && r.decoded > 0),
          JSON.stringify(display),
        );
    } else assert.deepEqual(display, []);
    (report.loading ??= []).push({
      role,
      controls,
      painted: performance.now() - start,
      ...measured,
    });
    return client;
  }
  const stage = client.frame.locator(
    '[data-table-scene]:not([data-table-scene=pending])',
  );
  await stage.waitFor({ state: 'attached', timeout: 40000 });
  assert.equal(await stage.getAttribute('data-table-scene'), 'ready', role);
  await stage.locator('canvas').waitFor();
  assert.equal(
    await client.frame.locator('[data-table-scene] canvas').count(),
    1,
  );
  const measured = await stage.evaluate((node) => {
    const bounds = node.getBoundingClientRect();
    const canvas = node.querySelector('canvas');
    return {
      width: Math.round(bounds.width),
      height: Math.round(bounds.height),
      pixels: [canvas.width, canvas.height],
      dpr: window.devicePixelRatio,
      resources: performance
        .getEntriesByType('resource')
        .filter((x) => /\.(wasm|pck)$/.test(x.name))
        .map((x) => ({
          type: x.name.split('.').at(-1),
          bytes: x.encodedBodySize,
          decoded: x.decodedBodySize,
        })),
    };
  });
  // Input can come from scene picking, equivalent controls or both.
  // Mounting alone says nothing about selecting an object or submitting.
  assert(measured.width > 0 && measured.height > 0, 'Empty scene viewport');
  assert(
    measured.pixels.every((n) => n > 0),
    'Empty drawing buffer',
  );
  measured.resources.push(...(await displayResources(client.page)));
  assert(measured.resources.some((r) => r.type === 'wasm' && r.decoded > 0));
  assert(measured.resources.some((r) => r.type === 'pck' && r.decoded > 0));
  (report.loading ??= []).push({
    role,
    controls,
    painted: performance.now() - start,
    ...measured,
  });
  return client;
}
