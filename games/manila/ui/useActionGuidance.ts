import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';

function actionControl(area: HTMLElement) {
  const groups = [
    '.mn-confirm [data-mn-primary-control]:not(:disabled)',
    '[data-mn-primary-control]:not(:disabled)',
    'input:not(:disabled), select:not(:disabled), button:not(:disabled)',
  ];
  for (const group of groups) {
    const control = [...area.querySelectorAll<HTMLElement>(group)].find(
      (node) => node.getClientRects().length && !node.closest('[hidden]'),
    );
    if (control) return control;
  }
  return null;
}

/** Navigation guidance describes the current decision, never a saved event. */
export function useActionGuidance({
  boundary,
  enabled,
  revision,
  scrollRef,
}: {
  boundary: string;
  enabled: boolean;
  revision: number | undefined;
  scrollRef: RefObject<HTMLDivElement | null>;
}) {
  const [seen, setSeen] = useState<string | null>(null);
  const [visibleBoundary, setVisibleBoundary] = useState<string | null>(null);
  const [arrival, setArrival] = useState<string | null>(null);
  const arrivalTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useLayoutEffect(() => {
    if (!enabled) return;
    const owner = scrollRef.current;
    const area = owner?.querySelector<HTMLElement>('#mn-action-area');
    if (!owner || !area) return;
    const heading = area.querySelector<HTMLElement>('h2:not(.mn-sr-only)');
    const visible = (node: HTMLElement) => {
      const root = owner.getBoundingClientRect();
      const box = node.getBoundingClientRect();
      return (
        box.width > 0 &&
        box.height > 0 &&
        box.top >= Math.max(root.top, 0) - 1 &&
        box.bottom <= Math.min(root.bottom, window.innerHeight) + 1 &&
        box.left >= root.left - 1 &&
        box.right <= root.right + 1
      );
    };
    let observedControl: HTMLElement | null = null;
    const inspect = () => {
      const control = actionControl(area);
      if (observedControl !== control) {
        if (observedControl) intersection.unobserve(observedControl);
        if (control) intersection.observe(control);
        observedControl = control;
      }
      const description =
        area.querySelector<HTMLElement>('.mn-confirm-description') ?? heading;
      const inView =
        Boolean(control && visible(control)) &&
        (!description ||
          !description.getClientRects().length ||
          visible(description));
      setVisibleBoundary(inView ? boundary : null);
      if (inView) setSeen(boundary);
    };
    const intersection = new IntersectionObserver(inspect, {
      root: owner,
      threshold: [0, 1],
    });
    const resize = new ResizeObserver(inspect);
    if (heading) intersection.observe(heading);
    resize.observe(owner);
    resize.observe(area);
    const mutation = new MutationObserver(inspect);
    mutation.observe(area, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'hidden'],
    });
    owner.addEventListener('scroll', inspect, { passive: true });
    inspect();
    return () => {
      intersection.disconnect();
      resize.disconnect();
      mutation.disconnect();
      owner.removeEventListener('scroll', inspect);
    };
  }, [boundary, enabled, revision, scrollRef]);
  useEffect(
    () => () => {
      if (arrivalTimer.current) clearTimeout(arrivalTimer.current);
    },
    [],
  );
  const goToAction = () => {
    const owner = scrollRef.current;
    const target = owner?.querySelector<HTMLElement>('#mn-action-area');
    if (!owner || !target || !enabled) return;
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    setSeen(boundary);
    const heading = target.querySelector<HTMLElement>('h2:not(.mn-sr-only)');
    const anchor = heading?.getClientRects().length
      ? heading
      : actionControl(target);
    anchor?.focus({ preventScroll: true });
    owner.scrollTo({
      top:
        owner.scrollTop +
        target.getBoundingClientRect().top -
        owner.getBoundingClientRect().top -
        8,
      behavior: reduced ? 'instant' : 'smooth',
    });
    if (arrivalTimer.current) clearTimeout(arrivalTimer.current);
    setArrival(boundary);
    arrivalTimer.current = setTimeout(() => setArrival(null), 1200);
  };
  return {
    highlighted: enabled,
    actionVisible: enabled && visibleBoundary === boundary,
    pulsing: enabled && seen !== boundary,
    arrived: enabled && arrival === boundary,
    goToAction,
  };
}
