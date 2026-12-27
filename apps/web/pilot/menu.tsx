import { useEffect, useRef, useState } from 'react';
import type { RoomView } from '@tablemax/protocol';
import { desktop, type Table } from './access';
import { Invite, modeName } from './welcome';
import { enterScreen, leaveScreen } from './screen';
import { Handbook } from './handbook';

interface Props {
  view: RoomView;
  table: Table;
  muted: boolean;
  still: boolean;
  locked: boolean;
  scale: number;
  audio: () => void;
  motion: () => void;
  zoom: (n: number) => void;
  send: (cmd: unknown) => Promise<boolean>;
  close: () => void;
  leave: () => void;
}
const tabs = { table: '本桌', guide: '玩法', history: '回退', join: '扫码' };
const stepName: Record<string, string> = {
  auction: '竞拍',
  purchase: '购股',
  setup: '装船',
  placement: '派遣',
  place: '派遣',
  board: '海盗登船',
  pilot: '领航',
  plunder: '掠夺',
  financing: '筹款',
  'buy-share': '购股',
};
export function Menu({
  table,
  view,
  locked,
  muted,
  still,
  scale,
  send,
  close,
  leave,
  audio,
  motion,
  zoom,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, show] = useState<keyof typeof tabs>('table');
  const [confirm, ask] = useState<{ text: string; command: unknown }>();
  const [hint, note] = useState('');
  const [full, setFull] = useState(!!document.fullscreenElement);
  const ended = view.status === 'ended';
  const host = view.capabilities.manage;
  useEffect(() => {
    const popup = dialog.current!;
    popup.showModal();
    function screen() {
      setFull(!!document.fullscreenElement);
    }
    document.addEventListener('fullscreenchange', screen);
    return () => {
      document.removeEventListener('fullscreenchange', screen);
      popup.close();
    };
  }, []);
  async function perform(command: unknown) {
    if (await send(command)) close();
    else note('还没有完成这次操作，请核对当前局面。');
  }
  async function fullscreen() {
    if (document.fullscreenElement) {
      leaveScreen(true);
      return;
    }
    const ok = await enterScreen(true);
    note(ok ? '' : '浏览器未开启全屏。横放手机仍能完成所有操作。');
  }
  return (
    <dialog
      className="pilot-modal"
      ref={dialog}
      aria-label="桌面菜单"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <strong>
          {view.game?.name} · {modeName(table)}
        </strong>
        <button className="pilot-link" onClick={close}>
          回到桌面 ×
        </button>
      </header>
      <nav>
        {(Object.keys(tabs) as (keyof typeof tabs)[])
          .filter((tab) => host || tab === 'table' || tab === 'guide')
          .map((tab) => (
            <button
              key={tab}
              aria-pressed={page === tab}
              onClick={() => {
                show(tab);
                ask(undefined);
                note('');
              }}
            >
              {tab === 'join' && table.joinUrl?.includes('127.0.0.1')
                ? '玩家入口'
                : tabs[tab]}
            </button>
          ))}
      </nav>
      <div className="pilot-modal-body" key={page}>
        {page === 'guide' && <Handbook game={table.game} />}
        {page === 'join' && <Invite table={table} />}
        {page === 'table' && !confirm && (
          <>
            <div className="pilot-settings">
              <button onClick={audio} aria-pressed={!muted}>
                音效 <strong>{muted ? '关' : '开'}</strong>
              </button>
              <button onClick={motion} aria-pressed={still}>
                减少动态 <strong>{still ? '开' : '关'}</strong>
              </button>
              <button onClick={() => void fullscreen()}>
                {full ? '退出全屏' : '全屏显示'}
              </button>
              {desktop && (
                <label>
                  显示比例{' '}
                  <select
                    value={scale}
                    onChange={(e) => zoom(Number(e.target.value))}
                  >
                    {[1, 1.1, 1.25, 1.5].map((n) => (
                      <option key={n} value={n}>
                        {Math.round(n * 100)}%
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <p>
              {view.seats
                .map(
                  (s) =>
                    s.name +
                    (s.controller === 'bot'
                      ? '（电脑）'
                      : !s.online
                        ? '（离线）'
                        : s.id === view.ownerSeatId
                          ? '（房主）'
                          : ''),
                )
                .join('、')}
            </p>
            {ended && <p>本次试玩已完成。回到准备页会保留原来的席位。</p>}
            <div className="pilot-options">
              {view.capabilities.control &&
                (!ended ? (
                  <button
                    className="pilot-action"
                    disabled={locked}
                    onClick={() =>
                      void perform({ type: view.paused ? 'resume' : 'pause' })
                    }
                  >
                    {view.paused ? '继续游戏' : '暂停游戏'}
                  </button>
                ) : (
                  <button
                    className="pilot-action"
                    disabled={locked}
                    onClick={() => void perform({ type: 'replay' })}
                  >
                    回到准备页
                  </button>
                ))}
              {view.lifecycleActions.map((action, i) => (
                <button
                  key={i}
                  disabled={locked}
                  onClick={() => void perform({ type: 'lifecycle', action })}
                >
                  {lifecycleName(action)}
                </button>
              ))}
              {host && ended && (
                <button onClick={leave} disabled={locked}>
                  换一桌
                </button>
              )}
              {host && !ended && (
                <button
                  className="pilot-danger"
                  disabled={locked}
                  onClick={() =>
                    ask({
                      text: '结束当前试玩并回到准备页？所有人都保留座位，当前进度不再继续。',
                      command: { type: 'end', returnToLobby: true },
                    })
                  }
                >
                  结束试玩
                </button>
              )}
            </div>
          </>
        )}
        {page === 'history' && !confirm && (
          <section className="pilot-history">
            <p>选择要重做的决定。回退后整桌暂停，不改变已授予的席位权限。</p>
            {view.history.length === 0 && <p>这局还没有可回退的操作。</p>}
            {[...view.history].reverse().map((h) => {
              const name =
                view.seats.find((s) => s.id === h.seatId)?.name ?? '桌面';
              const label = h.label.replace(
                /[a-z-]+/g,
                (k) => stepName[k] ?? k,
              );
              return (
                <button
                  key={h.id}
                  onClick={() =>
                    ask({
                      text:
                        '回到第 ' +
                        h.step +
                        ' 步，' +
                        name +
                        ' · ' +
                        label +
                        '？此后的操作将被撤销，已看过的信息无法收回。',
                      command: { type: 'rollback', checkpointId: h.id },
                    })
                  }
                >
                  <b>
                    {h.step} · {name}
                  </b>
                  <span>{label}</span>
                  {h.revealedInformation && <em>已揭示</em>}
                </button>
              );
            })}
          </section>
        )}
        {confirm && (
          <div className="pilot-ask">
            <p>{confirm.text}</p>
            <button
              className="pilot-action"
              disabled={locked}
              onClick={() => void perform(confirm.command)}
            >
              确认
            </button>
            <button className="pilot-link" onClick={() => ask(undefined)}>
              取消
            </button>
          </div>
        )}
        {hint && (
          <p role="status" className="pilot-message">
            {hint}
          </p>
        )}
      </div>
    </dialog>
  );
}

function lifecycleName(action: unknown) {
  const key = (action as { type: string }).type;
  switch (key) {
    case 'next-voyage':
      return '查看下一航次';
    case 'next-round':
      return '开始下一轮';
    case 'next-game':
      return '开始下一局';
    case 'skip-discussion':
      return '跳过当前发言';
    default:
      return '继续对局';
  }
}
