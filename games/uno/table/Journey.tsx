import { useMemo, type CSSProperties } from 'react';
import type { Card } from '../types';
import { lapPath, markerPositions, type Cue, type Driver } from './circuit';
import { Paper } from './Controls';
import { drawDelay, drawTime, playTime, recipient, source } from './travel';
import type { Box } from './layout';
import { paint } from './paint';

function Flight({
  a,
  b,
  card,
  delay = 0,
  draw = false,
}: {
  a: Box;
  b: Box;
  card: Card | null;
  delay?: number;
  draw?: boolean;
}) {
  return (
    <span
      className="u8-flight"
      data-trip={draw ? 'draw' : 'play'}
      style={
        {
          left: a.x - a.w / 2,
          top: a.y - a.h / 2,
          width: a.w,
          height: a.h,
          '--du': b.x - a.x + 'px',
          '--dv': b.y - a.y + 'px',
          '--ratio': b.w / a.w,
          animationDelay: delay + 'ms',
          animationDuration: (draw ? drawTime : playTime) + 'ms',
        } as CSSProperties
      }
    >
      <Paper card={draw ? null : card} />
    </span>
  );
}

/** Table overlay is present only for an accepted, adjacent change. The
 * lightweight design deals backs; the actual button reveals the new face. */
export function Journey({
  driver,
  cue,
  paper,
}: {
  driver: Driver;
  cue: Cue;
  paper: boolean;
}) {
  const { g, f, cards } = driver;
  const { travel } = cue;
  const event = g.latest;
  const reverse = g.direction !== cue.previous.direction;
  const path = useMemo(() => (reverse ? lapPath(f, g) : ''), [reverse, f, g]);
  if (!event || cue.previous.roundNumber !== g.roundNumber) return null;
  const played = event.verb === 'play' ? event.card : null;
  const peer = f.publicTable ? markerPositions(f) : [];
  const origin = played && source(f, g, travel, peer, event.actor, played);
  const skipped =
    played?.kind === 'skip' && event.targets[0]
      ? source(f, g, travel, peer, event.targets[0])
      : null;
  const wild = (played && !played.color) || event.verb === 'choose-color';
  const debt =
    played && (played.kind === 'draw-two' || played.kind === 'wild-draw-four');
  const c = f.topCard;
  const color = g.activeColor ? paint[g.activeColor] : '#ffca48';
  return (
    <div
      className="u8-journey"
      aria-hidden="true"
      data-kind={played?.kind ?? event.verb}
    >
      {reverse && (
        <svg className="u8-wave" viewBox={'0 0 ' + f.w + ' ' + f.h} fill="none">
          <path
            d={path}
            pathLength={100}
            stroke="#ffdc61"
            strokeWidth={f.publicTable ? 7 : 5}
            strokeLinecap="round"
          />
        </svg>
      )}
      {wild && (
        <span
          className="u8-tint"
          style={
            {
              left: c.x - c.w * 0.7,
              top: c.y - c.h * 0.64,
              width: c.w * 1.4,
              height: c.h * 1.28,
              '--tone': color,
            } as CSSProperties
          }
        />
      )}
      {debt && (
        <span
          className="u8-penalty"
          style={{
            left: f.draw.x,
            top: f.draw.y,
            width: f.draw.w,
            height: f.draw.h,
          }}
        >
          {Array.from(
            { length: played.kind === 'draw-two' ? 2 : 4 },
            (_, i) => (
              <i key={i} style={{ '--i': i } as CSSProperties} />
            ),
          )}
        </span>
      )}
      {skipped && (
        <svg
          viewBox="0 0 48 48"
          className="u8-no-turn"
          style={{ left: skipped.x, top: Math.max(skipped.y, f.bar + 20) }}
          fill="none"
        >
          <circle
            cx="24"
            cy="24"
            r="21"
            stroke="#fff3be"
            fill="#c53236"
            strokeWidth="3"
          />
          <path
            d="M13 35L35 13"
            stroke="#fff3be"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </svg>
      )}
      {paper && origin && played && <Flight a={origin} b={c} card={played} />}
      {paper &&
        Array.from({ length: Math.min(6, event.drawCount) }, (_, i) => {
          const { end } = recipient(f, g, travel, cards, peer, i);
          return (
            <Flight
              key={i}
              a={f.draw}
              b={end}
              card={null}
              draw
              delay={drawDelay(i)}
            />
          );
        })}
    </div>
  );
}
