import { ScenePlane } from '@tablemax/web-host';

/** Papyrus and faience inlay on the lintel, behind the public status text. */
export function WingedSun() {
  return (
    <span className="ra-lintel" aria-hidden="true">
      <ScenePlane width={860} height={78} className="ra-lintel-wings">
        {[1, -1].map((sign) => (
          <g
            key={sign}
            transform={sign === 1 ? undefined : 'translate(860 0) scale(-1 1)'}
            stroke="#d8b261"
            strokeLinejoin="round"
          >
            <path
              d="M361 25Q270 49 184 22Q113 3 20 16Q68 22 113 37Q207 72 358 49Z"
              fill="#123f46"
              strokeWidth="3"
            />
            <path
              d="M352 34Q259 55 172 26Q121 10 60 17Q153 27 163 39Q234 70 355 44Z"
              fill="#278686"
            />
            {Array.from({ length: 12 }, (_, i) => {
              const x = 73 + 22 * i;
              const y = 22 + 24 * Math.sin(((i / 12) * Math.PI) / 1.5);
              return (
                <path
                  key={i}
                  d={`M${x} ${y}l20 3 15 14-19-2Z`}
                  fill={i % 3 === 0 ? '#b7603a' : '#306765'}
                  strokeWidth="1.5"
                />
              );
            })}
            <path
              d="M16 16H0M17 20Q83 51 147 62M60 42Q102 64 160 67"
              fill="none"
              strokeWidth="1.4"
            />
            <path
              d="M146 67L157 61 166 67 157 73Z M55 38 62 33 69 38 62 43Z"
              fill="#f7d78c"
            />
          </g>
        ))}
      </ScenePlane>
    </span>
  );
}
