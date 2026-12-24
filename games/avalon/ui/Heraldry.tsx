import type { AvalonView } from '../types';

export function Pennant({ number }: { number: number }) {
  return (
    <span className="av-pennant" aria-hidden="true">
      <svg viewBox="0 0 42 48" fill="none">
        <path
          d="M3 5L21 1l18 4v24q-2 10-18 17Q5 39 3 29Z"
          fill="#592825"
          stroke="#583522"
          strokeWidth="2"
        />
        <path
          d="M5 6l16-3 16 3v22q-1 9-16 16Q6 37 5 28Z"
          fill="currentColor"
          stroke="#ffd68c"
          strokeWidth="2"
        />
        <path d="M8 9l13-3 13 3M10 30q3 5 11 10 8-5 11-10" stroke="#f6be68" />
        <path d="M7 7v20q2 8 14 14V5Z" fill="#fff" opacity=".11" />
      </svg>
      <b>{number}</b>
    </span>
  );
}

export function Armorial() {
  return (
    <svg
      className="av-armorial"
      aria-hidden="true"
      viewBox="0 0 96 92"
      fill="none"
      strokeLinejoin="round"
    >
      <path
        fill="#512618"
        stroke="#502618"
        strokeWidth="3"
        d="M48 3c14 7 26 10 39 10v33Q87 72 48 90 9 72 9 46V13c13 0 25-3 39-10Z"
      />
      <path
        fill="var(--av-enamel)"
        stroke="#ffc57b"
        strokeWidth="2.6"
        d="M48 5c14 6 24 10 37 10v29Q85 70 48 87 11 70 11 44V15c13 0 24-4 37-10Z"
      />
      <path fill="#fff" opacity=".13" d="M14 17 48 8v75Q14 64 14 46Z" />
      <path
        stroke="#e9ae52"
        strokeWidth="1.5"
        d="M17 23v24q0 17 31 33 31-16 31-33V23M6 48Q-1 30 6 22l5 6M90 48q7-18 0-26l-5 6"
      />
      <g fill="#e1a854" stroke="#874f29">
        <path d="M9 58Q4 40 1 52q2 6 8 6m7 10Q8 53 5 62q1 6 11 6m10 9q-8-12-12-6 3 6 12 6M87 58q5-18 8-6-2 6-8 6m-7 10q8-15 11-6-1 6-11 6M70 77q8-12 12-6-3 6-12 6" />
      </g>
    </svg>
  );
}

export function PublicTally({ game }: { game: AvalonView }) {
  const vote = game.phase === 'vote';
  if (!vote && game.phase !== 'quest') return null;
  const size = vote ? game.seatOrder.length : game.team.length;
  // Unlabelled seals, filled only by the public count. No link to a seat or card.
  return (
    <div
      className="av-seal-row"
      aria-label={`已密封 ${game.submittedSeats.length} / ${size}`}
    >
      {Array.from({ length: size }, (_, index) => (
        <i
          aria-hidden="true"
          key={index}
          data-filled={index < game.submittedSeats.length}
        />
      ))}
    </div>
  );
}
