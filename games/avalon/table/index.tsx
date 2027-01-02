import { TableValue } from '@tablemax/web-host';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LobbyButton, MenuIcon, type TableProps } from '@tablemax/web-host';
import type { Action } from '../types';
import { Seal, Company, Account, Headline, Mission, Limit } from './Notices';
import { council, standing, type Council } from './council';
import { Court } from './Court';
import { Ledger, Portrait, type Page } from './Ledger';
import { useSaved } from './effects';
import { geometry, type Frame } from './stage';
import './court.css';
import { Ceremony } from './Ceremony';

const none: string[] = [];
const destinations = ['王城', '金林', '风车', '红堡', '圣杯'];
// The flat table and a lost WebGL context still show the five destinations.
const landmarks = [
  <path
    key="city"
    d="M17 50V27h11v7h8v-7h11v23H36V39h-8v11zm-3-25 8-13 9 13zm19 0 9-13 8 13zM31 32V9l11 5-9 4v14z"
  />,
  <path
    key="wood"
    d="M29 51V38C8 44 5 25 18 22c-1-14 20-19 24-5 13 0 17 21 3 22l-10-2v14zm1-13 2-5-10-8zm3-6 2 4 8-13z"
  />,
  <g key="mill">
    <path d="M23 51l4-20h10l4 20h-6v-9h-6v9z" />
    {[0, 90, 180, 270].map((angle) => (
      <path
        key={angle}
        transform={'rotate(' + angle + ' 32 28)'}
        d="M31 29 14 15l6-6 13 18z"
      />
    ))}
    <circle cx="32" cy="28" r="4" stroke="#582a16" />
  </g>,
  <path
    key="fort"
    d="M12 50V20h5v6h5v-6h4v11h12V20h5v6h5v-6h4v30H38v-8a6 6 0 0 0-12 0v8zm16-21V13h3v5h3v-5h3v16z"
  />,
  <path
    key="cup"
    fillRule="evenodd"
    d="M19 13h26v4h8c0 14-5 18-15 19l-4 3v7l9 3v3H21v-3l9-3v-7l-4-3C16 35 11 31 11 17h8zm0 8h-4q0 8 7 10zm26 0-3 10q7-2 7-10z"
  />,
];
type Play = {
  t: Council;
  f: Frame;
  p: TableProps;
  picks: string[];
  mixing: boolean;
  locked: boolean;
  submit: (a: Action) => void;
  show: (page: Page) => void;
  select: (id: string) => void;
  aim: (id: string) => void;
};
function ControlMark({ bot, online }: { bot: boolean; online: boolean }) {
  return (
    <svg
      className="avl-control"
      role="img"
      aria-label={bot ? '电脑' : online ? '真人' : '真人离线'}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      {bot ? (
        <>
          <path d="M11 3h2v3h5a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3h5zM0 10h2v6H0zm22 0h2v6h-2z" />
          <path d="M7 10h3v4H7zm7 0h3v4h-3z" fill="#22233e" />
        </>
      ) : (
        <>
          <circle cx="12" cy="7" r="5" />
          <path d="M3 22v-3c0-8 18-8 18 0v3Z" />
          {!online && <path d="m3 3 18 18" stroke="#ec6943" strokeWidth="4" />}
        </>
      )}
    </svg>
  );
}
function Top({
  p,
  t,
  show,
  mixing,
}: Pick<Play, 'p' | 't' | 'show' | 'mixing'>) {
  const { g, me } = t;
  const seat = me && t.seat(me);
  return (
    <header className="avl-top">
      <LobbyButton />
      <button onClick={p.menu} aria-label="设置" title="设置">
        <MenuIcon />
      </button>
      {seat ? (
        <span
          className="avl-mine"
          data-table-hint={seat.name}
          aria-label={t.who(seat.id)}
        >
          <Seal t={t} id={seat.id} />
          <span data-player-name>{seat.name}</span>
        </span>
      ) : (
        <strong>阿瓦隆</strong>
      )}
      <div className="avl-score">
        <span>
          成功 <b>{g.successCount - Number(mixing && t.result?.succeeded)}</b>
        </span>
        <span>
          失败{' '}
          <b>{g.failCount - Number(mixing && t.result?.succeeded === false)}</b>
        </span>
        <span data-last={g.rejectedTeams >= 4}>
          连续否决{' '}
          <b className="avl-rejections">
            {g.rejectedTeams}/5
            <i aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <i key={n} data-rejected={n <= g.rejectedTeams} />
              ))}
            </i>
          </b>
        </span>
      </div>
      {me && !p.finished && (
        <button
          className="avl-entry"
          title="查看身份"
          onClick={() => show('identity')}
          aria-label="查看身份"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M3 5q9 3 18 0v9q-5 8-9 2-4 6-9-2Z" />
            <path d="m6 10 4 2m4 0 4-2" />
          </svg>
          <span>身份</span>
        </button>
      )}
      <button
        className="avl-entry"
        title="圆桌纪事"
        onClick={() => show('record')}
        aria-label="圆桌纪事"
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          width="21"
          height="21"
        >
          <path d="M4 3h15v15H7a2 2 0 0 0 0 4h13M4 3v17M8 8h8M8 12h6" />
        </svg>
        <span>纪事</span>
      </button>
    </header>
  );
}
function Route({ t, f, mixing }: Play) {
  if (!f.route) return null;
  const { g } = t;
  return (
    <div className="avl-route" style={{ width: f.width, height: f.route }}>
      {g.questSizes.map((size, i) => {
        const pending = mixing && t.result?.questNumber === i + 1;
        const result = pending ? undefined : g.quests[i];
        const double = g.questFailThresholds[i] === 2;
        const here = g.questNumber === i + 1 && !result && !g.winner;
        const stamp = pending
          ? '混牌中'
          : result
            ? (result.succeeded ? '成功' : '失败') +
              (f.width < 820 ? '' : ' ' + result.failCount + ' 张失败牌')
            : size + ' 人' + (double ? ' 双败' : '');
        const title =
          '任务 ' +
          (i + 1) +
          ' ' +
          destinations[i] +
          ' ' +
          size +
          ' 人 需要 ' +
          g.questFailThresholds[i] +
          ' 张失败牌' +
          (result
            ? ' ' +
              (result.succeeded ? '成功' : '失败') +
              ' ' +
              result.failCount +
              ' 张失败牌'
            : '');
        return (
          <div
            key={i}
            className="avl-station"
            role="img"
            aria-label={title}
            title={title}
            aria-current={here ? 'step' : undefined}
            data-done={
              result ? (result.succeeded ? 'success' : 'fail') : undefined
            }
          >
            <svg
              className="avl-landmark"
              viewBox="0 0 64 64"
              aria-hidden="true"
            >
              <circle
                cx="32"
                cy="32"
                r="30"
                fill="currentColor"
                stroke="#f6d899"
                strokeWidth="2"
              />
              <circle cx="32" cy="32" r="26" fill="none" stroke="#ca9652" />
              <g fill="#ffe4a4">{landmarks[i]}</g>
            </svg>
            <span>
              <b>{i + 1}</b>
              {stamp}
            </span>
          </div>
        );
      })}
    </div>
  );
}
function Knight({ id, play }: { id: string; play: Play }) {
  const { p, t, f, picks, locked, select, aim } = play;
  const { g } = t;
  const s = t.seat(id);
  const n = t.number(id);
  const place = f.slots[n - 1]!;
  const selected = picks.includes(id);
  const party =
    ['discussion', 'vote', 'quest'].includes(g.phase) && g.team.includes(id);
  const leader = g.leader === id && !['assassinate', 'ended'].includes(g.phase);
  const state = standing(t, id, selected);
  const vote = t.visibleVote?.votes[id];
  const winner = g.winners.includes(id);
  const publicRole = g.phase === 'ended' ? g.revealedRoles?.[id] : undefined;
  const roleSize = Math.max(
    28,
    Math.min(place.h - f.plate - 14, place.w * 0.51),
  );
  const label = [
    t.who(id),
    id === t.me ? '本人' : '',
    s.controller === 'bot' ? '电脑' : s.online ? '真人' : '真人离线',
    leader ? '队长' : '',
    party ? '出征' : '',
    state,
    vote ? '上次表决' + (vote === 'approve' ? '赞成' : '反对') : '',
    winner ? '获胜' : '',
  ]
    .filter(Boolean)
    .join('，');
  const compact = place.w < 145;
  // Keep a complete identity on narrow plaques. A stable seat number and
  // portrait distinguish long names even when they share a prefix.
  const self = id === t.me && compact;
  const portrait = !!p.avatarFor;
  const badgeOnly =
    portrait &&
    compact &&
    (place.w < 96 ||
      (!self && [...s.name].length > Math.floor((place.w - 61) / 16)));
  const rank =
    compact && g.phase === 'ended' && g.revealedRoles?.[id] === 'servant'
      ? '忠臣'
      : state;
  const selectable = t.selecting && (selected || t.canPick(id, picks));
  const target = g.assassinationTarget === id;
  const reason = selected ? '撤下' : t.targets.length ? '指认' : '提名';
  const name = (
    <>
      <span className="avl-sign" aria-hidden>
        {leader
          ? '队长'
          : party
            ? '出征'
            : target
              ? '被刺'
              : winner
                ? '获胜'
                : ''}
      </span>
      {vote && (
        <span className="avl-last" aria-hidden data-yes={vote === 'approve'}>
          {vote === 'approve' ? '赞成' : '反对'}
        </span>
      )}
      {publicRole && (
        <span
          className="avl-unmasked"
          aria-hidden="true"
          style={{
            width: roleSize,
            height: roleSize,
            top: (place.h - f.plate - roleSize) * 0.5,
            animationDelay: (n - 1) * 48 + 'ms',
          }}
        >
          <Portrait role={publicRole} />
        </span>
      )}
      {!publicRole && (
        <span className="avl-helm" aria-hidden>
          <b>{n}</b>
        </span>
      )}
      <span className="avl-plaque" style={{ height: f.plate }}>
        <span className="avl-name">
          <b>{n}</b>
          {portrait && p.avatarFor && (
            <img alt="" src={p.avatarFor(s.avatarId)} />
          )}
          {!badgeOnly && <span data-player-name>{self ? '你' : s.name}</span>}
        </span>
        <span className="avl-rank">
          <ControlMark bot={s.controller === 'bot'} online={s.online} />
          {g.phase === 'reveal' ? (
            <Seen done={g.submittedSeats.includes(id)} />
          ) : (
            rank ||
            (!s.online && s.controller === 'human'
              ? '离线'
              : id === t.me
                ? '本人'
                : '')
          )}
        </span>
      </span>
    </>
  );
  const common = {
    className: 'avl-seat',
    'data-table-hint': label,
    style: {
      left: place.x - place.w / 2,
      top: place.y,
      width: place.w,
      height: place.h,
    },
    'data-seat': n,
    'data-speaking':
      (g.phase === 'discussion' && g.discussion?.current === id) || undefined,
    'data-compact': compact,
    'data-state': selected
      ? 'draft'
      : target
        ? 'target'
        : winner
          ? 'winner'
          : t.actor === id
            ? 'acting'
            : party
              ? 'party'
              : g.submittedSeats.includes(id)
                ? 'sealed'
                : 'idle',
  };
  return t.selecting ? (
    <button
      {...common}
      aria-label={reason + ' ' + label}
      aria-pressed={selected}
      disabled={locked || !selectable}
      onClick={() => select(id)}
      onPointerEnter={(e) => {
        if (selectable && e.pointerType !== 'touch') aim(id);
      }}
      onPointerLeave={() => aim('')}
      onFocus={() => aim(id)}
      onBlur={() => aim('')}
    >
      {name}
    </button>
  ) : (
    <div {...common} role="group" aria-label={label}>
      {name}
    </div>
  );
}
function Seen({ done }: { done: boolean }) {
  return (
    <svg
      role="img"
      className="avl-seen"
      aria-label={done ? '已确认' : '待确认'}
      data-ready={done}
      width="23"
      height="23"
      viewBox="0 0 26 26"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {done ? (
        <>
          <circle
            cx="13"
            cy="13"
            r="11"
            fill="#126045"
            stroke="#fcdf8e"
            strokeWidth="1.7"
          />
          <path
            d="m6.5 13 4.4 4.5 8.7-9"
            fill="none"
            stroke="#fff6cd"
            strokeWidth="3"
          />
        </>
      ) : (
        <g stroke="#613914" strokeWidth="1.95" fill="#ffca60">
          <path d="M5 8 2 6Q4 1 8 3L9 5M17 5l1-2q4-2 6 3l-3 2M7 21l-2 2m14-2 2 2" />
          <circle cx="13" cy="14" r="9" fill="#fff1b8" />
          <path strokeWidth="2.4" fill="none" d="M13 9v5l3 2" />
        </g>
      )}
    </svg>
  );
}
function commitName(t: Council, picks: string[]) {
  return (
    (t.targets.length ? '确认刺杀' : '确认提名') + ' ' + t.ids(picks) + ' 席'
  );
}
function Command(play: Play) {
  const { p, t, picks, locked, show, submit } = play;
  const { g, actions, selecting, self, me } = t;
  if (p.finished && p.replay)
    return (
      <button className="avl-commit" disabled={locked} onClick={p.replay}>
        再来一局
      </button>
    );
  if (selecting) {
    const ready = t.confirm(picks);
    const wording = ready
      ? t.targets.length
        ? '确认刺杀'
        : '确认提名'
      : t.targets.length
        ? '选择刺杀目标'
        : '再选 ' + (t.size - picks.length) + ' 人';
    return (
      <button
        className="avl-commit"
        aria-label={ready ? commitName(t, picks) : wording}
        disabled={locked || !ready}
        onClick={() => {
          if (ready) submit(ready);
        }}
      >
        {wording}
      </button>
    );
  }
  const tell = actions.find((a) => a.type === 'finish-discussion');
  if (tell)
    return (
      <button
        className="avl-commit"
        disabled={locked}
        onClick={() => submit(tell)}
      >
        发言完成
      </button>
    );
  if (actions.some((a) => a.type === 'acknowledge'))
    return (
      <button
        className="avl-commit"
        disabled={locked}
        onClick={() => show('identity')}
      >
        查看并确认身份
      </button>
    );
  if (actions.some((a) => a.type === 'quest-card'))
    return (
      <button
        className="avl-commit"
        disabled={locked}
        onClick={() => show('mission')}
      >
        查看任务牌
      </button>
    );
  if (actions.some((a) => a.type === 'vote-team'))
    return (
      <div className="avl-vote">
        {actions.map(
          (a) =>
            a.type === 'vote-team' && (
              <button
                data-vote={a.vote}
                key={a.vote}
                disabled={locked}
                onClick={() => submit(a)}
              >
                {a.vote === 'approve' ? '赞成' : '反对'}
              </button>
            ),
        )}
      </div>
    );
  const skip = t.skip;
  if (skip?.type === 'skip-discussion')
    return (
      <button
        className="avl-commit"
        disabled={locked}
        onClick={() => submit(skip)}
      >
        跳过 <Seal t={t} id={skip.target} /> 发言
      </button>
    );
  if (self?.submitted)
    return (
      <strong>
        {g.phase === 'reveal' ? (
          <span className="avl-confirmed">
            <Seen done />
            等其他人
          </span>
        ) : g.phase === 'quest' ? (
          '已交牌，等队友'
        ) : (
          '已投票，等揭晓'
        )}
      </strong>
    );
  if (p.finished)
    return (
      <strong>
        {me
          ? g.winners.includes(me)
            ? '你获胜了'
            : '你落败了'
          : g.winners.length + ' 人获胜'}
      </strong>
    );
  if (g.phase === 'quest') return <strong>等待队员交牌</strong>;
  if (g.phase === 'discussion')
    return (
      <strong>
        {g.discussion?.skipped.includes(me!)
          ? '已跳过'
          : g.discussion?.completed.includes(me!)
            ? '你已发言'
            : '等待发言'}
      </strong>
    );
  if (g.phase === 'assassinate') return <strong>等待刺客指认</strong>;
  return <strong>等待队长提名</strong>;
}
function Dock(play: Play) {
  const { t, f, picks } = play;
  const { g } = t;
  if (f.host)
    return (
      <footer className="avl-base" style={{ height: f.foot }}>
        <span>{play.mixing ? '任务牌已集齐' : <Account t={t} />}</span>
        {t.skip || play.p.finished ? (
          <Command {...play} />
        ) : (
          <b>
            {g.phase === 'assassinate' ? (
              '刺中梅林则邪恶胜'
            ) : g.phase === 'team' && g.rejectedTeams === 4 ? (
              '再否决一队，邪恶胜'
            ) : g.phase === 'discussion' ? (
              <>
                队长 <Seal t={t} id={g.leader} />
              </>
            ) : (
              <Limit n={t.needed} />
            )}
          </b>
        )}
      </footer>
    );
  const aim =
    g.phase === 'assassinate' ? (
      '刺中梅林则邪恶胜'
    ) : g.phase === 'vote' ? (
      '至少 ' + t.passing + ' 票赞成'
    ) : g.phase === 'reveal' ? (
      '亚瑟 ' + (g.seatOrder.length - g.evilCount) + ' 邪恶 ' + g.evilCount
    ) : g.phase === 'ended' ? (
      g.winner === 'good' ? (
        '梅林幸存'
      ) : (
        '邪恶获胜'
      )
    ) : (
      <Limit n={t.needed} />
    );
  return (
    <aside className="avl-dock" style={{ width: f.panel }}>
      <div className="avl-task" style={{ height: f.rail }}>
        <b>
          {play.p.finished ? (
            '最终裁决'
          ) : (
            <>
              任务 <Mission n={g.questNumber} />{' '}
              <TableValue kind="people">{t.size}</TableValue>
            </>
          )}
        </b>
        <span>{aim}</span>
      </div>
      <div className="avl-choices" style={{ minHeight: f.control }}>
        {t.selecting && (
          <span>
            {picks.length ? (
              <>
                {t.targets.length ? '目标' : '预选'}{' '}
                <Company t={t} ids={picks} />
              </>
            ) : (
              '点选骑士'
            )}
          </span>
        )}
        {!t.selecting && g.phase === 'vote' && t.actions.length > 0 && (
          <span>
            {g.rejectedTeams === 4 ? '再否决，邪恶胜' : '投票后不能改'}
          </span>
        )}
        <Command {...play} />
      </div>
    </aside>
  );
}
function Banner({ t, f, mixing }: Play) {
  const { g } = t;
  const group =
    g.team.length && ['discussion', 'vote', 'quest'].includes(g.phase) ? (
      <>
        出征 <Company t={t} ids={g.team} />
      </>
    ) : (
      ''
    );
  const message =
    (!f.host && mixing ? '混牌中' : null) ||
    group ||
    (!f.host && g.phase !== 'reveal' ? (
      g.phase === 'team' && !t.last && t.selecting ? (
        '再点可撤下'
      ) : (
        <Account t={t} />
      )
    ) : (
      ''
    ));
  return (
    <div
      className="avl-banner"
      data-stack={f.width < 614}
      role="status"
      style={{ top: f.route, width: f.width, height: f.bar }}
    >
      {f.host && (
        <span>
          任务 <Mission n={g.questNumber} /> 第{' '}
          <i className="avl-group">{g.proposalNumber}</i> 队
        </span>
      )}
      <b>
        <Headline t={t} />
      </b>
      {message && <span>{message}</span>}
    </div>
  );
}
export default function RoundTable(p: TableProps) {
  const { view } = p;
  const t = council(view, p.avatarFor);
  const { scope, g } = t;
  const [open, turn] = useState<{ page: Page; key: string }>();
  const [draft, write] = useState<{ scope: string; seats: string[] }>();
  const [hover, aim] = useState('');
  const [sending, setSending] = useState(false);
  const [error, fail] = useState('');
  const busy = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const [size, resize] = useState<[number, number]>([0, 0]);
  const close = useCallback(() => turn(undefined), []);
  // A public record follows the session. Private panels still expire on
  // every change of decision, reconnect, identity or branch.
  const readingKey = (page: Page) =>
    JSON.stringify([page === 'record' ? t.instance : scope, p.resync]);
  const locked = p.locked || view.paused || sending;
  const page =
    open && open.key === readingKey(open.page) && !locked
      ? open.page
      : undefined;
  const show = (page: Page) => {
    if (!locked) turn({ page, key: readingKey(page) });
  };
  const picks = draft?.scope === scope && t.selecting ? draft.seats : none;
  const submit = async (a: Action) => {
    if (locked || busy.current) return;
    busy.current = true;
    close();
    setSending(true);
    fail('');
    try {
      const saved = await p.act(a);
      if (saved) {
        write(undefined);
        aim('');
      } else fail(scope);
    } catch {
      fail(scope);
    } finally {
      busy.current = false;
      setSending(false);
    }
  };
  useLayoutEffect(() => {
    const root = box.current!;
    const measure = () => {
      const w = root.clientWidth,
        h = root.clientHeight;
      if (w && h)
        resize((prev) => (prev[0] === w && prev[1] === h ? prev : [w, h]));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    measure();
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (open && !page) close();
  }, [open, page, close]);
  useLayoutEffect(() => {
    aim('');
  }, [scope]);
  const select = (id: string) => {
    if (!locked && !page) write({ scope, seats: t.pick(id, picks) });
  };
  const host = !t.self;
  const f = useMemo(
    () =>
      geometry(
        Math.max(1, size[0]),
        Math.max(1, size[1]),
        host,
        g.seatOrder.length,
      ),
    [size, host, g.seatOrder.length],
  );
  const cue = useSaved(t, p, !!page || !!picks.length);
  const scene = useMemo(() => {
    const {
      seatOrder,
      leader,
      team,
      phase,
      winners,
      submittedSeats,
      quests,
      questNumber,
      assassinationTarget,
    } = g;
    return {
      f,
      g: {
        seatOrder,
        leader,
        team,
        phase,
        winners,
        submittedSeats,
        quests,
        questNumber,
        assassinationTarget,
      },
      hover,
      picked: picks,
      actor: t.actor,
      cue,
    };
  }, [g, f, picks, t.actor, hover, cue]);
  const [shown, revealed] = useState<number>();
  useLayoutEffect(() => {
    if (!cue?.mission) return;
    const timer = window.setTimeout(() => revealed(cue.at), 707);
    return () => clearTimeout(timer);
  }, [cue]);
  const mixing = !!cue?.mission && shown !== cue.at;
  const play = { t, p, f, picks, locked, submit, select, aim, show, mixing };
  return (
    <main
      className="avl"
      data-host={host}
      data-quest-motion={cue?.mission?.number}
      data-still={p.reducedMotion}
      data-phase={g.phase}
    >
      <Top {...play} />
      <div
        className="avl-hall"
        data-light={p.light}
        data-event={cue?.kind}
        ref={box}
      >
        {size[0] > 0 && (
          <>
            <Court scene={scene} light={p.light} />
            <Route {...play} />
            <Banner {...play} />
            {g.seatOrder.map((id) => (
              <Knight id={id} key={id} play={play} />
            ))}
            <Dock {...play} />
            {cue && <Ceremony key={cue.mark.serial} cue={cue} t={t} f={f} />}
            {cue && (
              <div
                className="avl-flash"
                key={cue.at}
                data-kind={cue.kind}
                aria-hidden
              />
            )}
          </>
        )}
        {(sending || error === scope) && (
          <div className="avl-save" role="status">
            {sending ? '正在保存…' : '未保存，请重新提交'}
          </div>
        )}
      </div>
      {page && (page === 'record' || t.self) && (
        <Ledger page={page} close={close} t={t} submit={submit} />
      )}
    </main>
  );
}
