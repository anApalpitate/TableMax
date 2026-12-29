import { useLayoutEffect, useRef } from 'react';
import { Miniature } from '@tablemax/web-host';
import { type Driver, draw } from './circuit';
import { enamel } from './paint';

const atlas = Miniature.reusableAtlas(enamel);
export type Surface = 'loading' | 'painted' | 'paper';
export function Lacquer({
  model,
  status,
}: {
  model: Driver;
  status: (s: Surface) => void;
}) {
  const target = useRef<HTMLCanvasElement>(null),
    device = useRef<Miniature.Kiln | null>(null);
  const render = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    const canvas = target.current!;
    function fail(event?: Event) {
      event?.preventDefault();
      device.current?.close();
      device.current = null;
      status('paper');
    }
    function create() {
      try {
        device.current = new Miniature.Kiln(canvas, atlas);
        render.current();
      } catch {
        fail();
      }
    }
    canvas.addEventListener('webglcontextlost', fail);
    canvas.addEventListener('webglcontextrestored', create);
    create();
    return () => {
      canvas.removeEventListener('webglcontextlost', fail);
      canvas.removeEventListener('webglcontextrestored', create);
      device.current?.close();
      device.current = null;
    };
  }, [status]);
  useLayoutEffect(() => {
    let frame = 0;
    const paint = () => {
      const gl = device.current;
      if (!gl || document.hidden) return;
      const now = performance.now();
      try {
        gl.frame(
          draw(model, now),
          now * 0.001,
          !!model.cue && now - model.cue.at < 660,
        );
        status('painted');
        if (model.cue && now - model.cue.at < 660)
          frame = requestAnimationFrame(paint);
      } catch {
        gl.close();
        device.current = null;
        status('paper');
      }
    };
    render.current = paint;
    paint();
    document.addEventListener('visibilitychange', paint);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', paint);
      render.current = () => undefined;
    };
  }, [model, status]);
  return <canvas ref={target} className="u8-lacquer" aria-hidden="true" />;
}
