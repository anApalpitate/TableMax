import { useLayoutEffect, useRef, useState } from 'react';
import { Miniature } from '@tablemax/web-host';
import { devices } from './knights';
import { draw, type Scene } from './stage';

const atlas = Miniature.reusableAtlas(devices);
export function Court({
  scene,
  light,
}: {
  scene: Scene;
  light?: boolean | undefined;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [painted, paint] = useState(false);
  const kiln = useRef<Miniature.Kiln | null>(null);
  const render = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    if (light) {
      paint(false);
      return;
    }
    const surface = canvas.current!;
    function stop() {
      kiln.current?.close();
      kiln.current = null;
    }
    function lost(e: Event) {
      e.preventDefault();
      stop();
      paint(false);
    }
    function load() {
      try {
        kiln.current = new Miniature.Kiln(surface, atlas);
        render.current();
      } catch {
        stop();
        paint(false);
      }
    }
    surface.addEventListener('webglcontextlost', lost);
    surface.addEventListener('webglcontextrestored', load);
    load();
    return () => {
      surface.removeEventListener('webglcontextlost', lost);
      surface.removeEventListener('webglcontextrestored', load);
      stop();
    };
  }, [light]);
  useLayoutEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      if (!kiln.current || document.hidden) return;
      const now = performance.now();
      try {
        kiln.current.frame(
          draw(scene, now),
          now / 1000,
          !!scene.cue && now - scene.cue.at < 724,
        );
        paint(true);
        if (scene.cue && now - scene.cue.at < 724)
          frame = requestAnimationFrame(update);
      } catch {
        kiln.current.close();
        kiln.current = null;
        paint(false);
      }
    };
    render.current = update;
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      render.current = () => {};
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', update);
    };
  }, [scene, light]);
  return (
    <canvas
      key={String(light)}
      ref={canvas}
      aria-hidden="true"
      data-painted={painted}
    />
  );
}
