import assert from 'node:assert/strict';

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
