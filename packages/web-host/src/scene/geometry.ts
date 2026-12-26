/** Geometry-only authoring helpers for a DOM overlay on an orthographic scene.
 * Rectangles use the center of each face, in the CSS pixel space of the canvas.
 * Collect only faces entirely inside their scroll clips. Others keep HTML paint.
 */
export type TableRect = { x: number; y: number; w: number; h: number };
export function tableGeometry(root: HTMLElement, canvas: DOMRect) {
  const positions = new Map<Element, DOMRect>();
  const bounds = (node: Element) => {
    if (!positions.has(node)) positions.set(node, node.getBoundingClientRect());
    return positions.get(node)!;
  };
  const face = (el: Element): TableRect => {
    const box = bounds(el);
    return {
      x: box.left + box.width / 2 - canvas.left,
      y: box.top + box.height / 2 - canvas.top,
      w: box.width,
      h: box.height,
    };
  };
  const clipped = new Map<Element, { x: boolean; y: boolean }>();
  const intersections = new Map<Element, TableRect>();
  function visible(node: Element, partial = false) {
    const r = bounds(node);
    if (!r.width || !r.height) return false;
    let left = canvas.left,
      right = canvas.right,
      top = canvas.top,
      bottom = canvas.bottom;
    for (
      let parent = node.parentElement;
      parent && parent !== root;
      parent = parent.parentElement
    ) {
      if (!clipped.has(parent)) {
        const style = getComputedStyle(parent);
        // display:contents contributes no clipping box, even if an inherited
        // scroll layout left overflow:auto on that intermediate element.
        const boxed = style.display !== 'contents';
        clipped.set(parent, {
          x: boxed && style.overflowX !== 'visible',
          y: boxed && style.overflowY !== 'visible',
        });
      }
      const clip = clipped.get(parent)!;
      if (!clip.x && !clip.y) continue;
      const box = bounds(parent);
      if (clip.x) {
        left = Math.max(left, box.left);
        right = Math.min(right, box.right);
      }
      if (clip.y) {
        top = Math.max(top, box.top);
        bottom = Math.min(bottom, box.bottom);
      }
    }
    if (partial) {
      const x = Math.max(r.left, left),
        y = Math.max(r.top, top);
      const w = Math.min(r.right, right) - x,
        h = Math.min(r.bottom, bottom) - y;
      if (w < 4 || h < 4) return false;
      intersections.set(node, {
        x: x + w / 2 - canvas.left,
        y: y + h / 2 - canvas.top,
        w,
        h,
      });
      return true;
    }
    return (
      r.left >= left - 1 &&
      r.right <= right + 1 &&
      r.top >= top - 1 &&
      r.bottom <= bottom + 1
    );
  }
  const collect = (selector: string, partial = false) =>
    [...root.querySelectorAll<HTMLElement>(selector)].filter((el) => {
      const allowed = visible(el, partial);
      if (allowed !== el.hasAttribute('data-physical'))
        el.toggleAttribute('data-physical', allowed);
      return allowed;
    });
  const crop = (node: Element) => intersections.get(node) ?? face(node);
  return { face, visible, collect, crop };
}
