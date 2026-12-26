import { useEffect, useRef } from 'react';

/** A non-dismissible top-level modal also blocks dialogs inside the player iframe. */
export function PhoneOrientationGuard({
  direction,
  goFullscreen,
  declined,
}: {
  direction: 'portrait' | 'landscape';
  goFullscreen?: (() => void) | undefined;
  declined?: boolean;
}) {
  const table = direction === 'landscape';
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = modal.current!;
    element.showModal();
    element.focus({ preventScroll: true });
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={modal}
      className="phone-orientation-guard"
      data-turn-to={direction}
      tabIndex={-1}
      aria-labelledby="phone-orientation-title"
      aria-describedby="phone-orientation-description"
      onCancel={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if ((event.key === 'Tab' && !goFullscreen) || event.key === 'Escape')
          event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="phone-orientation-guard__content">
        <span className="phone-orientation-guard__phone" aria-hidden="true" />
        <span className="phone-orientation-guard__arrow" aria-hidden="true">
          {table ? '↷' : '↶'}
        </span>
        <h2 id="phone-orientation-title">
          {table ? '请横放设备，进入牌桌' : '请将手机竖屏，继续玩耍'}
        </h2>
        <p id="phone-orientation-description">
          {table
            ? declined
              ? '全屏未开启，手动横放也可继续'
              : '若画面没有转动，请关闭系统方向锁'
            : '转回竖屏后自动继续'}
        </p>
        {goFullscreen && (
          <button type="button" onClick={goFullscreen}>
            全屏游玩
          </button>
        )}
      </div>
    </dialog>
  );
}
