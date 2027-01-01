import { useLayoutEffect, useRef } from 'react';
export function PhoneOrientationGuard({
  goFullscreen,
  declined,
}: {
  goFullscreen?: (() => void) | undefined;
  declined?: boolean;
}) {
  const wechat = /MicroMessenger/i.test(navigator.userAgent);
  const modal = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = modal.current!;
    el.showModal();
    el.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={modal}
      className="phone-orientation-guard"
      data-turn-to="landscape"
      tabIndex={-1}
      aria-labelledby="turn-title"
      aria-describedby="turn-help"
      onCancel={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === 'Escape' || (!goFullscreen && e.key === 'Tab'))
          e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div className="turn-card">
        <div className="turn-brand">
          <span aria-hidden="true">◆</span> TableMax
        </div>
        <div className="turn-demo" aria-hidden="true">
          <span className="turn-shadow" />
          <span className="turn-phone">
            <i />
            <i />
            <i />
          </span>
          <svg viewBox="0 0 164 144">
            <path d="M27 55Q34 10 92 10M78 2L94 10L80 21" />
          </svg>
        </div>
        <h2 id="turn-title">横屏入座</h2>
        <p id="turn-help" role="status">
          {declined
            ? '若画面没有转动，请关闭方向锁，手动横放设备。'
            : '大厅和对局都使用横屏。横放设备即可继续。'}
          {wechat && (
            <span>微信里无法横屏？点右上角「…」，选择在浏览器中打开。</span>
          )}
          {!wechat && declined && <span>仍未转动时，请用系统浏览器打开。</span>}
        </p>
        {goFullscreen && (
          <button type="button" onClick={goFullscreen}>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M9 3H3V9 M15 3H21V9 M3 15V21H9 M15 21H21V15" />
            </svg>
            横屏并全屏
          </button>
        )}
      </div>
    </dialog>
  );
}
