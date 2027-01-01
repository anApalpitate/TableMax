import type { PointerEvent as ReactPointerEvent } from 'react';

// Touch browsers can hit-test a compatibility click *after* React has removed
// the pressed button. Bind a press to its original node. Changing a quote must
// replace that node, never the editable draft field beside it.
export function bindPress(event: ReactPointerEvent<HTMLElement>) {
  if (event.button !== 0 || !event.isPrimary) return;
  const { currentTarget: target, pointerId } = event;
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  let expiry: number | undefined;
  function reset() {
    window.clearTimeout(expiry);
    controller.abort();
  }
  function finish(e: PointerEvent) {
    if (e.pointerId === pointerId && expiry === undefined)
      expiry = window.setTimeout(reset, 800);
  }
  window.addEventListener('pointerup', finish, options);
  window.addEventListener('pointercancel', finish, options);
  window.addEventListener('pointerdown', reset, options);
  // Element blur runs before the synthesized click when focus changes.
  // Observe only a window losing focus, never blur in the capture phase.
  window.addEventListener('blur', reset, { signal: controller.signal });
  window.addEventListener(
    'click',
    (e) => {
      if (!e.isTrusted || !e.detail) return;
      if (!target.isConnected || !e.composedPath().includes(target)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      reset();
    },
    options,
  );
}
