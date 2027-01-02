import { useState, type CSSProperties } from 'react';
import { Die } from './signs';
import { Hull } from './Vessel';
import {
  names,
  palette,
  destination,
  type voyageReceipt,
  type BoatView,
} from './voyage';

export function ShipOutcomes({
  boats,
  roll,
  fleet,
  origins,
}: ReturnType<typeof voyageReceipt> & { fleet: BoatView[] }) {
  const [phase, setPhase] = useState(roll ? 'throw' : 'landing');
  if (phase === 'throw' && roll)
    return (
      <div
        key="throw"
        className="mh-throw"
        role="status"
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) setPhase('landing');
        }}
      >
        <strong>第 {roll.movement} 掷</strong>
        {fleet.map((boat) => {
          const from = origins.find((b) => b.cargo === boat.cargo)!;
          return (
            <div key={boat.cargo}>
              <b>{names[boat.cargo]}</b>
              <span className="mh-toss">
                <Die cargo={boat.cargo} n={roll.values[boat.cargo]} />
              </span>
              <span className="mh-crossing" aria-hidden="true">
                <i
                  style={
                    {
                      '--cargo': palette[boat.cargo],
                      '--from': from.position / 14,
                      '--to': boat.position / 14,
                    } as CSSProperties
                  }
                >
                  <Hull />
                </i>
              </span>
              <span>
                {boat.plundered && boat.destination === 'sea'
                  ? '被掠夺'
                  : destination(boat)}
              </span>
            </div>
          );
        })}
      </div>
    );
  if (phase === 'done' || !boats.length) return null;
  return (
    <div
      key="landing"
      className="mh-landings"
      role="status"
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setPhase('done');
      }}
    >
      {boats.map((boat) => {
        const captured = boat.destination === 'sea';
        const kind = captured ? 'raid' : boat.destination;
        return (
          <div
            key={boat.cargo}
            data-landing={kind}
            style={{ '--cargo': palette[boat.cargo] } as CSSProperties}
          >
            <div className="mh-seascape" aria-hidden="true">
              <span className="mh-ship">
                <Hull />
              </span>
              <svg
                viewBox="0 0 144 70"
                className="mh-shore"
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              >
                {captured ? (
                  <g className="mh-corsair">
                    <path
                      d="M74 49h62l-11 14H85zM102 49V5l30 10-30 10"
                      fill="#19283c"
                      stroke="#ffbc52"
                      strokeWidth="3"
                    />
                    <path
                      d="M84 42l33-10m0 10L84 32"
                      stroke="#fff1cc"
                      strokeWidth="4"
                    />
                    <circle cx="100" cy="36" r="6" fill="#fff1cc" />
                    <path
                      d="M98 35h.1m4 0h.1"
                      stroke="#211528"
                      strokeWidth="2.5"
                    />
                  </g>
                ) : kind === 'port' ? (
                  <g>
                    <path
                      d="M94 58h49M101 58V44m36 14V44M123 52V13"
                      stroke="#ffd891"
                      strokeWidth="5"
                    />
                    <path d="M123 15l-27 8 27 8" fill="#89fcb5" />
                    <path
                      d="M106 35l6 6 16-18"
                      stroke="white"
                      strokeWidth="4"
                    />
                  </g>
                ) : (
                  <g className="mh-breakers">
                    <path
                      d="M-4 46Q10 39 24 48T52 48T80 48T108 48T136 48L155 42V74H-4Z"
                      fill="#1f7495"
                      stroke="#cdfaff"
                      strokeWidth="3"
                    />
                    <path
                      d="M32 58q12 7 22 0m8 0q10 7 22 0"
                      stroke="#7eddef"
                      strokeWidth="3"
                    />
                  </g>
                )}
              </svg>
            </div>
            <b>{names[boat.cargo]}</b>
            <span>
              {captured
                ? '海盗劫掠'
                : (kind === 'port' ? '驶入' : '送往') + destination(boat)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
