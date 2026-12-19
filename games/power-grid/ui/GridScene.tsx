/** A printed margin on the player mat. Never a route or selectable map layer. */
export function TransmissionLine() {
  return (
    <svg
      className="pg-transmission-line"
      viewBox="0 0 660 230"
      aria-hidden="true"
    >
      <path
        opacity=".22"
        fill="currentColor"
        d="M0 161q56-16 121-3l110 25q123 17 229-26t200-2v75H0Z"
      />
      <path
        opacity=".26"
        fill="currentColor"
        d="M0 188q104-40 233 5t263-2q76-34 164-22v61H0Z"
      />
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <path d="M0 83 Q34 100 78 90 Q190 131 298 104 Q413 149 528 117 Q592 137 660 114" />
        <path d="M0 111 Q76 121 152 90 Q258 130 362 104 Q471 151 582 117 Q626 123 660 107" />
        <path d="M0 112 Q36 122 72 114 Q184 154 293 125 Q408 173 523 135 Q592 148 660 125" />
        <path d="M0 120 Q80 149 158 114 Q263 159 367 125 Q477 162 587 135 Q625 142 660 133" />
        {[115, 330, 555].map((x, i) => (
          <g
            key={x}
            transform={`translate(${x} ${110 + i * 11}) scale(${1 - i * 0.13})`}
          >
            <path
              strokeWidth="3"
              d="M-25 95-5-36 0-60 5-36 25 95M-41-30H41L5-43H-5ZM-47-6H47L7-19H-7Z"
            />
            <path d="M-24 94 17 46-11 14 8-6-6-32M24 94-17 46 11 14-8-6 6-32M-18 46H18M-11 14H11M-37-29v9M37-29v9M-43-6v10M43-6v10" />
          </g>
        ))}
      </g>
    </svg>
  );
}

export function GridEmblem() {
  return (
    <svg className="pg-grid-emblem" viewBox="0 0 40 44" aria-hidden="true">
      <path
        d="M20 1 38 11V32L20 43 2 32V11Z"
        fill="#ffcd58"
        stroke="#bd7721"
        strokeWidth="2"
      />
      <path d="M23 6 9 25H19L16 38 31 17H21Z" fill="#123e3d" />
      <path d="M6 13 20 5M21 39 34 31" stroke="#fffae0" strokeWidth="2" />
    </svg>
  );
}
