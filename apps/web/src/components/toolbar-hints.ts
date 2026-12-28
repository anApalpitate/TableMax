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
  let holding: { id: number; x: number; y: number } | undefined;
  let consumed: HTMLElement | undefined;
  let touchTip = false;
  let leave: number | undefined;
  const clear = () => {
    holding = undefined;
    touchTip = false;
    window.clearTimeout(leave);
    if (target?.getAttribute('aria-describedby') === hint.id)
      target.removeAttribute('aria-describedby');
    window.clearTimeout(delay);
    if (target && title && !target.hasAttribute('title')) target.title = title;
    target = undefined;
    if (floating && hint.isConnected) hint.hidePopover();
    hint.remove();
    hint.hidden = true;
  };
  // The bubble never blocks the underlying control. Keep it readable while
  // a mouse moves across the visual bounds, including the gap to its pin.
  function overHint(e: PointerEvent) {
    if (hint.hidden || touchTip) return false;
    const r = hint.getBoundingClientRect();
    return (
      e.clientX >= r.left &&
      e.clientX <= r.right &&
      e.clientY >= r.top - 9 &&
      e.clientY <= r.bottom + 9
    );
  }
  function point(event: PointerEvent | FocusEvent, touch = false) {
    if (
      !touch &&
      (touchTip ||
        ('pointerType' in event &&
          (event.pointerType === 'touch' || overHint(event))))
    )
      return;
    const el =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>(
            'button,a[href],[role="button"],[data-table-hint]',
          )
        : null;
    if (el && el === target) {
      window.clearTimeout(leave);
      return;
    }
    clear();
    if (
      !el ||
      el.closest('[inert], [aria-hidden="true"], .setting-help') ||
      el.matches(':disabled,[aria-describedby],[data-spot]') ||
      (!el.hasAttribute('data-table-hint') && !el.querySelector('svg,img'))
    )
      return;
    // Never take over a card press, drag handle, or a game action.
    if (touch && !el.closest('.spatial-table')) return;
    if (
      touch &&
      !el.closest('header,.table-pause-actions') &&
      (!el.hasAttribute('data-table-hint') ||
        el.closest('button,a,[role=button], [draggable=true]'))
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
    if (touch && 'pointerId' in event)
      holding = { id: event.pointerId, x: event.clientX, y: event.clientY };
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
        if (touch) {
          if (
            !holding ||
            !el.contains(document.elementFromPoint(holding.x, holding.y))
          ) {
            clear();
            return;
          }
          touchTip = true;
          consumed = el;
        }
        if (message !== name) el.setAttribute('aria-describedby', hint.id);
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
      touch ? 480 : 'pointerType' in event ? 280 : 70,
    );
  }
  function out(e: PointerEvent | FocusEvent) {
    if (
      touchTip ||
      ('pointerType' in e && (e.pointerType === 'touch' || overHint(e)))
    )
      return;
    if (
      target &&
      (!(e.relatedTarget instanceof Node) || !target.contains(e.relatedTarget))
    ) {
      if ('pointerType' in e && !hint.hidden)
        leave = window.setTimeout(clear, 125);
      else clear();
    }
  }
  const listeners = new AbortController();
  const options = { capture: true, signal: listeners.signal };
  document.addEventListener('pointerover', point, options);
  document.addEventListener(
    'pointerdown',
    (e) => {
      consumed = undefined;
      clear();
      if (e.pointerType === 'touch' && e.isPrimary && e.button === 0)
        point(e, true);
    },
    options,
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      if (holding?.id === e.pointerId) {
        if (Math.hypot(e.clientX - holding.x, e.clientY - holding.y) > 10)
          clear();
      } else if (e.pointerType !== 'touch' && target && !hint.hidden) {
        if (overHint(e)) window.clearTimeout(leave);
        else if (!(e.target instanceof Node && target.contains(e.target)))
          point(e);
      }
    },
    options,
  );
  document.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerId !== holding?.id) return;
      if (!touchTip) clear();
      else holding = undefined;
    },
    options,
  );
  // Some touch UAs cancel the pointer when the native hold delay expires.
  // A label that already opened stays until an outside tap or a scroll.
  document.addEventListener(
    'pointercancel',
    (e) => {
      if (holding?.id !== e.pointerId) return;
      if (touchTip) holding = undefined;
      else clear();
    },
    options,
  );
  document.addEventListener(
    'contextmenu',
    (e) => {
      if (
        (holding || touchTip) &&
        e.target instanceof Node &&
        target?.contains(e.target)
      )
        e.preventDefault();
    },
    options,
  );
  document.addEventListener(
    'click',
    (e) => {
      // Only consume the compatibility click from this long press. A fresh
      // pointerdown, keyboard activation, or any other target is independent.
      if (
        e.detail > 0 &&
        e.target instanceof Node &&
        consumed?.contains(e.target)
      ) {
        consumed = undefined;
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      clear();
    },
    options,
  );
  document.addEventListener(
    'keydown',
    (e) => {
      consumed = undefined;
      if (e.key === 'Escape' && !hint.hidden) {
        e.preventDefault();
        e.stopPropagation();
      }
      clear();
    },
    options,
  );
  document.addEventListener('pointerout', out, options);
  document.addEventListener('focusin', point, options);
  document.addEventListener('focusout', out, options);
  for (const type of ['scroll', 'visibilitychange'])
    document.addEventListener(type, clear, options);
  // A new touch moves focus off the previous control. Listen only to the
  // window losing focus, not the preceding button's non-bubbling blur.
  window.addEventListener('blur', clear, { signal: listeners.signal });
  window.addEventListener('resize', clear, options);
  return () => {
    listeners.abort();
    clear();
  };
}
