import {
  lazy,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
} from 'react';
import type { GameSetupSettingsProps } from '@tablemax/web-host';
import type { RoomView } from '@tablemax/protocol';
import type { JsonValue } from '@tablemax/game-sdk';
import { desktop } from './access';

const setupModules = import.meta.glob<{
  default: ComponentType<GameSetupSettingsProps>;
}>('../../../games/*/table/prepare.tsx');
const panels = Object.fromEntries(
  Object.entries(setupModules).map(([path, load]) => [
    path.split('/').at(-3),
    lazy(load),
  ]),
);
const difficulties = {
  default: '默认',
  mischief: '捣蛋',
  doubao: '豆包',
  juewu: '绝悟',
};

type Submit = (action: unknown) => Promise<boolean>;
function Setup({
  view,
  send,
  busy,
}: {
  view: RoomView;
  send: Submit;
  busy: boolean;
}) {
  const Panel = panels[view.game!.id];
  const [draft, change] = useState<JsonValue>(view.game!.setup as JsonValue);
  const changes = JSON.stringify(view.game!.setup) !== JSON.stringify(draft);
  const [notice, note] = useState('');
  if (!Panel) return null;
  const control = view.capabilities.control;
  return (
    <div className="pilot-match-settings">
      <h3>本场玩法</h3>
      <Suspense fallback={<p>正在打开设置…</p>}>
        <Panel value={draft} disabled={!control || busy} onChange={change} />
      </Suspense>
      {control ? (
        <>
          <p>应用后，真人玩家需要重新准备。</p>
          <button
            type="button"
            className="pilot-action"
            disabled={busy || !changes}
            onClick={async () => {
              const result = await send({
                type: 'set-game-setup',
                setup: draft,
              });
              if (!result) note('设置未保存，请核对当前状态。');
            }}
          >
            应用设置
          </button>
        </>
      ) : (
        <p>电脑端和房主可以更改设置。</p>
      )}
      {notice && <p role="alert">{notice}</p>}
    </div>
  );
}
export function Options({
  view,
  send,
  busy,
}: {
  view: RoomView;
  send: Submit;
  busy: boolean;
}) {
  const [open, show] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const game = view.game!;
  useLayoutEffect(() => {
    const el = modal.current;
    if (!el || !open) return;
    el.showModal();
    return () => el.close();
  }, [open]);
  const humans = view.seats.filter((s) => s.controller === 'human');
  const bots = view.seats.filter((s) => s.controller === 'bot');
  const hasGame = !!panels[game.id];
  if (!hasGame && (!desktop || !humans.length)) return null;
  return (
    <>
      <button
        type="button"
        className="pilot-config-button"
        disabled={busy}
        onClick={() => show(true)}
      >
        {desktop ? '开桌设置' : '玩法设置'}
      </button>
      {open && (
        <dialog
          className="pilot-modal pilot-config"
          ref={modal}
          aria-label="开桌设置"
          onCancel={() => show(false)}
        >
          <header>
            <strong>开桌设置</strong>
            <button className="pilot-link" onClick={() => show(false)}>
              完成 ×
            </button>
          </header>
          <div className="pilot-modal-body">
            {hasGame && (
              <Setup
                key={JSON.stringify(game.setup)}
                view={view}
                send={send}
                busy={busy}
              />
            )}
            {desktop && !!humans.length && (
              <section>
                <h3>同桌席位</h3>
                <label>
                  房主
                  <select
                    disabled={busy}
                    value={view.ownerSeatId ?? ''}
                    onChange={(e) =>
                      void send({
                        type: 'set-owner',
                        seatId: e.target.value || null,
                      })
                    }
                  >
                    <option value="">仅由电脑管理</option>
                    {humans.map((h) => (
                      <option key={h.id} value={h.id}>
                        {view.seats.indexOf(h) + 1} / {h.name}
                      </option>
                    ))}
                  </select>
                </label>
                {bots.map((s) => (
                  <label key={s.id}>
                    {s.name}
                    <select
                      disabled={busy}
                      value={s.botDifficulty ?? 'default'}
                      onChange={(e) =>
                        void send({
                          type: 'set-bot-difficulty',
                          seatId: s.id,
                          difficulty: e.target.value,
                        })
                      }
                    >
                      {(game.botDifficulties ?? ['default']).map((mode) => (
                        <option value={mode} key={mode}>
                          {difficulties[mode]}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                {bots.length > 0 && (
                  <p>电脑席只列出当前游戏、人数与本地可用的策略。</p>
                )}
              </section>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
