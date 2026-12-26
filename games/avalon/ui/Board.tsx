import { useState, type CSSProperties } from 'react';
import {
  avatarFor,
  OverlayPanel,
  ScenePlane,
  type GameHost,
} from '@tablemax/web-host';
const ringCells = [
  [1, 1],
  [1, 2],
  [1, 3],
  [2, 3],
  [3, 3],
  [4, 3],
  [4, 2],
  [4, 1],
  [3, 1],
  [2, 1],
];
import { councilCell } from './council-layout';
import { TeamRibbons } from './TeamRibbons';
import type { AvalonView, ProposalResult } from '../types';
import { Crown, Relic, BallotMark } from './Relic';
import { RoleCard } from './RoleCard';
import { Armorial, Pennant, PublicTally } from './Heraldry';

type Seats = NonNullable<GameHost['view']>['seats'];
const coordinates = [
  [15, 27],
  [50, 13],
  [85, 27],
  [85, 74],
  [50, 89],
  [15, 74],
];

export function QuestTrack({
  game,
  names,
}: {
  game: AvalonView;
  names: Record<string, string>;
}) {
  const [review, setReview] = useState<number>();
  const completed = game.quests.find((quest) => quest.questNumber === review);
  return (
    <section className="av-quest-track" aria-label="五次远征任务">
      {game.questSizes.map((size, index) => {
        const result = game.quests.find(
          (quest) => quest.questNumber === index + 1,
        );
        const current =
          game.questNumber === index + 1 && game.phase !== 'ended';
        return (
          <article
            className={`av-quest-token${current ? ' av-quest-token--current' : ''}${result ? (result.succeeded ? ' av-quest-token--success' : ' av-quest-token--fail') : ''}`}
            key={index}
            aria-current={current ? 'step' : undefined}
            aria-label={`第${index + 1}次任务，${size}人${result ? (result.succeeded ? '，成功' : `，失败，${result.failCount}张失败牌`) : current ? '，当前任务' : '，待进行'}`}
          >
            <Pennant number={index + 1} />
            <strong>
              {result ? (result.succeeded ? '成功' : '失败') : `${size} 人`}
            </strong>
            {game.questFailThresholds[index] === 2 && (
              <span className="av-quest-card-count">双失败</span>
            )}
            {result && (
              <>
                <span className="av-quest-card-count">
                  失败牌 {result.failCount}
                </span>
                <button
                  type="button"
                  className="av-quest-review"
                  aria-haspopup="dialog"
                  aria-label={`回看第 ${index + 1} 次任务，${result.succeeded ? '成功' : '失败'}，${result.failCount} 张失败牌`}
                  onClick={() => setReview(index + 1)}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M2 10a8 8 0 1 0 2-5L2 7m0-5v5h5m3-1v5l3 2" />
                  </svg>
                </button>
              </>
            )}
          </article>
        );
      })}
      {completed && (
        <OverlayPanel
          title={`第 ${completed.questNumber} 次远征`}
          close={() => setReview(undefined)}
          className="av-overlay av-review"
        >
          <div className="av-panel">
            <div className="av-outcome">
              <Relic kind={completed.succeeded ? 'grail' : 'raven'} />
              <strong>{completed.succeeded ? '任务成功' : '任务失败'}</strong>
              <span>
                匿名失败牌 {completed.failCount} / {completed.team.length}
              </span>
            </div>
            {game.questFailThresholds[completed.questNumber - 1] === 2 && (
              <p>本次任务需要至少两张失败牌才会失败。</p>
            )}
            {game.history
              .filter((item) => item.questNumber === completed.questNumber)
              .map((proposal) => (
                <BallotResult
                  key={proposal.proposalNumber}
                  proposal={proposal}
                  names={names}
                />
              ))}
          </div>
        </OverlayPanel>
      )}
    </section>
  );
}

export function RejectionTrack({ count }: { count: number }) {
  return (
    <div
      className="av-rejections"
      aria-label={`连续否决 ${count} 次，五次否决邪恶获胜`}
    >
      <span>
        <span className="av-long-label">连续</span>否决
      </span>
      <div className="av-rejection-seals">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className={index < count ? 'av-rejected-seal' : ''}>
            {index + 1}
          </span>
        ))}
      </div>
    </div>
  );
}

function SeatPortrait({ id, index }: { id: string; index: number }) {
  const src = avatarFor(id);
  const [missing, setMissing] = useState<string>();
  return missing === src ? (
    <span className="av-portrait-fallback" aria-hidden="true">
      {index + 1}
    </span>
  ) : (
    <img src={src} alt="" draggable={false} onError={() => setMissing(src)} />
  );
}

function TableInlay() {
  return (
    <svg
      className="av-table-inlay"
      viewBox="-160 -160 320 320"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <circle r="154" strokeWidth="2" />
      <circle r="148" strokeDasharray="2 5" />
      <circle r="123" />
      <circle r="112" strokeWidth="1.5" />
      {Array.from({ length: 12 }, (_, index) => (
        <g key={index} transform={`rotate(${index * 30})`}>
          <path d="M0 -142C27 -126 30 -98 0 -75C-30 -98 -27 -126 0 -142ZM0 -118l5 9-5 9-5-9Z" />
          <path d="M-33 -129Q0 -91 33 -129M0 -99V-52" />
        </g>
      ))}
    </svg>
  );
}

function seatStatus(
  game: AvalonView,
  id: string,
  member: boolean,
  ballot: ProposalResult['votes'][string] | null | undefined,
) {
  if (game.discussion?.current === id) return '正在发言';
  if (member && game.phase === 'team' && game.self?.seatId === game.leader)
    return '待提名';
  if (game.phase === 'assassinate') {
    if (member && game.self?.seatId === game.assassin) return '刺杀目标';
    if (game.assassin === id) return '刺客';
  }
  if (game.submittedSeats.includes(id)) return '已提交';
  if (game.phase === 'quest' && game.team.includes(id)) return '待封存';
  if (ballot) return ballot === 'approve' ? '赞成' : '反对';
  if (game.leader === id) return '队长';
  if (member) return '远征队员';
  if (game.phase === 'vote') return '待表决';
  if (game.phase === 'reveal') return '待宣誓';
  return '';
}

export function Council({
  game,
  seats,
  selected,
  selectable,
  toggle,
  compact = false,
}: {
  game: AvalonView;
  seats: Seats;
  selected: string[];
  selectable: string[];
  toggle(id: string): void;
  compact?: boolean;
}) {
  const proposal = game.history.at(-1);
  const showBallots = proposal?.proposalNumber === game.proposalNumber;
  return (
    <section
      className={`av-council${compact ? ' av-council--compact' : ''}${game.seatOrder.length > 6 ? ' av-council--expanded' : ''}`}
      data-seat-count={game.seatOrder.length}
      aria-label="圆桌议会"
    >
      <div className="av-table-wood" />
      <div className="av-table-engraving">
        <TableInlay />
        <ScenePlane width={720} height={400} className="av-rose-glass">
          <g
            transform="translate(360 200)"
            fill="none"
            stroke="currentColor"
            opacity=".24"
          >
            {[118, 126, 154].map((r) => (
              <circle key={r} r={r} strokeWidth={r === 126 ? 3 : 1} />
            ))}
            {Array.from({ length: 16 }, (_, i) => (
              <g key={i} transform={'rotate(' + i * 22.5 + ')'}>
                <path
                  d="M0 -68Q-29-100 0-151Q29-100 0-68Z"
                  fill={i % 2 ? '#c28b3d29' : '#0e776a73'}
                />
                <path d="M0 -125 6 -135 0 -145 -6 -135Z" fill="#ffdf86" />
                <path d="M-4 -155 0 -168 4 -155" />
              </g>
            ))}
          </g>
        </ScenePlane>
      </div>
      {game.team.length > 0 &&
        ['discussion', 'vote', 'quest'].includes(game.phase) && (
          <TeamRibbons seats={game.team} />
        )}
      <div className="av-council-center">
        <span className="av-table-sigil" aria-hidden="true">
          <Crown />
        </span>
        <strong>
          {game.phase === 'reveal'
            ? '宣誓入席'
            : game.phase === 'assassinate'
              ? '最后的刺杀'
              : `第 ${game.questNumber} 次远征`}
        </strong>
        <span>
          {game.phase === 'quest'
            ? '任务牌秘密提交'
            : game.phase === 'vote'
              ? `至少 ${Math.floor(game.seatOrder.length / 2) + 1} 票赞成`
              : game.phase === 'assassinate'
                ? '邪恶势力公开商议'
                : game.phase === 'reveal'
                  ? '各自查看身份'
                  : `队伍需要 ${game.questSizes[game.questNumber - 1]} 人`}
        </span>
        <PublicTally game={game} />
      </div>
      <div className="av-council-seats">
        {game.seatOrder.map((id, index) => {
          const seat = seats.find((entry) => entry.id === id);
          const choice = selectable.includes(id);
          const member = selected.includes(id);
          const draft =
            member &&
            game.phase === 'team' &&
            game.self?.seatId === game.leader;
          const target =
            member &&
            game.phase === 'assassinate' &&
            game.self?.seatId === game.assassin;
          const mine = game.self?.seatId === id;
          const leader = game.leader === id;
          const submitted = game.submittedSeats.includes(id);
          const ballot = showBallots ? proposal?.votes[id] : null;
          const status = seatStatus(game, id, member, ballot);
          const seatName = seat?.name ?? `座位 ${index + 1}`;
          const description = [
            `第 ${index + 1} 席`,
            seatName,
            mine ? '我' : '',
            leader && status !== '队长' ? '队长' : '',
            member && !target ? '已选入队伍' : '',
            status,
          ]
            .filter(Boolean)
            .join('，');
          const cell = councilCell(game.seatOrder.length, index);
          const coordinate =
            game.seatOrder.length === 5
              ? [
                  [15, 26],
                  [50, 13],
                  [85, 26],
                  [76, 78],
                  [24, 78],
                ][index]!
              : (coordinates[index] ?? [50, 50]);
          return (
            <button
              type="button"
              key={id}
              className={`av-seat${leader ? ' av-seat--leader' : ''}${member ? ' av-seat--selected' : ''}${submitted ? ' av-seat--submitted' : ''}`}
              data-seat-id={id}
              data-av-seat={id}
              data-selected={member}
              data-submitted={submitted}
              data-self={mine || undefined}
              data-draft={draft || undefined}
              data-target={target || undefined}
              data-feedback-target={
                game.latest?.targets.includes(id) || game.latest?.actor === id
              }
              style={
                {
                  '--seat-x': `${coordinate[0]}%`,
                  '--seat-y': `${coordinate[1]}%`,
                  '--av-place': cell
                    ? [
                        cell.row,
                        cell.column,
                        'span 1',
                        'span ' + cell.span,
                      ].join(' / ')
                    : undefined,
                  '--av-row': ringCells[index]?.[0],
                  '--av-column': ringCells[index]?.[1],
                } as CSSProperties
              }
              disabled={!choice}
              aria-pressed={choice ? member : undefined}
              aria-label={description}
              title={description}
              data-speaking={game.discussion?.current === id}
              onClick={() => toggle(id)}
            >
              <span className="av-seat-portrait">
                <Armorial />
                <SeatPortrait id={seat?.avatarId ?? 'avatar-1'} index={index} />
                <span className="av-seat-index" aria-hidden="true">
                  {mine ? '我' : index + 1}
                </span>
                {leader && (
                  <span className="av-leader-crown">
                    <Crown />
                  </span>
                )}
                {member && (
                  <span className="av-team-seal" aria-hidden="true">
                    {target ? (
                      '✕'
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        focusable="false"
                      >
                        <path
                          d="m4 5 8-3 8 3v6q-1 7-8 11-7-4-8-11Zm7 1v6H7l5 6 5-6h-4V6Z"
                          fillRule="evenodd"
                        />
                      </svg>
                    )}
                  </span>
                )}
                {ballot && (
                  <span
                    className={`av-ballot-badge av-ballot-badge--${ballot}`}
                    title={ballot === 'approve' ? '组队票赞成' : '组队票反对'}
                  >
                    <BallotMark approve={ballot === 'approve'} />
                  </span>
                )}
              </span>
              <strong>{seatName}</strong>
              {status && <span className="av-seat-status">{status}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function BallotResult({
  proposal,
  names,
}: {
  proposal: ProposalResult;
  names: Record<string, string>;
}) {
  return (
    <article
      className={`av-ballot-result av-ballot-result--${proposal.approved ? 'approved' : 'rejected'}`}
    >
      <h3 className="av-semantic-groups">
        <span>第 {proposal.questNumber} 次任务</span>
        <span>提案 {proposal.proposalNumber}</span>
      </h3>
      <p>
        <strong>{names[proposal.leader]}</strong>提名{' '}
        {proposal.team.map((id) => names[id]).join('、')}
      </p>
      <div className="av-public-ballots">
        {Object.entries(proposal.votes).map(([id, vote]) => (
          <span
            className={`av-public-ballot av-public-ballot--${vote}`}
            key={id}
          >
            <BallotMark approve={vote === 'approve'} />
            <strong>{names[id]}</strong>
            <span>{vote === 'approve' ? '赞成' : '反对'}</span>
          </span>
        ))}
      </div>
      <strong className="av-ballot-verdict">
        {proposal.approved ? '队伍通过' : '队伍否决'}
      </strong>
    </article>
  );
}

export function FinalResult({
  game,
  names,
}: {
  game: AvalonView;
  names: Record<string, string>;
}) {
  const reasons = {
    'three-failures': '三次任务失败',
    'five-rejections': '连续五支队伍遭到否决',
    'merlin-assassinated': '梅林被刺客识破',
    'merlin-survived': '梅林躲过了最后一剑',
  };
  return (
    <section className={`av-final av-final--${game.winner}`}>
      <div className="av-final-heading">
        <Relic kind={game.winner === 'good' ? 'grail' : 'raven'} />
        <div>
          <h1>{game.winner === 'good' ? '忠诚阵营获胜' : '邪恶阵营获胜'}</h1>
          <p>{game.winReason && reasons[game.winReason]}</p>
        </div>
      </div>
      {game.assassinationTarget && (
        <p className="av-assassination-result">
          {names[game.assassin ?? '']}的最后一剑指向了
          <strong>{names[game.assassinationTarget]}</strong>
        </p>
      )}
      <div className="av-revealed-roles">
        {game.seatOrder.map((id) => {
          const role = game.revealedRoles?.[id];
          return (
            role && (
              <article
                key={id}
                className={game.winners.includes(id) ? 'av-winner' : ''}
              >
                <RoleCard role={role} compact />
                <strong>{names[id]}</strong>
                {game.winners.includes(id) && <span>获胜</span>}
              </article>
            )
          );
        })}
      </div>
    </section>
  );
}
