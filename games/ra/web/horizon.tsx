/** A low relief below the playing surface. No rules, counters or game pieces. */
export function Horizon() {
  return (
    <svg
      className="ra-horizon"
      viewBox="0 0 1200 200"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.2">
        <circle cx="755" cy="118" r="68" />
        <circle cx="755" cy="118" r="72" />
        <circle cx="755" cy="118" r="85" strokeDasharray="2 5" />
        <path d="M20 136H1176M80 140H942M410 146H1090" />
        <path d="M482 111c9-5 17-5 24 0 4-7 13-9 21-8m29-24c10-2 18 0 23 6 8-6 16-6 24-4m-114 3q10-8 20-3 8-10 24-9" />
      </g>
      <path
        fill="currentColor"
        opacity=".5"
        d="M695 130a61 61 0 1 1 120 0H695Z"
      />
      <path
        fill="currentColor"
        opacity=".24"
        d="m0 90 165 26 101-9 202 21 185-17 90 16 129-21 97 5 231-24v52H0Z"
      />
      <g stroke="currentColor" strokeWidth="1.7" fill="var(--ra-page)">
        <path d="m296 133 64-60 65 60ZM64 133l99-90 105 90Z" />
        <path d="m133 133 130-114 123 114ZM870 133l8-57 9-6 8 6 7 57M1031 133l9-75 9-8 9 8 8 75" />
        <path d="M895 130v-27h7V90h16v13h24V90h15v13h24V90h16v13h5v27m-112-23h117m-117 6h117" />
      </g>
      <path
        fill="currentColor"
        opacity=".6"
        d="m263 19 123 114h-79ZM163 43l-24 83-76 7Zm197 30 65 60h-38Zm518 3 9-5v62h-16zm162-18 9-7v82h-18Z"
      />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        d="M917 113v17m10-17v17m17-17v17m10-17v17m17-17v17m10-17v17"
      />
      <g fill="none" stroke="currentColor">
        <path d="m222 56 54-1m-64 10h67m-82 13h87m-99 11h104M80 150h149m14 0h112m31-1h69m210 2h160m52-1h139M180 155h256m45-1h91m62 4h276m71-1h91" />
        <path d="M0 163q65-10 129 0t129 0 129 0 129 0 129 0 129 0 129 0 129 0 129 0 129 0M0 170q65-10 129 0t129 0 129 0 129 0 129 0 129 0 129 0 129 0 129 0 129 0" />
        <path d="M0 186H1200M0 192H1200" strokeWidth="2" />
        <path d="M0 181H1200" strokeWidth="4" strokeDasharray="1 7" />
      </g>
    </svg>
  );
}
