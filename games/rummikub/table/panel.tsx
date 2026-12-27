import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Binding } from '../ui/draft';
import { COLOR_NAMES } from '../ui/labels';
import { COLORS } from '../types';
import { Pip } from './pieces';

export function Panel({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const anchor = document.activeElement;
    first.current?.focus();
    return () => {
      if (anchor instanceof HTMLElement && anchor.isConnected)
        anchor.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div
      className="rm-shade"
      onClick={(e) => {
        if (e.currentTarget === e.target) close();
      }}
    >
      <section
        className="rm-panel"
        role="dialog"
        aria-label={title}
        aria-modal="true"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            close();
          }
          if (event.key !== 'Tab') return;
          const buttons =
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
              'button:not(:disabled)',
            );
          const last = buttons[buttons.length - 1]!;
          if (event.shiftKey && document.activeElement === first.current) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.current?.focus();
          }
        }}
      >
        <header>
          <strong>{title}</strong>
          <button
            className="rm-flat"
            aria-label="关闭"
            ref={first}
            onClick={close}
          >
            ×
          </button>
        </header>
        <div className="rm-panel-body">{children}</div>
      </section>
    </div>
  );
}

export function ChooseJoker({
  initial,
  choose,
}: {
  initial: Binding | undefined;
  choose: (binding: Binding | null) => void;
}) {
  const [color, set] = useState(initial?.color ?? 'red');
  return (
    <div className="rm-binding">
      <div>
        {COLORS.map((c) => (
          <button
            className="rm-key"
            key={c}
            aria-pressed={color === c}
            onClick={() => set(c)}
          >
            <span data-color={c}>
              <Pip color={c} />
            </span>
            {COLOR_NAMES[c]}色
          </button>
        ))}
      </div>
      <div className="rm-values" data-color={color}>
        {Array.from({ length: 13 }, (_, i) => (
          <button
            key={i}
            aria-label={'设为' + COLOR_NAMES[color] + '色 ' + (i + 1)}
            aria-pressed={color === initial?.color && i + 1 === initial.value}
            onClick={() => choose({ color, value: i + 1 })}
          >
            {i + 1}
          </button>
        ))}
        <button aria-label="自动匹配牌组" onClick={() => choose(null)}>
          自动
        </button>
      </div>
    </div>
  );
}
