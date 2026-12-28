import { useEffect, useRef, useState } from 'react';
import { avatarFor } from '../assets/avatars';
import { figureURL } from '../assets/figures';

/** Paint the same model with lowered lids. Keep both poses off the critical
 * path of admission and never resample a custom photograph. */
export function Portrait({
  id,
  turn = 0,
  className,
}: {
  id: string;
  turn?: number;
  className?: string;
}) {
  const image = useRef<HTMLImageElement>(null);
  const [blink, show] = useState('');
  const still = avatarFor(id, turn);
  useEffect(() => {
    const node = image.current;
    if (!node || turn || !/^avatar-\d+$/.test(id)) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false,
      stopped = false;
    let timer: number | undefined;
    const n = Number(id.slice(7));
    const allowed = () =>
      visible && !document.hidden && !reduce.matches && !stopped;
    const reopen = () => {
      show('');
      if (allowed())
        timer = window.setTimeout(close, 3600 + Math.random() * 3700);
    };
    async function close() {
      if (!allowed()) return;
      const frame = new Image();
      frame.src = figureURL(id, 0, true);
      try {
        await frame.decode();
      } catch {
        return;
      }
      if (!allowed()) return;
      show(id);
      timer = window.setTimeout(reopen, 135);
    }
    function schedule() {
      window.clearTimeout(timer);
      show('');
      if (allowed())
        timer = window.setTimeout(close, 1450 + ((n * 917) % 3261));
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      schedule();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', schedule);
    reduce.addEventListener('change', schedule);
    return () => {
      stopped = true;
      observer.disconnect();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
      reduce.removeEventListener('change', schedule);
    };
  }, [id, turn]);
  const closed = blink === id && !turn;
  return (
    <img
      ref={image}
      className={className}
      width="112"
      height="112"
      data-blink={closed || undefined}
      src={closed ? figureURL(id, 0, true) : still || undefined}
      alt=""
    />
  );
}
