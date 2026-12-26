import { sceneAnchor } from './scene';

/** Return layer-local CSS coordinates even when an ancestor has display zoom.
 * A hidden/removed destination is not a licence to fly to the viewport centre. */
export function sceneLanding(
  layer: HTMLElement,
  object: Element | null | undefined,
) {
  if (
    !layer.isConnected ||
    !object?.isConnected ||
    object.ownerDocument !== layer.ownerDocument
  )
    return null;
  const win = layer.ownerDocument.defaultView;
  if (!win || win.getComputedStyle(object).visibility !== 'visible')
    return null;
  const stage = layer.getBoundingClientRect(),
    rect = object.getBoundingClientRect();
  const center = sceneAnchor(stage, rect);
  if (!center || layer.offsetWidth <= 0 || layer.offsetHeight <= 0) return null;
  const x = stage.left + center.x,
    y = stage.top + center.y;
  if (x < 0 || x >= win.innerWidth || y < 0 || y >= win.innerHeight)
    return null;
  for (let p = object.parentElement; p; p = p.parentElement) {
    const css = win.getComputedStyle(p);
    if (
      css.display === 'contents' ||
      (css.overflowX === 'visible' && css.overflowY === 'visible')
    )
      continue;
    const b = p.getBoundingClientRect();
    if (css.overflowX !== 'visible' && (x < b.left || x >= b.right))
      return null;
    if (css.overflowY !== 'visible' && (y < b.top || y >= b.bottom))
      return null;
  }
  const sx = layer.offsetWidth / stage.width,
    sy = layer.offsetHeight / stage.height;
  return {
    x: center.x * sx,
    y: center.y * sy,
    width: rect.width * sx,
    height: rect.height * sy,
  };
}

/** Observe a single saved result. Coalesce geometry changes, never run an
 * idle frame loop. Once interrupted, only a new result may start movement. */
export function observeSceneMotion(
  layer: HTMLElement,
  targets: readonly (Element | null | undefined)[],
  measure: () => void,
  interrupt: () => void,
) {
  const doc = layer.ownerDocument,
    win = doc.defaultView!;
  const preference = win.matchMedia('(prefers-reduced-motion: reduce)');
  let request = 0,
    closed = false;
  // ResizeObserver already runs after layout and before paint. Waiting one
  // more frame can draw a stale endpoint on a short flight during a resize.
  const observer = new win.ResizeObserver(() => {
    if (request) win.cancelAnimationFrame(request);
    request = 0;
    refresh();
  });
  function stop() {
    if (closed) return;
    closed = true;
    observer.disconnect();
    win.cancelAnimationFrame(request);
    win.removeEventListener('resize', queue);
    win.removeEventListener('scroll', queue, true);
    win.visualViewport?.removeEventListener('resize', queue);
    win.removeEventListener('pagehide', end);
    doc.removeEventListener('visibilitychange', refresh);
    preference.removeEventListener('change', refresh);
  }
  function end() {
    if (closed) return;
    stop();
    interrupt();
  }
  function refresh() {
    if (closed) return;
    if (doc.hidden || !layer.isConnected || preference.matches) {
      end();
      return;
    }
    measure();
  }
  function queue() {
    if (request || closed) return;
    request = win.requestAnimationFrame(() => {
      request = 0;
      refresh();
    });
  }
  for (const node of [layer, ...targets])
    if (node?.isConnected) observer.observe(node);
  win.addEventListener('resize', queue);
  win.addEventListener('scroll', queue, true);
  win.visualViewport?.addEventListener('resize', queue);
  win.addEventListener('pagehide', end);
  doc.addEventListener('visibilitychange', refresh);
  preference.addEventListener('change', refresh);
  refresh();
  return stop;
}
