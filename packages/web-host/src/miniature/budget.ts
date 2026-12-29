/** Only consecutive active frames count. Menus, idle water and background
 * tabs have intentionally long gaps and must not select a lower resolution. */
export class FrameBudget {
  private slow = 0;
  private fast = 0;
  private last = -Infinity;
  private ratio = 1;
  sample(now: number, animating: boolean) {
    const ms = now - this.last;
    this.last = animating ? now : -Infinity;
    // The final still frame may remain on screen until the next turn.
    // Always present that frame at the normal resolution.
    if (!animating) this.ratio = 1;
    if (!animating || ms <= 0 || ms > 200) {
      this.slow = this.fast = 0;
    } else {
      this.slow = ms > 34 ? this.slow + 1 : 0;
      this.fast = ms < 21 ? this.fast + 1 : 0;
      if (this.slow >= 6 || this.fast >= 24) {
        this.ratio = this.slow ? 0.8 : 1;
        this.slow = this.fast = 0;
      }
    }
    return this.ratio;
  }
}

/** Only public artwork. Weak retention lets the browser reclaim large atlases
 * as soon as needed. Never cache a context, seat data, or a live canvas tree. */
export function reusableAtlas(paint: () => HTMLCanvasElement) {
  let ref: WeakRef<HTMLCanvasElement> | undefined;
  return () => {
    const cached = ref?.deref();
    if (cached) return cached;
    const atlas = paint();
    if (typeof WeakRef !== 'undefined') ref = new WeakRef(atlas);
    return atlas;
  };
}
