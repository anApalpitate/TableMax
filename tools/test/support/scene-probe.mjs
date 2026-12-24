// Browser-local geometry only. Callers name public anchors explicitly. A probe
// never serializes the document, text, form values or an application's state.
export function readScene(root, recipe) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const bounds = (element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { x: left, y: top, width, height };
  };
  const viewport = {
    x: 0,
    y: 0,
    width: win.innerWidth,
    height: win.innerHeight,
  };
  const center = (rect) => ({
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
  });
  const clips = (el) => {
    const parents = [];
    for (let p = el.parentElement; p; p = p.parentElement) {
      const style = win.getComputedStyle(p);
      const x = style.overflowX !== 'visible';
      const y = style.overflowY !== 'visible';
      if (x || y)
        parents.push({
          ...bounds(p),
          clipX: x,
          clipY: y,
          left: p.scrollLeft,
          top: p.scrollTop,
        });
    }
    return parents;
  };
  const anchors = recipe.map(({ id, selector, target, stage, offset, hit }) => {
    const matches = root.querySelectorAll(selector);
    if (matches.length !== 1) return { id, count: matches.length };
    const el = matches[0];
    const button = target ? root.querySelector(target) : el;
    const container = stage ? root.querySelector(stage) : root;
    if (!button || !container)
      return { id, count: 1, missing: !button ? 'target' : 'stage' };
    const ink = bounds(el);
    const rect = bounds(button);
    const point = center(ink);
    if (offset) {
      point.x += offset.x;
      point.y += offset.y;
    }
    const top = doc.elementFromPoint(point.x, point.y);
    const style = win.getComputedStyle(el);
    const obscured =
      !el.getClientRects().length ||
      style.visibility !== 'visible' ||
      Number(style.opacity) === 0;
    const visible = !obscured && ink.width > 0 && ink.height > 0;
    const receiver = recipe.find((other) => {
      const owner = root.querySelector(other.target ?? other.selector);
      return owner && owner.contains(top);
    });
    return {
      id,
      count: 1,
      visible,
      ink,
      rect,
      point,
      stage: bounds(container),
      hit: hit === true ? button.contains(top) : undefined,
      receiver: hit === true ? (receiver?.id ?? null) : undefined,
      scroll: clips(el),
      focused: button.contains(doc.activeElement),
    };
  });
  return {
    viewport,
    pixelRatio: win.devicePixelRatio,
    scrollX: win.scrollX,
    scrollY: win.scrollY,
    overflow: Math.max(0, doc.documentElement.scrollWidth - viewport.width),
    anchors,
  };
}

// Pure classifier. Preserve every fault for diagnosis, but rank the first
// divergence so later consequences do not obscure the broken input.
export function diagnoseScene(sample, recipe) {
  const issues = [];
  for (const spec of recipe) {
    const anchor = sample.anchors.find((a) => a.id === spec.id);
    const note = (reason) => issues.push({ id: spec.id, reason });
    if (!anchor || anchor.count !== 1 || anchor.missing) {
      note(anchor?.count > 1 ? 'ambiguous' : 'missing');
      continue;
    }
    if (!anchor.visible) {
      note('hidden');
      continue;
    }
    const { ink, point, rect, stage } = anchor;
    if (
      spec.inside &&
      (ink.x < stage.x - 1 ||
        ink.y < stage.y - 1 ||
        ink.x + ink.width > stage.x + stage.width + 1 ||
        ink.y + ink.height > stage.y + stage.height + 1)
    )
      note('outside-stage');
    if (
      spec.minTarget &&
      Math.min(rect.width, rect.height) < spec.minTarget - 0.1
    )
      note('small-target');
    if (spec.hit || spec.onScreen) {
      if (
        point.x < 0 ||
        point.y < 0 ||
        point.x >= sample.viewport.width ||
        point.y >= sample.viewport.height
      ) {
        note('offscreen');
      } else if (
        point.x < rect.x ||
        point.x >= rect.x + rect.width ||
        point.y < rect.y ||
        point.y >= rect.y + rect.height
      )
        note('wrong-coordinate');
      else if (spec.hit && !anchor.hit)
        note(anchor.receiver ? 'wrong-target' : 'occluded');
    }
  }
  if (sample.overflow > 1) issues.push({ id: 'viewport', reason: 'overflow' });
  return issues;
}

export async function probeScene(client, recipe) {
  const root = client.frame.locator('.room-root');
  await client.sync();
  await root.evaluate(async (el) => {
    await el.ownerDocument.fonts.ready;
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
  });
  const sample = await root.evaluate(readScene, recipe);
  const outer = client.page.viewportSize();
  const context = client.frame.locator('html');
  const box = await context.boundingBox();
  // The document element can be scrolled. Convert its actual origin, not
  // the iframe's CSS offset, into Playwright's outer viewport coordinates.
  const local = await context.evaluate((el) =>
    el.getBoundingClientRect().toJSON(),
  );
  if (!box || !local.width || !local.height)
    throw new Error('No visible frame');
  const sx = box.width / local.width,
    sy = box.height / local.height;
  const origin = { x: box.x - local.x * sx, y: box.y - local.y * sy, sx, sy };
  return { outer, origin, ...sample, issues: diagnoseScene(sample, recipe) };
}

export function outerPoint(sample, id) {
  const { point } = sample.anchors.find((item) => item.id === id);
  const { x, y, sx, sy } = sample.origin;
  return { x: x + point.x * sx, y: y + point.y * sy };
}
