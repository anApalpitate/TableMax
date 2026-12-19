/** Decorative printing in the free space beside the selected game. */
export function TabletopMark() {
  return (
    <svg
      aria-hidden="true"
      className="tabletop-mark"
      viewBox="0 0 350 84"
      fill="none"
    >
      <path
        d="M2 50C29 3 85 12 101 41S142 93 195 55 282 6 347 34"
        stroke="#ffe0a0"
        strokeOpacity=".55"
        strokeWidth="2"
        strokeDasharray="5 6"
      />
      <g fill="#ffc76b">
        <path d="m39 8 2 7 7 2-7 2-2 7-2-7-7-2 7-2zM273 21l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM317 43l1 5 5 1-5 1-1 5-1-5-5-1 5-1z" />
        <circle cx="72" cy="11" r="2.5" />
        <circle cx="242" cy="43" r="2" />
      </g>
      <ellipse cx="179" cy="73" rx="115" ry="8" fill="#04292b" opacity=".43" />
      <g transform="translate(104 35) rotate(-21)">
        <rect
          width="45"
          height="65"
          rx="5"
          fill="#e7a434"
          stroke="#fff1c9"
          strokeWidth="4"
        />
        <path d="M5 5h35v55H5z" stroke="#fff1c9" strokeDasharray="3 2" />
      </g>
      <g transform="translate(146 10) rotate(9)">
        <rect
          width="48"
          height="69"
          rx="6"
          fill="#27648a"
          stroke="#faf0cf"
          strokeWidth="4"
        />
        <path d="M5 5h38v59H5zM5 35 24 8l19 27-19 26z" stroke="#b8e3db" />
        <path d="m24 18 4 12 9 5-9 4-4 12-4-12-9-4 9-5z" fill="#ffdf99" />
      </g>
      <g transform="translate(70 20) rotate(-9 30 30)" strokeLinejoin="round">
        <path d="M0 13 22 2l29 8-21 13z" fill="#fff9e4" />
        <path d="m0 13 30 10v32L0 44z" fill="#f6d9a8" />
        <path d="M30 23 51 10v31L30 55z" fill="#d7a16e" />
        <path
          d="M0 13 22 2l29 8v31L30 55 0 44zM0 13l30 10 21-13M30 23v31"
          stroke="#fff4d8"
          strokeWidth="2.5"
        />
        <ellipse cx="25" cy="12" rx="6" ry="3.4" fill="#db4739" />
        <g fill="#4e2d2c">
          <circle cx="7" cy="23" r="3" />
          <circle cx="15" cy="34" r="3" />
          <circle cx="23" cy="45" r="3" />
          <ellipse cx="37" cy="26" rx="2.5" ry="3.5" />
          <ellipse cx="45" cy="36" rx="2.5" ry="3.5" />
        </g>
      </g>
      <g transform="translate(186 7) rotate(7 28 30)">
        <path
          d="M12 27Q3 33 0 44l9 5 5-7-5 24 14 3 6-14 5 14 14-3-6-24 5 7 9-5q-3-11-13-17H34a13 13 0 1 0-15 0Z"
          fill="#983528"
        />
        <path
          d="M10 22Q2 28-2 39l9 5 5-7-5 24 14 3 6-14 5 14 14-3-6-24 5 7 9-5q-3-11-13-17h-8a13 13 0 1 0-15 0Z"
          fill="#ec6040"
          stroke="#fa9961"
          strokeWidth="2"
        />
        <path
          d="M20 6q-4 5-2 9M12 26l-6 8"
          stroke="#ffc084"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(267 ${71 - i * 7})`}>
          <ellipse rx="22" ry="8" fill="#af592a" />
          <ellipse
            cy="-4"
            rx="22"
            ry="8"
            fill="#f6ab3b"
            stroke="#ffdf82"
            strokeWidth="1.5"
          />
          <ellipse cy="-4" rx="15" ry="5" stroke="#b86c2e" />
        </g>
      ))}
    </svg>
  );
}
