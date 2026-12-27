import { useEffect, useState } from 'react';
import { playerNameError, type RoomView } from '@tablemax/protocol';
import { avatarChoices, avatarFor } from '../src/assets/avatars';
import {
  desktop,
  openTable,
  joinTable,
  quit,
  readOwn,
  writeOwn,
  type Mode,
  type Place,
  type Table,
} from './access';
import type { PilotGame } from './contract';
import type { Preparation } from './stageDriver';
import { enterScreen } from './screen';
import { Poster } from './posters';
import mark from './mark.svg?url';

const names = { manila: '马尼拉', ra: '太阳神' };
const modes: Record<
  PilotGame,
  Array<{ code: Mode; text: string; description: string }>
> = {
  manila: [
    {
      code: 'play',
      text: '完整航次',
      description: '从竞拍港务长到派遣、航行和分红。',
    },
    {
      code: 'choice',
      text: '第 13 格',
      description: '三人固定局面。第一席决定登船或留守。',
    },
  ],
  ra: [
    {
      code: 'play',
      text: '完整时代',
      description: '从第一枚石板到换盘、计分和时代交接。',
    },
    {
      code: 'choice',
      text: '必须出价',
      description: '四人固定局面。首席须出价，成交即止。',
    },
    {
      code: 'raise',
      text: '多人追价',
      description: '四人固定局面。首席可追 8 号盘，成交即止。',
    },
  ],
};
export function modeName(table: Table) {
  return modes[table.game].find((m) => m.code === table.mode)!.text;
}
export function Brand() {
  return (
    <div className="pilot-brand">
      <img src={mark} alt="" />
      TableMax<span>试验桌</span>
    </div>
  );
}
export function Notice({
  title,
  text,
  loading = false,
}: {
  title: string;
  text: string;
  loading?: boolean;
}) {
  return (
    <main className="pilot-notice">
      <Brand />
      {loading ? <div className="pilot-spinner" aria-hidden="true" /> : null}
      <h1>{title}</h1>
      {text && <p>{text}</p>}
      {!loading && (
        <button className="pilot-action" onClick={() => location.reload()}>
          重新载入
        </button>
      )}
    </main>
  );
}
function Door({
  game,
  open,
  disabled,
}: {
  game: PilotGame;
  open: (mode: Mode) => void;
  disabled: boolean;
}) {
  const [mode, select] = useState<Mode>('play');
  const selected = modes[game].find((m) => m.code === mode)!;
  return (
    <article className="pilot-door" data-game={game}>
      <Poster game={game} />
      <div className="pilot-door-foot">
        <div className="pilot-title">
          <h2>{names[game]}</h2>
          <span>
            {mode === 'play'
              ? game === 'manila'
                ? '3–5 人'
                : '2–5 人'
              : game === 'manila'
                ? '3 人'
                : '4 人'}
          </span>
        </div>
        <div
          className="pilot-choice"
          role="group"
          aria-label={names[game] + '试玩方式'}
        >
          {modes[game].map(({ code, text }) => (
            <button
              key={code}
              aria-pressed={code === mode}
              onClick={() => select(code)}
            >
              {text}
            </button>
          ))}
        </div>
        <p>{selected.description}</p>
        <button
          className="pilot-action"
          disabled={disabled}
          onClick={() => open(mode)}
          aria-label={'开桌 · ' + names[game] + ' · ' + selected.text}
        >
          开桌
          <Arrow />
        </button>
      </div>
    </article>
  );
}
function Arrow() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 12h17m-7-7 7 7-7 7" />
    </svg>
  );
}

export function Entrance({
  place,
  change,
}: {
  place: Place;
  change: (p: Place) => void;
}) {
  const addrs = place.addresses ?? ['127.0.0.1'];
  const [address, choose] = useState(addrs[0]!);
  const [status, note] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [stopped, stop] = useState(false);
  async function open(game: PilotGame, mode: Mode) {
    setWaiting(true);
    note('');
    try {
      change(await openTable(game, mode, address));
    } catch (err) {
      note((err as Error).message);
    } finally {
      setWaiting(false);
    }
  }
  async function finish() {
    try {
      await quit();
      stop(true);
    } catch (err) {
      note((err as Error).message);
    }
  }
  if (stopped)
    return (
      <main className="pilot-notice">
        <Brand />
        <h1>试验桌已关闭</h1>
        <p>下次打开启动程序，就能回到这里。</p>
      </main>
    );
  return (
    <main className="pilot-pages pilot-entrance">
      <header className="pilot-top">
        <Brand />
        <button
          className="pilot-link"
          onClick={() => void finish()}
          disabled={waiting}
        >
          关闭试验桌
        </button>
      </header>
      <section className="pilot-intro">
        <div>
          <h1>今天玩哪一桌？</h1>
          <p>电脑展示公共桌面，每位玩家用自己的浏览器入座。</p>
        </div>
        <label className="pilot-address">
          玩家入口
          <select
            value={address}
            onChange={(e) => choose(e.currentTarget.value)}
          >
            {addrs.map((ip) => (
              <option key={ip} value={ip}>
                {ip === '127.0.0.1' ? '仅本机试玩' : '同网扫码 · ' + ip}
              </option>
            ))}
          </select>
        </label>
      </section>
      {status && (
        <p className="pilot-message" role="alert">
          {status}
        </p>
      )}
      <div className="pilot-doors">
        {(['manila', 'ra'] as const).map((game) => (
          <Door
            key={game}
            game={game}
            disabled={waiting}
            open={(mode) => void open(game, mode)}
          />
        ))}
      </div>
      <footer>
        {addrs.length === 1
          ? '当前仅支持本机试玩。'
          : address === '127.0.0.1'
            ? '想用手机同桌？开桌前把玩家入口切到「同网扫码」。'
            : '请让手机连入同一局域网。开桌后，玩家入口会在所选网卡上开放。'}
      </footer>
    </main>
  );
}

export function Admission({
  table,
  onAdmit,
}: {
  table: Table;
  onAdmit: (token: string) => void;
}) {
  const [name, setName] = useState(() => readOwn('nickname'));
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const [avatar, setAvatar] = useState('');
  const [expand, expandAvatar] = useState(false);
  async function enter() {
    if (busy) return;
    const reason = playerNameError(name);
    if (reason) {
      fail(reason);
      return;
    }
    wait(true);
    fail('');
    try {
      const result = await joinTable(table, name.trim(), avatar || undefined);
      writeOwn('nickname', name.trim());
      onAdmit(result.token);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="pilot-admit">
      <section className="pilot-pass">
        <Poster game={table.game} />
        <form
          className="pilot-pass-data"
          onSubmit={(e) => {
            e.preventDefault();
            void enter();
          }}
        >
          <Brand />
          <div className="pilot-title">
            <h1>{names[table.game]}</h1>
            <span>{modeName(table)}</span>
          </div>
          <label className="pilot-label" htmlFor="pilot-name">
            桌上怎么称呼你？
          </label>
          <div className="pilot-entry">
            <button
              type="button"
              onClick={() => expandAvatar(!expand)}
              aria-expanded={expand}
              aria-label="选择头像"
            >
              {avatar ? (
                <img src={avatarFor(avatar)} alt="" />
              ) : (
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 32 32"
                  aria-hidden="true"
                  stroke="currentColor"
                  fill="none"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                >
                  <circle cx="13" cy="10" r="6" />
                  <path d="M3 27c0-11 15-13 19-5m3-9v12m-6-6h12" />
                </svg>
              )}
            </button>
            <input
              id="pilot-name"
              name="nickname"
              placeholder="输入昵称"
              value={name}
              maxLength={32}
              onChange={(e) => setName(e.target.value)}
              enterKeyHint="go"
              autoComplete="nickname"
            />
          </div>
          {expand && (
            <div className="pilot-avatars">
              <button
                type="button"
                onClick={() => {
                  setAvatar('');
                  expandAvatar(false);
                }}
              >
                自动
              </button>
              {avatarChoices.map((a) => (
                <button
                  type="button"
                  aria-pressed={a.id === avatar}
                  key={a.id}
                  onClick={() => {
                    setAvatar(a.id);
                    expandAvatar(false);
                  }}
                >
                  <img src={a.src} alt={a.name} />
                </button>
              ))}
            </div>
          )}
          {error && (
            <span role="alert" className="pilot-message">
              {error}
            </span>
          )}
          <button disabled={busy} className="pilot-action" type="submit">
            {busy ? '正在入座' : '入座'}
            <Arrow />
          </button>
        </form>
      </section>
    </main>
  );
}

export function Invite({ table }: { table: Table }) {
  if (!desktop || !table.joinUrl) return null;
  const lan = !table.joinUrl.startsWith('http://127.0.0.1:');
  return (
    <div className={'pilot-invite' + (lan ? ' is-lan' : '')}>
      {lan ? (
        <>
          <img
            className="pilot-code"
            alt="手机扫码加入这一桌"
            src={'/control/qr?table=' + table.key}
          />
          <strong>手机扫码入座</strong>
          <span>连入同一局域网后扫码</span>
        </>
      ) : (
        <>
          <Poster game={table.game} />
          <strong>在这台电脑上入座</strong>
          <span>公共屏保持打开，玩家使用新标签页。</span>
        </>
      )}
      <a
        href={table.joinUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={lan ? 'pilot-link' : 'pilot-action'}
      >
        打开玩家页
        <Arrow />
      </a>
      <code>{table.joinUrl}</code>
    </div>
  );
}

interface PrepareProps {
  table: Table;
  view: RoomView;
  preparation: Preparation | undefined;
  send: (command: unknown) => Promise<boolean>;
  locked: boolean;
  connected: boolean;
  leave: () => void;
  fill: (total: number) => Promise<boolean>;
}
export function Prepare({
  table,
  view,
  send,
  locked,
  connected,
  leave,
  fill,
  preparation,
}: PrepareProps) {
  const [confirm, ask] = useState('');
  const [adding, add] = useState(false);
  const me = view.seats.find((s) => s.id === view.self.seatId);
  const needed = view.game!.min - view.seats.length;
  const allReady = view.seats.every((s) => s.ready);
  const ready = needed <= 0 && allReady && view.seats.every((s) => s.online);
  const human = view.seats.some((s) => s.controller === 'human');
  const busy = locked || adding;
  useEffect(() => {
    if (!connected) ask('');
  }, [connected]);
  async function robots(total: number) {
    add(true);
    try {
      await fill(total);
    } finally {
      add(false);
    }
  }
  const note = !connected
    ? '正在重新连接'
    : !human
      ? '等待第一位玩家入座'
      : needed > 0
        ? '还差 ' +
          needed +
          ' 席' +
          (desktop ? '，可以补电脑对手' : '，可在电脑上添加对手')
        : !view.seats.every((s) => s.online)
          ? '等待离线玩家重新连接'
          : allReady
            ? '大家都已准备好'
            : '等待真人玩家准备';
  const op = () => {
    if (!desktop) void enterScreen();
    void send({ type: 'start' });
  };
  return (
    <main className="pilot-lobby">
      <header className="pilot-top">
        <Brand />
        {desktop ? (
          <button className="pilot-link" onClick={leave} disabled={locked}>
            换一桌
          </button>
        ) : (
          <span>
            {me?.name} · {me?.id === view.ownerSeatId ? '房主' : '玩家'}
          </span>
        )}
      </header>
      <section className={'pilot-prepare' + (desktop ? ' is-display' : '')}>
        {desktop && <Invite table={table} />}
        <section className="pilot-crew">
          <div className="pilot-title">
            <h1>{names[table.game]}</h1>
            <span>{modeName(table)}</span>
          </div>
          <p className="pilot-count">
            {view.seats.length} / {view.game!.max} 席 · {note}
          </p>
          <ol>
            {view.seats.map((s, index) => (
              <li key={s.id} data-self={me === s}>
                <span>{index + 1}</span>
                <img src={avatarFor(s.avatarId)} alt="" />
                <b>
                  {s.name}
                  {me === s ? '（你）' : ''}
                </b>
                {s.id === view.ownerSeatId && <em>房主</em>}
                <span data-ready={s.ready && s.online}>
                  {s.controller === 'bot'
                    ? '电脑'
                    : !s.online
                      ? '离线'
                      : s.ready
                        ? '已准备'
                        : '未准备'}
                </span>
                {desktop &&
                  (confirm === s.id ? (
                    <div className="pilot-removal">
                      <button
                        disabled={busy}
                        className="pilot-danger"
                        onClick={() => {
                          void send({ type: 'remove-seat', seatId: s.id });
                          ask('');
                        }}
                      >
                        移出{index + 1}席
                      </button>
                      <button className="pilot-link" onClick={() => ask('')}>
                        取消
                      </button>
                    </div>
                  ) : (
                    <button
                      disabled={busy}
                      aria-label={'移出 ' + s.name}
                      className="pilot-remove"
                      onClick={() => {
                        if (s.controller === 'bot')
                          void send({ type: 'remove-seat', seatId: s.id });
                        else ask(s.id);
                      }}
                    >
                      ×
                    </button>
                  ))}
              </li>
            ))}
            {!view.seats.length && (
              <li className="pilot-vacant">还没有玩家入座</li>
            )}
          </ol>
          {desktop && (
            <div className="pilot-seat-tools">
              {human && needed > 0 && (
                <button
                  disabled={busy || !human}
                  onClick={() => void robots(view.game!.min)}
                >
                  补齐 {needed} 个电脑席
                </button>
              )}
              {human && view.seats.length < view.game!.max && needed !== 1 && (
                <button
                  disabled={busy || !human}
                  onClick={() => void robots(view.seats.length + 1)}
                >
                  ＋ 添加电脑
                </button>
              )}
              {view.seats.length > 0 && (
                <button disabled={busy} onClick={() => ask('clear')}>
                  清空座位
                </button>
              )}
            </div>
          )}
          {confirm === 'clear' && (
            <div role="alert" className="pilot-confirm">
              这桌所有人都需重新入座。
              <button
                className="pilot-danger"
                disabled={busy}
                onClick={() => {
                  ask('');
                  void send({ type: 'new-room' });
                }}
              >
                确认清空
              </button>
              <button className="pilot-link" onClick={() => ask('')}>
                取消
              </button>
            </div>
          )}
          <div className="pilot-start">
            {me && (
              <button
                disabled={locked}
                className={me.ready ? 'pilot-link' : 'pilot-action'}
                onClick={() => {
                  if (!me.ready) void enterScreen();
                  void send({ type: 'ready', ready: !me.ready });
                }}
              >
                {me.ready ? '取消准备' : '准备'}
              </button>
            )}
            {view.capabilities.control && (
              <button
                disabled={busy || !ready}
                className="pilot-action"
                onClick={op}
              >
                开始试玩
                <Arrow />
              </button>
            )}
          </div>
          {preparation && (
            <div
              className="pilot-progress"
              data-progress={preparation}
              role="status"
            >
              <i />
              {preparation === 'prepared'
                ? '港湾 3D 已就绪'
                : preparation === 'loading'
                  ? '正在准备港湾 3D，可先入座或开局'
                  : '开局时重试 3D，仍可用平面桌面操作'}
            </div>
          )}
          {!desktop && (
            <p className="pilot-hint">
              准备后请横放手机。若浏览器不允许全屏，横放也能玩。
            </p>
          )}
          {table.mode !== 'play' && (
            <p className="pilot-hint">
              {table.game === 'manila'
                ? '首席决定登船或留守，试到航次结算。'
                : table.mode === 'choice'
                  ? '首席须出价，成交即止。'
                  : '首席可追价，成交即止。'}
            </p>
          )}
        </section>
      </section>
    </main>
  );
}
