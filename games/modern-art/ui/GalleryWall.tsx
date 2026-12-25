import { useId, useLayoutEffect, useRef } from 'react';
import { sceneCamera } from '@tablemax/web-host';

// The scenery is projected into the space allocated to the current lot.
// The artwork, its price and the form remain independent focusable DOM.
export function GalleryWall({ layout }: { layout: string }) {
  const wall = useRef<SVGSVGElement>(null);
  const id = useId().replaceAll(':', '');
  useLayoutEffect(() => {
    const svg = wall.current;
    const room = svg?.parentElement;
    if (!svg || !room) return;
    const lot = room.querySelector('.ma-auction__paintings,.ma-sold-lot');
    const render = () => {
      const rect = svg.getBoundingClientRect();
      const box = lot?.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const stage =
        box && box.width > 0
          ? {
              x: box.left - rect.left,
              y: box.top - rect.top,
              width: box.width,
              height: box.height,
            }
          : { x: 0, y: 0, width: rect.width, height: rect.height };
      const world = { x: -200, y: -170, width: 400, height: 340 };
      const pose = sceneCamera(world, stage);
      if (!pose) return;
      const center = pose.project({ x: 0, y: 0 });
      svg.style.setProperty('--ma-pixel', String(1 / pose.scale));
      svg.setAttribute('viewBox', '0 0 ' + rect.width + ' ' + rect.height);
      const art = svg.querySelector('[data-gallery-set]')!;
      art.setAttribute(
        'transform',
        'translate(' +
          center.x +
          ' ' +
          center.y +
          ') scale(' +
          pose.scale +
          ')',
      );
      const edge = svg.querySelector('[data-gallery-edge]')!;
      edge.setAttribute(
        'transform',
        'translate(' +
          rect.width +
          ' ' +
          rect.height +
          ') scale(' +
          Math.min(rect.width / 720, rect.height / 390) +
          ')',
      );
    };
    render();
    const observer = new ResizeObserver(render);
    observer.observe(svg);
    if (lot) observer.observe(lot);
    return () => observer.disconnect();
  }, [layout]);
  return (
    <svg
      className="ma-wall"
      ref={wall}
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <defs>
        <radialGradient id={id + '-pool'} cx="50%" cy="44%" r="65%">
          <stop stopColor="#f7ce87" stopOpacity=".5" />
          <stop offset="1" stopColor="#699890" stopOpacity=".03" />
        </radialGradient>
        <linearGradient id={id + '-lamp'} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#fff3c2" stopOpacity=".56" />
          <stop offset="1" stopColor="#ffe4aa" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id + '-bronze'}>
          <stop stopColor="#784529" />
          <stop offset=".26" stopColor="#f5cd85" />
          <stop offset=".52" stopColor="#fff5c3" />
          <stop offset="1" stopColor="#ba7a42" />
        </linearGradient>
      </defs>
      <g data-gallery-set="">
        <g className="ma-wall-arch">
          <path
            d="M-249 270V-4A249 249 0 0 1 249 -4V270"
            fill={'url(#' + id + '-pool)'}
            stroke="#c6aa74"
            strokeOpacity=".64"
            strokeWidth="3"
          />
          {[201, 210, 221, 240, 272].map((r) => (
            <path
              key={r}
              d={
                'M-' +
                r +
                ' 290V-4a' +
                r +
                ' ' +
                r +
                ' 0 0 1 ' +
                2 * r +
                ' 0V290'
              }
              stroke="#eed5a0"
              opacity=".33"
              strokeWidth={r === 240 ? 3 : 1.4}
            />
          ))}
          {[-1, 1].map((d) => (
            <g key={d} transform={'scale(' + d + ' 1)'}>
              <path
                d="M206 -4h41M206 1h41M205 159h42M205 166h42"
                stroke="#e9ce9c"
                opacity=".64"
                strokeWidth="2"
              />
              <path d="m226 6 7 16-7 17-7-17Z" fill="#e5b174" opacity=".64" />
            </g>
          ))}
          <ellipse
            cx="0"
            cy="179"
            rx="200"
            ry="16"
            fill="#101825"
            opacity=".44"
          />
          <g className="ma-wall-light">
            <path
              d="M-56-216Q-113-158-248 180H248Q113-158 56-216Z"
              fill={'url(#' + id + '-lamp)'}
            />
            <path
              d="M-61-225H61L72-213H-72Z"
              fill={'url(#' + id + '-bronze)'}
            />
            <ellipse cy="-212" rx="67" ry="3" fill="#fff1b5" />
          </g>
        </g>
      </g>
      <g
        data-gallery-edge=""
        className="ma-wall-rim"
        stroke="#e3bb7a"
        opacity=".26"
      >
        {[56, 73, 90, 110, 135, 166, 202].map((r) => (
          <circle key={r} r={r} />
        ))}
        {Array.from({ length: 13 }, (_, k) => (
          <path key={k} d="M-42 0H-213" transform={'rotate(' + k * 7.5 + ')'} />
        ))}
      </g>
    </svg>
  );
}
