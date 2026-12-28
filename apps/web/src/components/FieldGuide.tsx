import { useId, useLayoutEffect, useRef, useState } from 'react';
import './table-kit.css';

type Chapter = readonly [string, string, string];

function Illustration({ page, close }: { page: Chapter; close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [src, title] = page;
  const caption = useId();
  useLayoutEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={modal}
      className="tm-enlarged"
      aria-labelledby={caption}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <header>
          <h3 id={caption}>{title}</h3>
          <button type="button" onClick={close} aria-label="关闭大图">
            ×
          </button>
        </header>
        <img src={src} alt={title + '示意图'} />
      </div>
    </dialog>
  );
}

export function FieldGuide({
  pages,
  theme,
}: {
  pages: readonly Chapter[];
  theme?: string;
}) {
  const id = useId();
  const body = useRef<HTMLElement>(null);
  const index = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [zoom, enlarge] = useState<Chapter | null>(null);
  const entry = (n: number) => index.current?.querySelectorAll('button')[n];
  const reveal = (i: number) => {
    const pane = body.current;
    const section = pane?.querySelectorAll('section')[i];
    if (!pane || !section) return;
    setCurrent(i);
    section.focus({ preventScroll: true });
    pane.scrollTop +=
      section.getBoundingClientRect().top -
      pane.getBoundingClientRect().top -
      2;
  };
  useLayoutEffect(() => {
    const list = index.current;
    const target = entry(current);
    if (!target || !list || list.contains(document.activeElement)) return;
    const rect = target.getBoundingClientRect(),
      box = list.getBoundingClientRect();
    if (rect.top < box.top) list.scrollTop += rect.top - box.top - 2;
    else if (rect.bottom > box.bottom)
      list.scrollTop += rect.bottom - box.bottom + 2;
  }, [current]);

  return (
    <div className="tm-guide" data-theme={theme}>
      <div className="tm-contents">
        <div
          className="tm-index"
          ref={index}
          role="navigation"
          aria-label="规则目录"
        >
          {pages.map(([, name], i) => (
            <button
              key={i}
              type="button"
              aria-current={current === i ? 'location' : undefined}
              aria-controls={id + '-part-' + i}
              onClick={() => reveal(i)}
              onKeyDown={(e) => {
                if (e.altKey || e.ctrlKey || e.metaKey) return;
                const target = (
                  {
                    ArrowDown: i + 1,
                    ArrowUp: i - 1,
                    Home: 0,
                    End: pages.length - 1,
                  } as Record<string, number>
                )[e.key];
                if (target === undefined) return;
                e.preventDefault();
                entry(target)?.focus();
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {pages.length > 1 && (
          <div className="tm-page-turn" role="group" aria-label="切换章节">
            <button
              type="button"
              aria-label="上一节"
              disabled={current === 0}
              onClick={() => reveal(current - 1)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="m6 15 6-6 6 6" />
              </svg>
            </button>
            <span
              aria-label={
                '第 ' + (current + 1) + ' 节，共 ' + pages.length + ' 节'
              }
            >
              {current + 1}
              <span aria-hidden="true">/</span>
              {pages.length}
            </span>
            <button
              type="button"
              aria-label="下一节"
              disabled={current === pages.length - 1}
              onClick={() => reveal(current + 1)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </div>
        )}
      </div>
      <article
        ref={body}
        aria-label="规则正文"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' && !e.altKey && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            entry(current)?.focus();
          }
        }}
        onScroll={(event) => {
          const pane = event.currentTarget;
          const top = pane.getBoundingClientRect().top;
          const nodes = Array.from(pane.children);
          const last =
            pane.scrollHeight - pane.clientHeight - pane.scrollTop < 2;
          const visible = nodes.findIndex(
            (n) => n.getBoundingClientRect().bottom > top + 12,
          );
          // The final scroll position can contain more than one whole chapter.
          const selected = nodes[current];
          if (
            selected === pane.ownerDocument.activeElement &&
            selected &&
            selected.getBoundingClientRect().top >= top - 1 &&
            (last || selected.getBoundingClientRect().top <= top + 5)
          )
            return;
          if (visible >= 0)
            setCurrent(last && pane.scrollTop > 0 ? nodes.length - 1 : visible);
        }}
      >
        {pages.map((page, i) => {
          const [src, name, description] = page;
          return (
            <section
              tabIndex={-1}
              key={i}
              id={id + '-part-' + i}
              aria-labelledby={id + '-title-' + i}
            >
              <button
                className="tm-figure"
                type="button"
                aria-haspopup="dialog"
                aria-label={'放大示意图，' + name}
                onClick={() => enlarge(page)}
              >
                <img src={src} alt="" />
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="10" cy="10" r="6.5" />
                  <path d="M15 15l6 6M7 10h6M10 7v6" />
                </svg>
              </button>
              <div>
                <h3 id={id + '-title-' + i}>
                  <span aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {name}
                </h3>
                <p>{description}</p>
              </div>
            </section>
          );
        })}
      </article>
      {zoom && <Illustration page={zoom} close={() => enlarge(null)} />}
    </div>
  );
}
