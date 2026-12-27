import { useRef, useState } from 'react';
import './table-kit.css';

export function FieldGuide({
  pages,
  theme,
}: {
  pages: readonly (readonly [string, string, string])[];
  theme?: string;
}) {
  const body = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(0);
  return (
    <div className="tm-guide" data-theme={theme}>
      <div className="tm-index" role="navigation" aria-label="规则目录">
        {pages.map(([, name], i) => (
          <button
            key={i}
            type="button"
            aria-current={current === i ? 'location' : undefined}
            onClick={() => {
              const section = body.current?.querySelectorAll('section')[i];
              if (!section) return;
              setCurrent(i);
              section.focus({ preventScroll: true });
              section.scrollIntoView({ block: 'start' });
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <article
        ref={body}
        onScroll={(event) => {
          const pane = event.currentTarget;
          const top = pane.getBoundingClientRect().top;
          const nodes = Array.from(pane.children);
          const last =
            pane.scrollHeight - pane.clientHeight - pane.scrollTop < 2;
          const visible = nodes.findIndex(
            (n) => n.getBoundingClientRect().bottom > top + 12,
          );
          // At the end two chapters may fit together. Keep an explicitly selected chapter visible.
          const active = nodes.indexOf(pane.ownerDocument.activeElement!);
          if (
            active >= 0 &&
            Math.abs(nodes[active]!.getBoundingClientRect().top - top) < 10
          )
            setCurrent(active);
          else if (visible >= 0)
            setCurrent(last && pane.scrollTop > 0 ? nodes.length - 1 : visible);
        }}
      >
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
