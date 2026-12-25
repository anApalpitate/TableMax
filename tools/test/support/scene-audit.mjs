// Installed in isolated test documents only. Count gestures, never record
// keys, form values, card identities, markup, URLs or pointer coordinates.
export function countSceneInputs(root, expectedOrigin) {
  const win = root.ownerDocument.defaultView;
  if (win.location.origin !== expectedOrigin)
    throw Error('Expected isolated game frame');
  if (win.__tablemaxSceneCounts) return;
  const counts = { clicks: 0, keys: 0, pointers: 0, scrolls: 0, cancels: 0 };
  let lastScroll = -Infinity;
  for (const [name, key] of Object.entries({
    click: 'clicks',
    keydown: 'keys',
    pointerdown: 'pointers',
    pointercancel: 'cancels',
    scroll: 'scrolls',
  })) {
    win.addEventListener(
      name,
      (event) => {
        if (!event.isTrusted || event.repeat) return;
        if (key === 'scrolls') {
          const elapsed = event.timeStamp - lastScroll;
          lastScroll = event.timeStamp;
          if (elapsed < 160) return;
        }
        counts[key]++;
      },
      { capture: true, passive: true },
    );
  }
  Object.defineProperty(win, '__tablemaxSceneCounts', {
    value: () => ({ ...counts }),
  });
}

// Optical checks still need the actual image. These candidates distinguish
// clipped text, scale, hit size and occlusion for follow-up at the same frame.
export function measureSceneDocument(root) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const width = win.innerWidth,
    height = win.innerHeight;
  const rect = ({ x, y, width, height }) =>
    [x, y, width, height].map(Math.round);
  const geometry = (node) => node && rect(node.getBoundingClientRect());
  const visible = (el, b) =>
    b.width > 0 &&
    b.height > 0 &&
    b.bottom > 0 &&
    b.right > 0 &&
    b.left < width &&
    b.top < height &&
    el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !==
      false;
  const controls =
    'button,a[href],select,textarea,input:not([type="hidden"]),[role="button"]';
  const candidates = { small: [], covered: [], clipped: [], text: [] };
  const counts = { controls: 0, small: 0, covered: 0, clipped: 0, text: 0 };
  function record(key, box, metric) {
    counts[key]++;
    if (candidates[key].length < 12)
      candidates[key].push([...rect(box), metric]);
  }
  // Keep the raw centre miss. A scroll boundary, a temporarily covering
  // panel and an irregular hit target call for different follow-up checks.
  // No labels, form contents, IDs, selectors or class strings are retained.
  const reasons = {
    scroll: 0,
    clip: 0,
    panel: 0,
    partial: 0,
    vector: 0,
    unresolved: 0,
  };
  function explain(button, b, x, y) {
    for (
      let parent = button.parentElement;
      parent;
      parent = parent.parentElement
    ) {
      const css = win.getComputedStyle(parent);
      if (css.display === 'contents') continue;
      const limit = parent.getBoundingClientRect();
      const overflow =
        x < limit.left || x >= limit.right ? css.overflowX : 'visible';
      const vertical =
        y < limit.top || y >= limit.bottom ? css.overflowY : 'visible';
      if ([overflow, vertical].some((v) => v === 'auto' || v === 'scroll'))
        return 'scroll';
      if ([overflow, vertical].some((v) => v === 'clip' || v === 'hidden'))
        return 'clip';
    }
    const top = doc.elementFromPoint(x, y);
    if (
      top?.closest('dialog[open],[role="dialog"],[role="alert"]') &&
      !button.closest('dialog[open],[role="dialog"]')
    )
      return 'panel';
    for (const a of [0.2, 0.5, 0.8])
      for (const d of [0.2, 0.5, 0.8]) {
        const px = b.x + a * b.width,
          py = b.y + d * b.height;
        if (
          px >= 0 &&
          px < width &&
          py >= 0 &&
          py < height &&
          button.contains(doc.elementFromPoint(px, py))
        )
          return 'partial';
      }
    if (button instanceof win.SVGElement) return 'vector';
    return 'unresolved';
  }
  const dialog = doc.querySelector('dialog[open]');
  const surface = dialog ?? root;
  for (const button of surface.querySelectorAll(controls)) {
    const b = button.getBoundingClientRect();
    if (!visible(button, b)) continue;
    counts.controls++;
    const x = b.left + b.width / 2,
      y = b.top + b.height / 2;
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    if (Math.min(b.width, b.height) < 43.9) record('small', b, 0);
    if (
      !button.matches(':disabled,[inert] *') &&
      !button.contains(doc.elementFromPoint(x, y))
    ) {
      record('covered', b, 0);
      reasons[explain(button, b, x, y)]++;
    }
  }
  const walker = doc.createTreeWalker(surface, NodeFilter.SHOW_TEXT);
  const range = doc.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (
      !el ||
      !node.length ||
      !node.data.trim() ||
      el.closest('svg,script,style,option,[aria-hidden="true"]')
    )
      continue;
    const b = el.getBoundingClientRect();
    if (!visible(el, b) || b.width < 2 || b.height < 2) continue;
    const style = win.getComputedStyle(el);
    const size = parseFloat(style.fontSize);
    const clipX = ['hidden', 'clip'].includes(style.overflowX);
    const clipY = ['hidden', 'clip'].includes(style.overflowY);
    if (size >= 15.99 && !clipX && !clipY) continue;
    range.selectNodeContents(node);
    const glyph = range.getBoundingClientRect();
    if (!visible(el, glyph)) continue;
    if (size < 15.99) record('text', glyph, size);
    if (
      (clipX && (glyph.left < b.left - 1 || glyph.right > b.right + 1)) ||
      (clipY && (glyph.top < b.top - 2 || glyph.bottom > b.bottom + 2))
    )
      record('clipped', glyph, size);
  }
  return {
    viewport: [width, height],
    dpr: win.devicePixelRatio,
    zoom: win.getComputedStyle(doc.body).zoom,
    surface: geometry(dialog ?? root.querySelector('main')),
    focus: geometry(doc.activeElement),
    modal: !!dialog,
    scroll: [win.scrollX, win.scrollY],
    counts,
    candidates,
    reasons,
    interactions: win.__tablemaxSceneCounts(),
  };
}
