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
  const elements = (selector, visibleOnly) =>
    [...root.querySelectorAll(selector)].filter(
      (el) => !visibleOnly || el.getClientRects().length,
    );
  const anchors = recipe.map(
    ({ id, selector, target, stage, offset, hit, visibleOnly, typography }) => {
      const matches = elements(selector, visibleOnly);
      if (matches.length !== 1) return { id, count: matches.length };
      const el = matches[0];
      const controls = target ? elements(target, visibleOnly) : [el];
      const stages = stage ? elements(stage, visibleOnly) : [root];
      if (controls.length > 1 || stages.length > 1)
        return { id, count: Math.max(controls.length, stages.length) };
      const button = controls[0];
      const container = stages[0];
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
      const visible =
        !obscured &&
        ink.width > 0 &&
        ink.height > 0 &&
        el.checkVisibility?.({
          checkOpacity: true,
          checkVisibilityCSS: true,
        }) !== false;
      // A neighbouring target can be a diagnostic-only element. Prefer
      // the nearest named receiver, excluding the surrounding workspace.
      let receiver;
      if (hit)
        for (let node = top; node && node !== root; node = node.parentElement) {
          receiver = recipe.find(
            (other) =>
              !other.container && node.matches(other.target ?? other.selector),
          );
          if (receiver) break;
        }
      const font = typography ? parseFloat(style.fontSize) : undefined;
      const lines = typography
        ? new Set(
            [...el.childNodes].flatMap((child) => {
              if (child.nodeType !== 3 || !child.textContent.trim()) return [];
              const range = doc.createRange();
              range.selectNodeContents(child);
              return [...range.getClientRects()].map((r) => Math.round(r.y));
            }),
          ).size
        : undefined;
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
        font,
        lines,
        ...(typography && lines
          ? {
              textOverflow:
                el.scrollWidth > el.clientWidth + 1 ||
                el.scrollHeight > el.clientHeight + 1,
            }
          : {}),
        inFront: !!top && (el.contains(top) || button.contains(top)),
        obstruction:
          top && !button.contains(top) && !top.contains(el)
            ? bounds(top)
            : null,
      };
    },
  );
  return {
    viewport,
    focus:
      doc.activeElement && root.contains(doc.activeElement)
        ? bounds(doc.activeElement)
        : null,
    pixelRatio: win.devicePixelRatio,
    environment: bounds(root.querySelector('main') ?? root),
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
    if (spec.minFont && !(anchor.font >= spec.minFont)) note('small-type');
    if (spec.maxLines && anchor.lines > spec.maxLines) note('line-wrap');
    if (spec.typography && anchor.textOverflow) note('text-overflow');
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

// Read the actual button before Playwright can scroll it. Never serialize labels,
// selectors, room identifiers, inputs or card contents. Both documents must hit.
export function readTarget(el) {
  const doc = el.ownerDocument,
    w = doc.defaultView;
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2,
    y = r.top + r.height / 2;
  const rect = { x: r.x, y: r.y, width: r.width, height: r.height };
  const clip = { left: 0, top: 0, right: w.innerWidth, bottom: w.innerHeight };
  const scroll = [];
  for (let p = el.parentElement; p; p = p.parentElement) {
    const s = w.getComputedStyle(p);
    if (s.display === 'contents') continue;
    if (p.scrollWidth > p.clientWidth || p.scrollHeight > p.clientHeight)
      scroll.push([p.scrollLeft, p.scrollTop]);
    if (p === doc.scrollingElement) continue;
    const b = p.getBoundingClientRect();
    if (s.overflowX !== 'visible') {
      clip.left = Math.max(clip.left, b.left);
      clip.right = Math.min(clip.right, b.right);
    }
    if (s.overflowY !== 'visible') {
      clip.top = Math.max(clip.top, b.top);
      clip.bottom = Math.min(clip.bottom, b.bottom);
    }
  }
  const frame = w.frameElement;
  const outer = w.parent,
    view = outer.visualViewport;
  const box = frame?.getBoundingClientRect();
  const sx = box ? box.width / w.innerWidth : 1,
    sy = box ? box.height / w.innerHeight : 1;
  const ox = box?.left ?? 0,
    oy = box?.top ?? 0;
  const left = view?.offsetLeft ?? 0,
    top = view?.offsetTop ?? 0;
  clip.left = Math.max(clip.left, (left - ox) / sx);
  clip.top = Math.max(clip.top, (top - oy) / sy);
  clip.right = Math.min(
    clip.right,
    (left + (view?.width ?? outer.innerWidth) - ox) / sx,
  );
  clip.bottom = Math.min(
    clip.bottom,
    (top + (view?.height ?? outer.innerHeight) - oy) / sy,
  );
  const style = w.getComputedStyle(el);
  return {
    rect,
    clip,
    scroll,
    windowScroll: [w.scrollX, w.scrollY],
    font: parseFloat(style.fontSize),
    visible: el.checkVisibility({
      checkOpacity: true,
      checkVisibilityCSS: true,
    }),
    hit: el.contains(doc.elementFromPoint(x, y)),
    frameHit:
      !frame ||
      outer.document.elementFromPoint(ox + x * sx, oy + y * sy) === frame,
    focused: el.contains(doc.activeElement),
    outer: [outer.innerWidth, outer.innerHeight],
    net: [w.innerWidth, w.innerHeight],
  };
}

export function targetIssues(
  { rect: r, clip: c, visible, hit, frameHit },
  min = 44,
) {
  const issues = [];
  if (!visible) issues.push('hidden');
  if (!(Math.min(r.width, r.height) >= min - 0.1)) issues.push('small-target');
  if (!(
    r.x >= c.left - 1 &&
    r.y >= c.top - 1 &&
    r.x + r.width <= c.right + 1 &&
    r.y + r.height <= c.bottom + 1
  ))
    issues.push('clipped');
  if (!frameHit) issues.push('outer-occlusion');
  if (!hit) issues.push('wrong-receiver');
  return issues;
}

// An empty interval means ordinary scrolling alone cannot make these objects
// visible together. Do not apply to sticky elements or different scroll layers.
export function togetherRange(rects, top, bottom, maxScroll) {
  if (!rects.length || !(bottom > top) || !(maxScroll >= 0)) return null;
  const first = Math.max(0, ...rects.map((b) => b.y + b.height - bottom));
  const last = Math.min(maxScroll, ...rects.map((b) => b.y - top));
  return first <= last ? { first, last } : null;
}
