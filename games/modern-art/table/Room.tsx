import { useLayoutEffect, useRef } from 'react';
import { Miniature as M } from '@tablemax/web-host';
import * as objects from './sculpture';

function scene(canvas: HTMLCanvasElement) {
  const { x, y, width: w, height: h } = canvas.getBoundingClientRect();
  const lens = new M.Lens(w, h, 0.205);
  const floor = -0.332 * h;
  const room = new M.Diorama(lens, floor);
  const root = M.pose([0, 0, 0], h);
  const span = Math.min(0.694, (w / h) * 0.465);
  const guest = canvas.parentElement!.hasAttribute('data-private');
  room.put(objects.wall, root, 0, false);
  room.piece(root, objects.arch, M.pose([0, 0.012, -0.511], [span, 1, 1]));
  room.put(objects.floor, M.pose([0, floor, 0], h));
  const frames =
    canvas.parentElement!.querySelectorAll<HTMLElement>('[data-portal]');
  let right = 0,
    bottom = 0.64;
  for (const item of frames) {
    const bounds = item.getBoundingClientRect();
    const xCenter = bounds.x + bounds.width / 2 - x - w / 2;
    const yCenter = h / 2 - (bounds.y + bounds.height / 2 - y);
    right = Math.max(right, (xCenter + 0.57 * bounds.width) / h);
    bottom = (bounds.y + 0.58 * bounds.width + bounds.height * 0.5 - y) / h;
    // A plane parallel to the lens. The DOM contains only the image, exactly the
    // size of this opening, and supplies the keyboard equivalent of picking it.
    const position: M.V = [xCenter, yCenter * lens.c, -yCenter * lens.s];
    room.put(objects.surround, M.pose(position, bounds.width, lens.front));
  }
  if (!frames.length) {
    room.put(
      objects.palette,
      M.pose(
        [0, 0.122 * h, 0],
        h * Math.min(0.667, (0.62 * w) / h),
        lens.front - 0.11,
        0.064,
        -0.14,
      ),
    );
  }
  const platform = Math.min(span * 1.28, Math.max(0.8, 2 * right + 0.13));
  room.put(
    objects.stand,
    M.pose(
      [0, floor, 0.04 * h],
      [platform * h, h * Math.max(0.77, (0.834 - bottom) / 0.196), 0.84 * h],
    ),
  );
  for (const sign of [-1, 1]) {
    const spotX = sign * Math.min((w / h) * 0.428, guest ? 0.645 : 0.835);
    const plantX =
      sign * Math.min((w / h) * 0.456, Math.max(0.59, right + 0.2));
    const size = Math.min(0.965, (w / h) * 0.63);
    room.put(objects.fern, M.pose([plantX * h, floor, -0.19 * h], size * h));
    room.piece(
      root,
      objects.light,
      M.pose([spotX, 0.43, 0.1], 0.74 + 0.23 * size),
    );
    const post = Math.max(
      0.275,
      Math.min(Math.max(0.44, right + 0.08), (0.4 * w) / h),
    );
    for (const x of [post, post + 0.55])
      room.put(
        objects.barrier,
        M.pose([sign * h * x, floor, 0.592 * h], 0.84 * h),
      );
    room.put(
      objects.cord,
      M.pose(
        [sign * h * post, floor, 0.592 * h],
        [sign * 0.55 * h, 0.84 * h, 0.84 * h],
      ),
    );
  }
  if (!guest) {
    for (const item of canvas.parentElement!.querySelectorAll<HTMLElement>(
      '[data-instrument]',
    )) {
      const model = objects.props[item.dataset.instrument!];
      const rect = item.getBoundingClientRect();
      if (!model || !rect.width) continue;
      const depth = 0.46 * h,
        scale = 1 - depth / lens.distance;
      const dy = (h / 2 - rect.y - rect.height / 2 + y) * scale;
      const dx = (rect.x + rect.width / 2 - x - w / 2) * scale;
      room.put(
        model,
        M.pose(
          [dx, dy * lens.c + depth * lens.s, depth * lens.c - dy * lens.s],
          rect.width * scale,
          lens.front - 0.135,
          -0.086,
        ),
      );
    }
  }
  return room;
}

/** The room is event driven. There is no rendering loop between decisions. */
export function Room({
  exhibit,
  light,
}: {
  exhibit: string;
  light?: boolean | undefined;
}) {
  const stage = useRef<HTMLCanvasElement>(null);
  const engine = useRef<M.Kiln | null>(null);
  useLayoutEffect(() => {
    const canvas = stage.current!;
    function fallback() {
      engine.current?.close();
      canvas.dataset.mode = 'painted';
      engine.current = null;
    }
    if (light) {
      fallback();
      return;
    }
    function lost(e: Event) {
      e.preventDefault();
      fallback();
    }
    function install() {
      try {
        engine.current = new M.Kiln(canvas, document.createElement('canvas'));
        engine.current.frame(scene(canvas), 0);
        canvas.dataset.mode = 'sculpted';
      } catch {
        fallback();
      }
    }
    install();
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', install);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', install);
      engine.current?.close();
      engine.current = null;
    };
  }, [light]);
  useLayoutEffect(() => {
    const canvas = stage.current!;
    const observer = new ResizeObserver(() => {
      if (!engine.current || !canvas.clientHeight || !canvas.clientWidth)
        return;
      try {
        engine.current.frame(scene(canvas), 0);
      } catch {
        engine.current.close();
        engine.current = null;
        canvas.dataset.mode = 'painted';
      }
    });
    observer.observe(canvas);
    for (const frame of canvas.parentElement!.querySelectorAll(
      '[data-portal],[data-instrument]',
    ))
      observer.observe(frame);
    return () => observer.disconnect();
  }, [exhibit, light]);
  return (
    <canvas
      key={String(light)}
      aria-hidden="true"
      className="ma-room"
      ref={stage}
    />
  );
}
