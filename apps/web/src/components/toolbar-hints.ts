import './toolbar-hints.css';

// A single, non-interactive label, including controls inside native modal dialogs.
export function installToolbarHints() {
  const hint = document.createElement('div');
  hint.className = 'toolbar-hint';
  hint.id = 'tm-toolbar-hint';
  hint.setAttribute('role', 'tooltip');
  hint.hidden = true;
  const floating = typeof hint.showPopover === 'function';
  if (floating) hint.popover = 'manual';
  let target: HTMLElement | undefined;
  let title: string | null = null;
  let delay: number | undefined;
  const clear = () => {
    window.clearTimeout(delay);
    if (target && title && !target.hasAttribute('title')) target.title = title;
    target = undefined;
    if (floating && hint.isConnected) hint.hidePopover();
    hint.remove();
    hint.hidden = true;
  };
  function point(event: PointerEvent | FocusEvent) {
    if ('pointerType' in event && event.pointerType === 'touch') return;
    const el =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>(
            'button,a[href],[role="button"],[data-table-hint]',
          )
        : null;
    if (el && el === target) return;
    clear();
    if (
      !el ||
      el.closest('[inert], [aria-hidden="true"], .setting-help') ||
      el.matches(':disabled,[aria-describedby],[data-spot]') ||
      (!el.hasAttribute('data-table-hint') && !el.querySelector('svg,img'))
    )
      return;
    const name = el.getAttribute('aria-label');
    const native = el.getAttribute('title');
    const message =
      el.dataset.tableHint || native || (!el.textContent?.trim() ? name : '');
    if (
      !message ||
      message.length > 96 ||
      (!('pointerType' in event) && !el.matches(':focus-visible'))
    )
      return;
    target = el;
    title = native;
    if (native) el.removeAttribute('title');
    delay = window.setTimeout(
      () => {
        if (
          !el.isConnected ||
          (el.dataset.tableHint && el.dataset.tableHint !== message) ||
          el.closest('[inert]') ||
          !el.getClientRects().length
        ) {
          clear();
          return;
        }
        const rect = el.getBoundingClientRect();
        hint.textContent = message;
        (el.closest('dialog[open]') ?? document.body).append(hint);
        hint.hidden = false;
        hint.style.left = '0px';
        hint.style.top = '0px';
        if (floating) hint.showPopover();
        const { width, height } = hint.getBoundingClientRect();
        const left = Math.max(
          8,
          Math.min(
            innerWidth - width - 8,
            rect.left + (rect.width - width) / 2,
          ),
        );
        const under = rect.bottom + height + 12 <= innerHeight;
        hint.style.left = left + 'px';
        hint.style.top =
          Math.max(6, under ? rect.bottom + 8 : rect.top - height - 8) + 'px';
        hint.style.setProperty(
          '--pin',
          Math.min(
            width - 14,
            Math.max(14, rect.left + rect.width / 2 - left),
          ) + 'px',
        );
        hint.dataset.side = under ? 'below' : 'above';
      },
      'pointerType' in event ? 280 : 70,
    );
  }
  function out(e: PointerEvent | FocusEvent) {
    if (
      target &&
      (!(e.relatedTarget instanceof Node) || !target.contains(e.relatedTarget))
    )
      clear();
  }
  const listeners = new AbortController();
  const options = { capture: true, signal: listeners.signal };
  document.addEventListener('pointerover', point, options);
  document.addEventListener('pointerout', out, options);
  document.addEventListener('focusin', point, options);
  document.addEventListener('focusout', out, options);
  for (const type of [
    'pointerdown',
    'keydown',
    'scroll',
    'visibilitychange',
    'click',
  ])
    document.addEventListener(type, clear, options);
  window.addEventListener('blur', clear, options);
  window.addEventListener('resize', clear, options);
  return () => {
    listeners.abort();
    clear();
  };
}
