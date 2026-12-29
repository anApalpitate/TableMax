import type { CSSProperties } from 'react';
import type { Cue, Frame } from './stage';
import type { Council } from './council';
import { Seal } from './Notices';
import './ceremony.css';

function arc(
  sx: number,
  sy: number,
  x: number,
  y: number,
  d: number,
): CSSProperties {
  return {
    width: d,
    height: d,
    left: sx - d / 2,
    top: sy - d / 2,
    '--dest-x': x - sx + 'px',
    '--dest-y': y - sy + 'px',
  } as CSSProperties;
}

function Quest({
  mission,
  f,
}: {
  mission: NonNullable<Cue['mission']>;
  f: Frame;
}) {
  // One neutral starting point and identical backs. The reveal is a total,
  // never faces aligned to team members, arrival times or seat order.
  const x = f.host ? f.width / 2 : f.width + f.panel / 2;
  const y = f.host ? (f.route - (f.tight ? 27 : f.h * 0.075)) * 0.51 : f.center;
  const size = Math.min(
    f.host ? f.route * 0.43 : f.scale * 1.26,
    (f.host ? f.width : f.panel) * 0.3,
  );
  return (
    <div
      className="avl-pack"
      style={{ left: x, top: y, '--scroll-size': size + 'px' } as CSSProperties}
    >
      {Array.from({ length: mission.count }, (_, i) => {
        const k = i - (mission.count - 1) / 2;
        return (
          <i
            key={i}
            className="avl-back"
            style={
              {
                '--start': k * 0.53 * size + 'px',
                '--roll': ((i % 2 ? 1 : -1) * 0.64 + k * 0.24) * size + 'px',
                '--slant': k * 14 + 'deg',
                '--turn': (i % 2 ? -1 : 1) * 28 + k * 8 + 'deg',
              } as CSSProperties
            }
          >
            <svg viewBox="0 0 54 74" aria-hidden="true">
              <path
                d="M7 11L13 6H41L47 11V63L41 68H13L7 63Z"
                stroke="#fae3a0"
                strokeWidth="1.7"
                fill="none"
              />
              <path
                d="M27 10L43 37 27 64 11 37Z"
                fill="#6b2334"
                stroke="#eec468"
                strokeWidth="2"
              />
              <path
                d="M27 22L31 33 40 37 31 41 27 52 23 41 14 37 23 33Z"
                fill="#fff3b8"
              />
            </svg>
          </i>
        );
      })}
      <span className="avl-outcome" data-won={mission.succeeded}>
        <svg viewBox="0 0 60 64" width="40" height="42" fill="none">
          <path
            d="M30 2L56 10 54 36Q52 48 30 61Q8 48 6 36L4 10Z"
            fill="#14303d"
            stroke="#ffcd76"
            strokeWidth="4"
          />
          {mission.succeeded ? (
            <path
              fill="#ffd785"
              d="M17 15H43Q42 33 33 35V42L40 46V49H20V46L27 42V35Q18 33 17 15"
            />
          ) : (
            <path
              stroke="#ff926d"
              strokeWidth="6"
              strokeLinecap="round"
              d="M19 20L41 42M41 20L19 42"
            />
          )}
        </svg>
        <span>
          <b>任务{mission.succeeded ? '成功' : '失败'}</b>
          <span>
            失败牌 <strong>{mission.failures}</strong> / {mission.count}
          </span>
        </span>
      </span>
    </div>
  );
}

export function Ceremony({ cue, t, f }: { cue: Cue; t: Council; f: Frame }) {
  const { g } = t;
  const at = (id: string) => f.slots[g.seatOrder.indexOf(id)];
  const previous = at(cue.previous);
  const leader = at(g.leader);
  const pass =
    previous && leader && g.leader !== cue.previous && g.phase === 'team';
  const dispatch = cue.kind === 'approved' && g.phase === 'quest';
  const point = f.stations[g.questNumber - 1];
  const goal =
    f.host && point
      ? { x: point.x, y: Math.max(23, point.y - f.route * 0.37) }
      : { x: f.width + f.panel / 2, y: f.center };
  const d = Math.max(
    23,
    Math.min(
      f.host ? f.route * 0.245 : f.scale * 0.92,
      (f.host ? f.width * 0.29 : f.panel * 0.85) / g.team.length,
    ),
  );
  return (
    <div className="avl-ceremony" data-event={cue.kind} aria-hidden="true">
      {pass && (
        <svg
          className="avl-crown-fly"
          viewBox="0 0 56 56"
          style={arc(
            previous.x,
            previous.y + (previous.h - f.plate) * 0.57,
            leader.x,
            leader.y + (leader.h - f.plate) * 0.57,
            Math.min(72, Math.max(34, leader.size * 0.92)),
          )}
        >
          <path
            d="M8 39L4 14 17 26 28 7 39 26 52 14 48 39Z"
            fill="#ffdf71"
            stroke="#7a391d"
            strokeWidth="2.5"
          />
          <path
            d="M9 40H47V47H9Z"
            fill="#e4a43b"
            stroke="#743215"
            strokeWidth="2"
          />
          <path d="M28 19L34 29 28 36 22 29Z" fill="#b72637" />
        </svg>
      )}
      {dispatch &&
        g.team.map((id, i) => {
          const origin = at(id)!;
          const k = i - (g.team.length - 1) / 2;
          return (
            <span
              key={id}
              className="avl-traveller"
              style={{
                ...arc(
                  origin.x,
                  origin.base - origin.size * 0.43,
                  goal.x + k * d * 0.89,
                  goal.y + Math.abs(k) * d * 0.14,
                  d,
                ),
                animationDelay: 255 + 42 * i + 'ms',
              }}
            >
              <Seal id={id} t={t} />
            </span>
          );
        })}
      {cue.mission && <Quest mission={cue.mission} f={f} />}
    </div>
  );
}
