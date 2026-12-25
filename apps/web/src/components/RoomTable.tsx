import { ScenePlane } from '@tablemax/web-host';
import type { RoomView } from '@tablemax/protocol';
import { avatarFor } from '../assets/avatars';
import './room-table.css';

import { botDifficultyNames } from '../content/bot-difficulty';

interface RoomTableProps {
  seats: RoomView['seats'];
  capacity: number;
  selfId: string | null;
  lobby: boolean;
  status: string;
  everyoneReady: boolean;
  showReadySummary?: boolean;
  removableIds?: string[];
  removalLocked?: boolean;
  removeSeat?(id: string): void;
}

export function RoomTable({
  seats,
  capacity,
  selfId,
  lobby,
  status,
  everyoneReady,
  showReadySummary = true,
  removableIds = [],
  removalLocked = false,
  removeSeat,
}: RoomTableProps) {
  const visibleCapacity = Math.max(Math.min(12, capacity), seats.length);
  const expanded = visibleCapacity > 6;
  const waiting = lobby ? seats.filter((seat) => !seat.ready) : [];
  const seatElements = Array.from({ length: visibleCapacity }, (_, index) => {
    const seat = seats[index];
    const isSelf = Boolean(seat && seat.id === selfId);
    return (
      <article
        className={`room-table__seat room-table__seat--${index + 1} ${seat ? 'room-table__seat--occupied' : 'room-table__seat--empty'} ${isSelf ? 'room-table__seat--self' : ''}`}
        key={`position-${index}`}
        data-seat-id={seat?.id}
        data-position={index + 1}
        data-self={isSelf}
        data-waiting={lobby && seat && !seat.ready ? true : undefined}
        aria-label={
          seat
            ? `${index + 1} 号位，${seat.name}${isSelf ? '，你' : ''}，${seat.controller === 'bot' ? `${botDifficultyNames[seat.botDifficulty ?? 'default']}人机` : '真人玩家'}，${lobby ? (seat.ready ? '已准备' : '未准备') : '已入座'}`
            : `${index + 1} 号空座`
        }
      >
        <span className="room-table__seat-number">{index + 1}</span>
        {seat ? (
          <>
            {removeSeat && removableIds.includes(seat.id) && (
              <button
                type="button"
                className="room-table__remove"
                aria-label={`移除${seat.controller === 'bot' ? '人机' : '离线玩家'}${seat.name}`}
                title="移除座位"
                disabled={removalLocked}
                onClick={() => removeSeat(seat.id)}
              >
                ×
              </button>
            )}
            <img
              className="room-table__avatar"
              src={avatarFor(seat.avatarId)}
              alt=""
            />
            <h3 className="room-table__name" title={seat.name}>
              {seat.name}
            </h3>
            <div className="room-table__identity">
              {isSelf && <span className="room-table__self">你</span>}
              {seat.controller === 'bot' ? (
                <span
                  className={`room-table__difficulty room-table__difficulty--${seat.botDifficulty ?? 'default'}`}
                >
                  {botDifficultyNames[seat.botDifficulty ?? 'default']}人机
                </span>
              ) : (
                <>
                  {expanded && <span>真人</span>}
                  <span
                    className={
                      seat.online ? 'room-table__online' : 'room-table__offline'
                    }
                  >
                    {seat.online ? '在线' : '离线'}
                  </span>
                </>
              )}
            </div>
            <span
              className={`room-table__ready ${seat.ready && lobby ? 'room-table__ready--yes' : ''}`}
            >
              {lobby && seat.ready && (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="m3 8 3 3 7-7"
                    stroke="currentColor"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
              {lobby ? (seat.ready ? '已准备' : '未准备') : '已入座'}
            </span>
          </>
        ) : (
          <>
            <div className="room-table__empty-avatar" aria-hidden="true">
              <span />
            </div>
            <h3>空座</h3>
          </>
        )}
      </article>
    );
  });
  return (
    <div
      className={`room-table${expanded ? ' room-table--expanded' : ''}`}
      data-capacity={visibleCapacity}
      data-layout={expanded ? 'grid' : 'table'}
      role="group"
      aria-label="牌桌座位"
    >
      <div className="room-table__floor" aria-hidden="true" />
      <div className="room-table__felt">
        {import.meta.env?.MODE === 'scene-trial' && !expanded && (
          <ScenePlane width={730} height={395} className="box-world-engraving">
            <g fill="none" stroke="currentColor" strokeWidth="1.4">
              <ellipse cx="365" cy="197.5" rx="343" ry="137" opacity=".29" />
              <ellipse
                cx="365"
                cy="197.5"
                rx="325"
                ry="123"
                strokeDasharray="2 6"
              />
              {[1, -1].map((sign) => (
                <g
                  key={sign}
                  transform={
                    sign === 1 ? undefined : 'translate(730 0) scale(-1 1)'
                  }
                >
                  <path d="M54 198H239Q257 197 257 188Q257 177 244 181Q238 184 245 188" />
                  <path d="M106 203H223Q255 203 262 212" />
                  <path d="M47 198 59 190 71 198 59 206Z" fill="currentColor" />
                  <circle cx="268" cy="198" r="3" fill="currentColor" />
                </g>
              ))}
            </g>
          </ScenePlane>
        )}

        <span className="room-table__logo" aria-hidden="true">
          T
        </span>
        {(!lobby || !everyoneReady || showReadySummary) && (
          <strong>
            {seats.length === 0
              ? '朋友们，请入座'
              : lobby
                ? everyoneReady
                  ? '准备就绪'
                  : waiting.length === 1
                    ? `等待 ${seats.indexOf(waiting[0]!) + 1} 号位准备`
                    : `等待 ${waiting.length} 人准备`
                : status}
          </strong>
        )}
        <span className="room-table__table-label">
          {expanded
            ? `已入座 ${seats.length} / ${visibleCapacity} 人`
            : 'TableMax · 聚会牌桌'}
        </span>
        <div className="room-table__cards" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="room-table__seats">{seatElements}</div>
    </div>
  );
}
