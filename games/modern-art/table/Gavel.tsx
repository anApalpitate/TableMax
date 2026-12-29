import type { CSSProperties } from 'react';

// The same wood-and-brass hammer in both renderers. A set of shaded
// cylinder faces follows a pivot at the handle, above the sounding block.
function Lathe({ handle = false }: { handle?: boolean }) {
  const count = 16;
  return (
    <span className={handle ? 'ma-shaft' : 'ma-mallet'}>
      {Array.from({ length: count }, (_, i) => {
        const angle = (i * 360) / count;
        return (
          <i
            key={i}
            style={
              {
                transform:
                  'rotateY(' + angle + 'deg) translateZ(var(--radius))',
                '--shade':
                  Math.round(
                    100 *
                      (0.8 + 0.38 * Math.cos(((angle + 24) * Math.PI) / 180)),
                  ) + '%',
              } as CSSProperties
            }
          />
        );
      })}
      <b />
      <b />
    </span>
  );
}

export function Gavel() {
  return (
    <span className="ma-strike">
      <span className="ma-anvil" />
      <span className="ma-hammer">
        <Lathe handle />
        <Lathe />
      </span>
      <span className="ma-impact">
        {Array.from({ length: 7 }, (_, i) => (
          <i key={i} style={{ rotate: (i - 3) * 29 + 'deg' }} />
        ))}
      </span>
    </span>
  );
}
