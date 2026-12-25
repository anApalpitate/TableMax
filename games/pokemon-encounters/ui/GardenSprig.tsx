import { ScenePlane } from '@tablemax/web-host';

/** Printed on the mat, independent of the contents or order of the cards. */
export function GardenSprig() {
  return (
    <span className="garden-sprig" aria-hidden="true">
      <ScenePlane width={140} height={46} className="garden-leaves">
        <g stroke="#32694f" strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M4 32C62 43 77 7 131 22M58 27Q78 28 88 40M92 18Q103 11 124 8" />
        </g>
        {[
          [21, 34, -152, 0.58],
          [42, 31, -130, 0.9],
          [58, 27, 153, 0.87],
          [77, 21, -129, 1],
          [80, 34, -3, 0.66],
          [99, 17, -20, 1.08],
          [101, 16, 39, 0.79],
        ].map(([x, y, angle, s], i) => (
          <g
            key={i}
            transform={`translate(${x} ${y}) rotate(${angle}) scale(${s})`}
          >
            <path
              d="M0 0Q6-13 30 0Q11 14 0 0Z"
              fill={i % 2 ? '#4b8961' : '#6fa36c'}
            />
            <path d="M0 0Q6-13 30 0Q15-1 0 0Z" fill="#bcd985" opacity=".84" />
            <path d="M1 0H23" stroke="#376649" fill="none" strokeWidth=".8" />
          </g>
        ))}
        {[
          [51, 28, 0.7],
          [100, 20, 1],
        ].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            {[0, 72, 144, 216, 288].map((angle) => (
              <path
                key={angle}
                transform={`rotate(${angle})`}
                d="M0 0C-9-5-8-15-3-14L0-12 3-14C8-15 9-5 0 0Z"
                fill={i === 0 ? '#fff8cf' : '#ff9a68'}
                stroke={i === 0 ? '#dec37d' : '#d66f3a'}
                strokeWidth=".85"
              />
            ))}
            <circle r="4.8" fill="#ffcf4a" stroke="#ac6834" />
            <circle r="1.6" cx="-1" cy="-1" fill="#fff6c2" />
          </g>
        ))}
      </ScenePlane>
    </span>
  );
}
