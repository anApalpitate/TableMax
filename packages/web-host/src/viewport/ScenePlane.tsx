import type { ReactNode } from 'react';

/** The SVG viewport provides an orthographic, centered fit without a second
 * layout pass. Gameplay, pointer targets and text remain in the owner's DOM. */
export function ScenePlane({
  width,
  height,
  children,
  className,
}: {
  width: number;
  height: number;
  children: ReactNode;
  className: string;
}) {
  if (![width, height].every((n) => Number.isFinite(n) && n > 0)) return null;
  return (
    <svg
      className={className}
      data-scene-plane=""
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    >
      <g>{children}</g>
    </svg>
  );
}
