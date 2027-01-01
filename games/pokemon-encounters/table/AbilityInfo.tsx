import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { AbilityIcon } from '../ui/AbilityIcon';
import { abilityMark, type AbilityMarkKind } from '../ui/ability-mark';
import { ability, type Face } from './field';
import { abilityDescriptions } from './ability-descriptions';
import type { Rect } from './layout';

const details: Readonly<Record<string, string>> = abilityDescriptions;
function AbilityTip({
  face,
  kind,
  label,
  opener,
  dismiss,
}: {
  face: Face;
  kind: AbilityMarkKind;
  label: string;
  opener: HTMLButtonElement;
  dismiss: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const popup = ref.current!;
    popup.showModal();
    function align() {
      const r = opener.getBoundingClientRect();
      const { width, height } = popup.getBoundingClientRect();
      const x =
        r.right + width + 16 <= innerWidth ? r.right + 6 : r.left - width - 6;
      popup.style.left =
        Math.max(8, Math.min(x, innerWidth - width - 8)) + 'px';
      popup.style.top =
        Math.max(
          8,
          Math.min(r.top + (r.height - height) / 2, innerHeight - height - 8),
        ) + 'px';
    }
    align();
    window.addEventListener('resize', align);
    return () => window.removeEventListener('resize', align);
  }, [opener]);
  return (
    <dialog
      ref={ref}
      aria-label={face.name + '能力说明'}
      className="pk-ability-tip"
      onClose={dismiss}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.stopPropagation();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div>
        <header>
          <AbilityIcon kind={kind} />
          <strong>
            {face.name} · {ability(face.categoryId)}
          </strong>
          <button
            type="button"
            aria-label="关闭能力说明"
            onClick={() => ref.current?.close()}
          >
            ×
          </button>
        </header>
        <p>
          <b>{label}</b>
          {details[face.categoryId] ?? face.ability}
        </p>
      </div>
    </dialog>
  );
}

// Independent sibling hit areas let a reader inspect a card without
// selecting, drawing or starting a drag on the play button underneath.
export function AbilityInfo({
  face,
  rect,
}: {
  face: Face | null;
  rect?: Rect;
}) {
  const [opener, open] = useState<HTMLButtonElement>();
  const mark = abilityMark(face);
  // Keep two separate 44px targets even on 568×320. Smaller overview
  // thumbnails open the seat detail rather than covering the card centre.
  if (!mark || !face || (rect && (rect.w < 44 || rect.h < 88))) return null;
  const style: CSSProperties | undefined = rect
    ? ({
        left: rect.x + rect.w - 44,
        top: rect.y,
        '--pin': Math.min(42, Math.max(24, rect.w * 0.23)) + 'px',
      } as CSSProperties)
    : undefined;
  return (
    <>
      <button
        type="button"
        className="pk-ability-mark"
        style={style}
        aria-label={face.name + '能力说明'}
        aria-haspopup="dialog"
        aria-expanded={!!opener}
        onClick={(e) => open(e.currentTarget)}
      >
        <AbilityIcon kind={mark.kind} />
      </button>
      {opener && (
        <AbilityTip
          face={face}
          {...mark}
          opener={opener}
          dismiss={() => {
            open(undefined);
            opener.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}
