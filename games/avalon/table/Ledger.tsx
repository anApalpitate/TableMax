import { useLayoutEffect, useRef, useState } from 'react';
import type { Action, Role } from '../types';
import { ROLE_NAMES, configuredRoles } from '../config';
import { Account, Seal, Mission as MissionMark, Votes, Limit } from './Notices';
import { alignment, type Council } from './council';
import roles from '../../../assets/games/avalon/roles.webp?url';
import mordred from '../../../assets/games/avalon/mordred.webp?url';
import oberon from '../../../assets/games/avalon/oberon.webp?url';

export type Page = 'identity' | 'mission' | 'record';
type Props = {
  t: Council;
  page: Page;
  close: () => void;
  submit: (action: Action) => void;
};

export function Portrait({ role }: { role: Role }) {
  const i = [
    'merlin',
    'percival',
    'servant',
    'morgana',
    'assassin',
    'minion',
  ].indexOf(role);
  const src = role === 'oberon' ? oberon : role === 'mordred' ? mordred : roles;
  return (
    <span
      className="avl-portrait"
      aria-hidden
      style={{
        backgroundImage: 'url(' + src + ')',
        backgroundSize: i < 0 ? 'cover' : '200% 300%',
        backgroundPosition:
          i < 0
            ? 'center'
            : (i % 2) * 100 + '% ' + Math.floor(i / 2) * 50 + '%',
      }}
    />
  );
}
// A seat portrait is public. The caller selects which seats the current
// viewer may link to a role; a public ledger never infers hidden roles.
function Person({ t, id }: { t: Council; id: string }) {
  return (
    <span className="avl-person">
      <Seal t={t} id={id} />
      <span data-player-name>{t.seat(id).name}</span>
    </span>
  );
}
function People({ t, ids }: { t: Council; ids: readonly string[] }) {
  return ids.length ? (
    <span className="avl-people">
      {ids.map((id) => (
        <Person key={id} t={t} id={id} />
      ))}
    </span>
  ) : (
    <>无</>
  );
}
function Identity({ t, submit, close }: Props) {
  const self = t.self!;
  const know = self.knowledge;
  const ack = t.actions.find((a) => a.type === 'acknowledge');
  const special = configuredRoles(t.g.seatOrder.length);
  const note = know.merlinCandidates.length
    ? '梅林与莫甘娜不分先后'
    : know.evilSeats.length
      ? self.role === 'merlin'
        ? '你看到的邪恶席位'
        : '与你互认的邪恶同伴'
      : '你没有其他席位的身份线索';
  return (
    <div className="avl-secret">
      <Portrait role={self.role} />
      <article>
        <h2>
          {ROLE_NAMES[self.role]} <small>{alignment(self.role)}阵营</small>
        </h2>
        <p>{note}</p>
        {!!know.merlinCandidates.length && (
          <strong>
            <People t={t} ids={know.merlinCandidates} />
          </strong>
        )}
        {!!know.evilSeats.length && (
          <strong>
            <People t={t} ids={know.evilSeats} />
          </strong>
        )}
        {self.role === 'merlin' && special.includes('mordred') && (
          <p>
            莫德雷德对你隐身。
            {special.includes('oberon') ? '你能看见奥伯伦。' : ''}
          </p>
        )}
        {self.role === 'oberon' && <p>其他邪恶也看不到你。梅林能看见你。</p>}
        {self.alignment === 'evil' &&
          self.role !== 'oberon' &&
          special.includes('oberon') && <p>你和奥伯伦互不认识。</p>}
        {self.role === 'assassin' && <p>任务成功三次后，找出梅林就能获胜。</p>}
        {self.vote && (
          <p>你的表决已密封 {self.vote === 'approve' ? '赞成' : '反对'}</p>
        )}
        {self.questCard && (
          <p>
            你的任务牌已密封 {self.questCard === 'success' ? '成功' : '失败'}
          </p>
        )}
        <button
          className="avl-commit"
          onClick={() => (ack ? submit(ack) : close())}
        >
          {ack ? '收起并确认身份' : '收起身份'}
        </button>
      </article>
    </div>
  );
}
function Mission({ t, submit }: Props) {
  const cards = t.actions.filter((a) => a.type === 'quest-card');
  const canFail = cards.some((a) => a.card === 'fail');
  return (
    <div className="avl-mission">
      <h2>
        第 {t.g.questNumber} 次任务{' '}
        <bdi data-table-cue="limit">{t.needed} 张失败牌</bdi>才失败
      </h2>
      <p>
        {canFail ? '你可以掩护或破坏这次远征。' : '你只能交成功牌。'}
        交牌后不能改。大家只能看到失败牌的总张数。
      </p>
      <div>
        {cards.map((a) => (
          <button key={a.card} data-card={a.card} onClick={() => submit(a)}>
            <span aria-hidden />
            {a.card === 'success' ? '密交成功' : '密交失败'}
          </button>
        ))}
      </div>
    </div>
  );
}

function Attendance({ t }: { t: Council }) {
  const { g } = t;
  const rolesInPlay = configuredRoles(g.seatOrder.length);
  return (
    <article className="avl-record">
      <p>
        本局
        {(['亚瑟', '莫德雷德'] as const).map((a) => {
          const party = rolesInPlay.filter((r) => alignment(r) === a);
          return (
            <span key={a}>
              {' '}
              <bdi data-table-cue="value">
                {a} {party.length} 人
              </bdi>{' '}
              {[...new Set(party)]
                .map(
                  (r) =>
                    ROLE_NAMES[r] +
                    (r === 'servant'
                      ? ' × ' + party.filter((v) => v === r).length
                      : ''),
                )
                .join('、')}
            </span>
          );
        })}
      </p>
      <h3>圆桌席位</h3>
      <ol className="avl-seats-book">
        {g.seatOrder.map((id) => {
          const s = t.seat(id),
            role = g.revealedRoles?.[id];
          return (
            <li key={id}>
              {role && <Portrait role={role} />}
              <div>
                <b>
                  <Person t={t} id={id} />
                </b>
                <span className="avl-presence">
                  {s.controller === 'bot'
                    ? '电脑'
                    : s.online
                      ? '真人'
                      : '真人离线'}
                </span>
                {role && (
                  <p>
                    {ROLE_NAMES[role]} {alignment(role)}
                    {g.winners.includes(id) ? ' 获胜' : ''}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {!!g.discussion && (
        <>
          <h3>本轮发言顺序</h3>
          <p>
            {g.discussion.order.map((id, i) => (
              <span key={id} className="avl-speaker">
                {i > 0 && ' → '}
                <Person t={t} id={id} />
                {g.discussion!.skipped.includes(id)
                  ? '（跳过）'
                  : g.discussion!.completed.includes(id)
                    ? '（完成）'
                    : g.discussion!.current === id
                      ? '（发言中）'
                      : ''}
              </span>
            ))}
          </p>
        </>
      )}
    </article>
  );
}

function History({ t }: { t: Council }) {
  const { g, last } = t;
  const comparing = last && (g.phase === 'discussion' || g.phase === 'vote');
  return (
    <article className="avl-record">
      <h2>
        {g.winner ? (
          <Account t={t} />
        ) : (
          '第 ' +
          g.questNumber +
          ' 次任务 · 连续否决 ' +
          g.rejectedTeams +
          ' 队'
        )}
      </h2>
      <ol className="avl-route-book">
        {g.questSizes.map((n, i) => {
          const q = g.quests[i];
          return (
            <li
              key={i}
              data-current={!g.winner && g.questNumber === i + 1}
              data-result={q ? (q.succeeded ? 'success' : 'fail') : undefined}
            >
              <b>
                <MissionMark n={i + 1} /> {n}人
              </b>
              <span>
                {q ? (
                  (q.succeeded ? '成功' : '失败') + ' · ' + q.failCount + '张'
                ) : (
                  <Limit n={g.questFailThresholds[i]!} />
                )}
              </span>
            </li>
          );
        })}
      </ol>
      {g.team.length > 0 &&
        g.phase !== 'ended' &&
        g.phase !== 'assassinate' && (
          <>
            <p>
              本队 <People t={t} ids={g.team} />
            </p>
            {comparing && last && (
              <section className="avl-difference">
                <b>
                  对照第 {last.proposalNumber} 队 · 上次公开表决{' '}
                  <Votes q={last} />
                </b>
                <p>
                  新加入{' '}
                  <People
                    t={t}
                    ids={g.team.filter((id) => !last.team.includes(id))}
                  />
                </p>
                <p>
                  本次未入队{' '}
                  <People
                    t={t}
                    ids={last.team.filter((id) => !g.team.includes(id))}
                  />
                </p>
              </section>
            )}
          </>
        )}
      <h3>公开决议</h3>
      {!g.history.length && (
        <p>全员投票后可查每席赞成或反对。任务牌只公开失败张数。</p>
      )}
      {[...g.history].reverse().map((q) => {
        const quest = g.quests.find(
          (m) => m.proposalNumber === q.proposalNumber,
        );
        const seats = (yes: boolean) => (
          <People
            t={t}
            ids={g.seatOrder.filter(
              (id) => (q.votes[id] === 'approve') === yes,
            )}
          />
        );
        return (
          <section
            className="avl-decree"
            data-approved={q.approved}
            key={q.proposalNumber}
          >
            <b>
              <span>
                任务 <MissionMark n={q.questNumber} />
              </span>{' '}
              第 <i className="avl-group">{q.proposalNumber}</i> 队{' '}
              <em>{q.approved ? '通过' : '否决'}</em> <Votes q={q} />
            </b>
            <p>
              队长 <Person t={t} id={q.leader} /> 提名{' '}
              <People t={t} ids={q.team} />
            </p>
            <p className="avl-yea">
              <b>赞成</b> {seats(true)}
            </p>
            <p className="avl-nay">
              <b>反对</b> {seats(false)}
            </p>
            {quest && (
              <b>
                任务{quest.succeeded ? '成功' : '失败'} {quest.failCount}{' '}
                张失败牌
              </b>
            )}
          </section>
        );
      })}
    </article>
  );
}
export function Ledger(props: Props) {
  const { page, t, close } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const secret = page !== 'record';
  const [roster, showRoster] = useState(false);
  const [covered, cover] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    const dismiss = () => {
      el.close();
      close();
    };
    const hide = () => {
      if (document.hidden) dismiss();
    };
    const timer = secret ? window.setTimeout(dismiss, 25000) : undefined;
    const rotate = () => cover(true);
    if (secret) {
      window.addEventListener('blur', dismiss);
      window.screen.orientation?.addEventListener('change', rotate);
    }
    window.addEventListener('pagehide', dismiss);
    window.addEventListener('popstate', dismiss);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('blur', dismiss);
      window.screen.orientation?.removeEventListener('change', rotate);
      window.removeEventListener('pagehide', dismiss);
      window.removeEventListener('popstate', dismiss);
      document.removeEventListener('visibilitychange', hide);
      el.close();
    };
  }, [close, secret]);
  const title =
    page === 'record'
      ? '圆桌纪事'
      : page === 'mission'
        ? '密封任务牌'
        : '查看身份';
  return (
    <dialog
      ref={ref}
      className="avl-book"
      data-private={secret}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <header>
          <b>
            {secret ? (
              <>
                <Person t={t} id={t.me!} /> · 仅自己可见
              </>
            ) : (
              title
            )}
          </b>
          {!secret && (
            <div className="avl-chapters">
              <button aria-pressed={!roster} onClick={() => showRoster(false)}>
                任务表决
              </button>
              <button aria-pressed={roster} onClick={() => showRoster(true)}>
                席位发言
              </button>
            </div>
          )}
          {secret && (
            <button
              className="avl-shield"
              aria-pressed={covered}
              onClick={() => cover(!covered)}
            >
              {covered ? '继续查看' : '遮住'}
            </button>
          )}
          <button onClick={close} aria-label="关闭">
            关闭
          </button>
        </header>
        <div
          className="avl-paper"
          tabIndex={secret ? undefined : 0}
          key={roster ? 'seats' : page}
        >
          {secret && covered ? (
            <div className="avl-covered" role="status">
              <svg
                width="62"
                height="70"
                viewBox="0 0 60 68"
                aria-hidden="true"
              >
                <path
                  d="M30 3L56 14V32Q55 51 30 65Q5 51 4 32V14Z"
                  fill="#21494a"
                  stroke="#ffd475"
                  strokeWidth="3"
                />
                <path d="M30 10L47 19V32Q47 43 30 55Z" fill="#216969" />
                <path d="M30 19L40 32L30 45L20 32Z" fill="#ffda83" />
              </svg>
              已遮住
            </div>
          ) : page === 'record' ? (
            roster ? (
              <Attendance t={t} />
            ) : (
              <History t={t} />
            )
          ) : page === 'mission' ? (
            <Mission {...props} />
          ) : (
            <Identity {...props} />
          )}
        </div>
      </div>
    </dialog>
  );
}
