import { useRef } from 'react';
import './table-kit.css';

export function FieldGuide({
  pages,
  theme,
}: {
  pages: readonly (readonly [string, string, string])[];
  theme?: string;
}) {
  const body = useRef<HTMLElement>(null);
  return (
    <div className="tm-guide" data-theme={theme}>
      <div className="tm-index" role="navigation" aria-label="规则目录">
        {pages.map(([, name], i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              const section = body.current?.querySelectorAll('section')[i];
              if (!section) return;
              section.focus({ preventScroll: true });
              section.scrollIntoView({ block: 'start' });
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <article ref={body}>
        {pages.map(([src, name, description], i) => (
          <section tabIndex={-1} key={i}>
            <img src={src} alt="" />
            <div>
              <h3>
                <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                {name}
              </h3>
              <p>{description}</p>
            </div>
          </section>
        ))}
      </article>
    </div>
  );
}
