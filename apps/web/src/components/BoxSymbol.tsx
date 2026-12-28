const symbols = {
  ready: (
    <>
      <circle cx="12" cy="12" r="9.7" fill="#ffdf80" />
      <path d="m6.8 11.5 3.6 3.8 6.9-7" stroke="#185246" strokeWidth="2.7" />
    </>
  ),
  unready: (
    <>
      <path d="M6 7h8a7 7 0 0 1 .5 14H10" stroke="#185246" strokeWidth="2.45" />
      <path d="m3 7 7-5v10Z" fill="#ffd27c" />
    </>
  ),
  save: (
    <>
      <path fill="#72bfae" d="M3 3H17L21 7V21H3Z" />
      <path fill="#fff9df" d="M7 3H16V9H7ZM6 20V12H18V20Z" />
      <path d="M11 5H14M9 15H15" />
    </>
  ),

  table: (
    <>
      <path fill="#e49445" d="m5 12-1 9h3l1-9m11 0 1 9h-3l-1-9" />
      <path fill="#ffc968" d="M2 10h20v4H2z" />
      <path fill="#4eae91" d="M5 4h14l3 7H2Z" />
      <path stroke="#fffbdc" d="M8 8h4" />
      <circle fill="#fff4bf" cx="16" cy="7.5" r="1.7" />
    </>
  ),
  players: (
    <>
      <circle cx="16.5" cy="8" r="3.4" fill="#f9b451" />
      <path d="M22 20v-2a5.5 5.5 0 0 0-11 0v2Z" fill="#ed8457" />
      <path fill="#5ec3b3" d="M1.5 20v-2a6.5 6.5 0 0 1 13 0v2Z" />
      <circle fill="#ffe0a1" cx="8" cy="7" r="4" />
    </>
  ),
  seat: (
    <>
      <rect x="5" y="2" width="14" height="12" rx="4" fill="#82c1df" />
      <path d="M6 16v5m12-5v5" strokeWidth="2.5" />
      <rect x="3" y="11" width="18" height="6" rx="2" fill="#ffbf65" />
      <path d="M9 6h6" stroke="#fff8df" />
    </>
  ),
  music: (
    <>
      <path fill="#ed9854" d="M8 16V5l13-3v13h-2V7l-9 2v7Z" />
      <ellipse cx="6.5" cy="18" rx="3.8" ry="3.2" fill="#4ebfab" />
      <ellipse cx="17.2" cy="15.5" rx="3.8" ry="3.2" fill="#4ebfab" />
    </>
  ),
  update: (
    <>
      <path d="M4 12a8 8 0 0 1 14-5" stroke="#246a84" strokeWidth="2.6" />
      <path d="m19 2 1 8-8-2z" fill="#80d0e4" />
      <path d="M20 13a8 8 0 0 1-14 4" stroke="#ad6325" strokeWidth="2.6" />
      <path d="m5 22-1-8 8 2Z" fill="#ffba59" />
    </>
  ),
  cup: (
    <>
      <path fill="#ffcd5d" d="M5 5H1q0 8 6 8m12-8h4q0 8-6 8M12 14v5m-5 2h10" />
      <path fill="#ffc05b" d="M5 3h14l-1 6q-.5 7-6 7t-6-7Z" />
      <path d="M9 6l.7 4" stroke="#fffbe1" strokeWidth="2.2" />
    </>
  ),
  signal: (
    <>
      <path
        stroke="#227f94"
        strokeWidth="2.6"
        d="M2 8q10-9 20 0M6 12q6-5.5 12 0"
      />
      <path stroke="#4ab39d" d="M9 15q3-3 6 0" strokeWidth="2.4" />
      <circle fill="#ffb64f" cx="12" cy="19" r="2.3" />
    </>
  ),
  pause: (
    <>
      <rect x="5" y="4" width="5" height="16" rx="1" fill="#fff1a4" />
      <rect x="14" y="4" width="5" height="16" rx="1" fill="#fff1a4" />
    </>
  ),
  stop: (
    <>
      <circle cx="12" cy="12" r="9.5" fill="#ffebe0" stroke="#92312a" />
      <rect
        x="7"
        y="7"
        width="10"
        height="10"
        rx="2"
        fill="#b83029"
        stroke="none"
      />
    </>
  ),
  start: (
    <>
      <path d="M6 4q0-2 2-1L21 11q1 1 0 2L8 21q-2 1-2-1Z" fill="#ffdf76" />
      <path d="M9 7v9" stroke="#fff8c8" />
    </>
  ),
  door: (
    <>
      <path d="M3 20h18M5 20V4h14v16" fill="#eee3c0" />
      <path fill="#4bb39d" d="m6 4 9-2v20l-9-2Z" />
      <circle cx="12" cy="12" r="1" fill="#ffe496" />
    </>
  ),
  broom: (
    <>
      <path d="M19 2 9 15" strokeWidth="3" />
      <path d="M3 15q4 0 7-6l7 5q-3 3-3 8-7 0-13-6Z" fill="#fabb65" />
      <path d="m10 10 6 4-2 2-6-4Z" fill="#d75242" />
    </>
  ),
  bot: (
    <>
      <path d="M12 8V3" />
      <circle cx="12" cy="3" r="2" fill="#ffc35e" />
      <rect x="2" y="7" width="20" height="14" rx="4" fill="#95cfe2" />
      <path strokeWidth="2.6" d="M8 12v1m8-1v1" />
      <path d="M10 17h4" />
    </>
  ),
  aim: (
    <>
      <circle fill="#f1975f" cx="12" cy="12" r="8" />
      <circle fill="#fff2c2" cx="12" cy="12" r="4" />
      <path d="M12 1v5m11 6h-5m-6 11v-5M1 12h5" />
    </>
  ),
  spark: (
    <>
      <path
        d="M10 2c.5 6 2 8 8 9-6 1-7.5 4-8 11-.8-7-2.3-10-8-11C8 10 9 8 10 2Z"
        fill="#ffc64c"
      />
      <path fill="#63cfc4" d="m19 2 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" />
    </>
  ),
};
export function BoxSymbol({ name }: { name: keyof typeof symbols }) {
  return (
    <svg
      aria-hidden="true"
      className="tm-emblem"
      width="27"
      height="27"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#293d42"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {symbols[name]}
    </svg>
  );
}
