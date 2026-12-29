import { useLayoutEffect, useRef } from 'react';
import { stableSurface, startStage } from './stageDriver';
import './stage.css';

type Signal = Record<string, unknown>;
type Status = 'loading' | 'ready' | 'fallback';
interface StageProps {
  pack?: string | undefined;
  model: object;
  version?: string | number;
  reducedMotion: boolean;
  onEvent?: (event: Signal) => void;
  onFrame?: (markers: Signal) => void;
  onStatus?: (status: Status) => void;
  onResize?: () => void;
  className?: string;
  interactive?: boolean;
}

function bindStage(root: HTMLDivElement, get: () => StageProps) {
  let write:
    ((packet: string, width?: number, height?: number) => void) | undefined;
  let last: string | undefined,
    resetKey = '',
    surface = '';
  let seq = 0,
    visible = 0;
  let active: number | undefined;
  let ready = false;
  function cancel() {
    if (active === undefined) return;
    const id = active;
    active = undefined;
    if (root.hasPointerCapture(id)) root.releasePointerCapture(id);
    write?.(JSON.stringify({ kind: 'cancel', seq, x: 0, y: 0 }));
  }
  function update() {
    const props = get();
    if (props.interactive === false) cancel();
    if (
      !write ||
      document.hidden ||
      document.documentElement.hasAttribute('data-table-obscured')
    )
      return;
    const width = root.clientWidth,
      height = root.clientHeight;
    if (!width || !height) return;
    const factor = Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.sqrt(3_000_000 / (width * height)),
    );
    const pw = Math.round(width * factor),
      ph = Math.round(height * factor);
    const light =
      navigator.hardwareConcurrency > 0 &&
      navigator.hardwareConcurrency <= 4 &&
      pw * ph > 1_000_000;
    const size = [width, height, pw, ph].join('/');
    const nextKey = JSON.stringify([props.version, size]);
    const body = JSON.stringify({
      width,
      height,
      pw,
      ph,
      light: stableSurface || light,
      stableSurface,
      still: props.reducedMotion,
      model: props.model,
    });
    const reset = resetKey !== nextKey;
    if (!reset && last === body) return;
    if (reset) cancel();
    // Resizing a WebGL drawing buffer clears its pixels immediately. Remove the
    // old camera's labels until the matching post-draw signal arrives.
    if (surface !== size) {
      surface = size;
      visible = 0;
      if (ready) {
        root.dataset.drawn = 'no';
        get().onResize?.();
      }
    }
    resetKey = nextKey;
    last = body;
    root.dataset.frame = 'pending';
    seq++;
    write(
      '{"kind":"draw","seq":' + seq + ',"reset":' + reset + ',' + body.slice(1),
      stableSurface ? undefined : pw,
      stableSurface ? undefined : ph,
    );
  }
  function gesture(event: PointerEvent) {
    const kind = event.type.slice(7);
    if (kind === 'cancel' || !write || get().interactive === false) {
      if (active === event.pointerId) cancel();
      return;
    }
    const bounds = root.getBoundingClientRect();
    if (kind === 'down') {
      if (
        active !== undefined ||
        event.button !== 0 ||
        !event.isPrimary ||
        !visible ||
        visible !== seq
      )
        return;
      active = event.pointerId;
      root.setPointerCapture(event.pointerId);
    }
    if (event.pointerId !== active) return;
    if (kind === 'up') active = undefined;
    if (visible !== seq) {
      if (kind === 'up')
        write(JSON.stringify({ kind: 'cancel', seq, x: 0, y: 0 }));
      return;
    }
    const x = ((event.clientX - bounds.left) * root.clientWidth) / bounds.width;
    const y =
      ((event.clientY - bounds.top) * root.clientHeight) / bounds.height;
    write(JSON.stringify({ kind, seq, x, y }));
  }
  function lost(event: PointerEvent) {
    if (event.pointerId === active) cancel();
  }
  function visibility() {
    if (
      document.hidden ||
      document.documentElement.hasAttribute('data-table-obscured')
    ) {
      cancel();
      last = undefined;
      visible = 0;
      write?.(JSON.stringify({ kind: 'sleep' }));
    } else update();
  }
  root.dataset.frame = 'loading';
  root.dataset.drawn = 'no';
  get().onStatus?.('loading');
  const dispose = startStage(
    root,
    {
      ready(send) {
        write = send;
        update();
      },
      signal(data) {
        if (data.seq !== seq || document.hidden) return;
        if (data.type === 'frame') {
          visible = seq;
          root.dataset.frame = 'ready';
          root.dataset.drawn = 'yes';
          if (!ready) {
            ready = true;
            performance.mark('pilot-stage-visible');
            get().onStatus?.('ready');
          }
          get().onFrame?.(JSON.parse(data.payload));
        } else if (get().interactive !== false && visible === seq) {
          get().onEvent?.(JSON.parse(data.payload));
        }
      },
      failed() {
        write = undefined;
        root.dataset.frame = 'fallback';
        get().onStatus?.('fallback');
      },
    },
    get().pack,
  );
  const cover = new MutationObserver(visibility);
  cover.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-table-obscured'],
  });
  const observer = new ResizeObserver(update);
  observer.observe(root);
  const events = [
    'pointerdown',
    'pointermove',
    'pointerup',
    'pointercancel',
  ] as const;
  for (const key of events) root.addEventListener(key, gesture);
  root.addEventListener('lostpointercapture', lost);
  window.addEventListener('blur', cancel);
  window.addEventListener('resize', update);
  document.addEventListener('visibilitychange', visibility);
  return {
    update,
    stop() {
      observer.disconnect();
      cover.disconnect();
      for (const key of events) root.removeEventListener(key, gesture);
      root.removeEventListener('lostpointercapture', lost);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('resize', update);
      document.removeEventListener('visibilitychange', visibility);
      cancel();
      dispose();
    },
  };
}

export function GodotStage(props: StageProps) {
  const root = useRef<HTMLDivElement>(null);
  const current = useRef(props);
  const stage = useRef<ReturnType<typeof bindStage> | null>(null);
  useLayoutEffect(() => {
    current.current = props;
  });
  useLayoutEffect(() => {
    const binding = (stage.current = bindStage(
      root.current!,
      () => current.current,
    ));
    return () => {
      binding.stop();
      stage.current = null;
    };
  }, [props.pack]);
  useLayoutEffect(() => stage.current?.update());
  return (
    <div
      ref={root}
      aria-hidden="true"
      data-interactive={props.interactive !== false}
      className={'tm-pilot-stage ' + (props.className ?? '')}
    />
  );
}
