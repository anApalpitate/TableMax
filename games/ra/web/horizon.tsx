import { memo, useId } from 'react';

/** The sun follows the public epoch. The numeric track stays authoritative. */
export const Horizon = memo(function Horizon({
  epoch = 1,
}: {
  epoch?: number | undefined;
}) {
  const shift = epoch === 3 ? 29 : epoch === 2 ? 14 : 0;
  const root = useId();
  const id = (name: string) => root + '-' + name;
  const paint = (name: string) => 'url(#' + id(name) + ')';
  return (
    <svg
      className="ra-horizon"
      viewBox="0 0 1440 264"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={id('sky')} x2="0" y2="1">
          <stop stopColor="#a88862" stopOpacity="0" />
          <stop offset=".42" stopColor="#b47b4c" stopOpacity=".29" />
          <stop offset=".95" stopColor="#f4b466" stopOpacity=".95" />
        </linearGradient>
        <radialGradient id={id('light')}>
          <stop stopColor="#ffd287" stopOpacity=".86" />
          <stop offset=".62" stopColor="#dc8a4c" stopOpacity=".33" />
          <stop offset="1" stopColor="#c88349" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('sun')} x2="0" y2="1">
          <stop stopColor="#fff0b8" />
          <stop offset=".7" stopColor="#ffbb61" />
          <stop offset="1" stopColor="#e1803c" />
        </linearGradient>
        <linearGradient id={id('river')} x2="0" y2="1">
          <stop stopColor="#58877c" />
          <stop offset=".25" stopColor="#28605f" />
          <stop offset=".85" stopColor="#153e43" />
          <stop offset="1" stopColor="#102d34" />
        </linearGradient>
        <linearGradient id={id('stone')} x2=".3" y2="1">
          <stop stopColor="#f3ce80" />
          <stop offset=".65" stopColor="#b37847" />
          <stop offset="1" stopColor="#70452e" />
        </linearGradient>
        <g id={id('palm')} fill="#142f31">
          <path d="M-2 0C0-28 5-48 0-79L3-77Q10-49 4 0Z" />
          <path d="M1-78Q-22-99-34-68Q-20-81 1-77Q-11-78-21-54Q-8-61 2-76Q14-70 18-50Q24-69 3-78Q22-80 36-65Q30-90 4-80Q13-94 28-91Q14-105 1-80Q-2-99-18-102Q-5-90 1-78Z" />
        </g>
        <g id={id('pyramid')}>
          <path d="M0 0 130-137 276 0Z" fill={paint('stone')} />
          <path d="M0 0 130-137 160 0Z" fill="#493832" />
          <path d="M7-2 130-133 158-2Z" fill="#302f2e" />
          <path d="M107-113 130-137 156-113Z" fill="#ffdb83" />
          <path d="M107-113 130-137 135-113Z" fill="#99603b" />
          <path
            d="M31-30H154M55-54H147M82-83H141M143-87H183M152-62H209M157-34H240"
            fill="none"
            stroke="#f5c775"
            strokeOpacity=".29"
            strokeWidth="1.8"
          />
          <path
            d="M0 0 130-137 276 0"
            fill="none"
            stroke="#f3cf92"
            strokeWidth="1.8"
          />
        </g>
      </defs>
      <path d="M0 0H1440V198H0Z" fill={paint('sky')} />
      <g transform={`translate(0 ${shift})`}>
        <ellipse cx="804" cy="153" rx="467" ry="158" fill={paint('light')} />
        <g stroke="#ffde9c" fill="none">
          <circle cx="804" cy="143" r="83" strokeWidth="2" />
          <circle
            cx="804"
            cy="143"
            r="88"
            strokeDasharray="1 5"
            strokeWidth="4"
          />
          <circle cx="804" cy="143" r="98" strokeOpacity=".34" />
        </g>
        <circle cx="804" cy="143" r="76" fill={paint('sun')} />
        <g stroke="#ffce7c" strokeOpacity=".39" fill="none">
          {Array.from({ length: 25 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 8 - 96} 804 143)`}
              d={i % 3 ? 'M804 40V27' : 'M804 39V12'}
            />
          ))}
        </g>
      </g>
      <path
        d="M0 107Q150 126 330 149L442 118 498 137 549 129 632 159 682 147 721 158 798 171 923 142 1004 158 1160 103 1440 131V201H0Z"
        fill="#b17b55"
      />
      <path
        d="M0 169Q159 125 380 153T780 184L997 163 1056 170 1188 142 1440 128V211H0Z"
        fill="#76513f"
      />
      <g fill="none" stroke="#452f2a" strokeWidth="2.6" strokeLinecap="round">
        <path d="M515 105q14-7 23 5 8-16 24-15m28-15q8-5 17 4 6-11 17-9m-41 39q10-8 18 0 6-10 17-9" />
      </g>
      <use
        href={'#' + id('pyramid')}
        transform="translate(37 187) scale(.81)"
      />
      <use
        href={'#' + id('pyramid')}
        transform="translate(328 190) scale(.57)"
      />
      <use
        href={'#' + id('pyramid')}
        transform="translate(148 187) scale(1.14)"
      />
      <g fill="#263638" stroke="#916c46" strokeWidth="1.6">
        <path d="M980 191 992 69 1002 56 1012 69 1022 191ZM1249 191 1261 69 1271 56 1281 69 1291 191Z" />
        <path
          d="M982 187 994 68 1002 57V187ZM1250 187 1262 68 1271 57V187Z"
          fill="#d0a261"
        />
        <path d="M1028 178 1040 105H1104L1111 180H1161L1170 105H1231L1242 188H1028Z" />
        <path d="M1031 103h77v10h-77zm133 0h73v10h-73zm-64 26h73v9h-73z" />
      </g>
      <path
        d="M1090 187V137H1185V187ZM1048 187V125H1063V187ZM1210 187V125H1225V187Z"
        fill="#c48a50"
      />
      <g fill="#172c2d">
        {[1093, 1113, 1133, 1153, 1173].map((x) => (
          <path
            key={x}
            transform={`translate(${x} 0)`}
            d="M0 188V147L-4 138H13L9 147V188Z"
          />
        ))}
      </g>
      <path
        d="M0 174 140 169 263 178Q442 173 518 188L655 193 945 188 1121 175Q1332 184 1440 147V210H0Z"
        fill="#273b37"
      />
      <g>
        {[
          [35, 183, 1.25],
          [89, 179, 0.76],
          [447, 183, 0.67],
          [470, 191, 0.82],
          [949, 192, 0.55],
          [1303, 179, 0.81],
          [1333, 176, 1.24],
          [1390, 165, 0.92],
        ].map(([x, y, size]) => (
          <use
            key={x}
            href={'#' + id('palm')}
            transform={`translate(${x} ${y}) scale(${size})`}
          />
        ))}
      </g>
      <path d="M0 190H1440V264H0Z" fill={paint('river')} />
      <path
        d="M0 190H1440M115 195H545M891 195H1306M7 201H308M1014 205H1411M553 215H1000"
        stroke="#d6b077"
        strokeWidth="1.5"
        strokeOpacity=".8"
      />
      <path
        d="M721 191H887L816 196H857L872 199 806 201 839 205H772L790 202H746L734 198 768 196ZM751 211H850L793 214ZM785 221H819L809 223H780ZM774 235H840L816 238Z"
        fill="#ffd280"
      />
      <path
        d="M548 190 604 204 664 191 677 183Q673 203 651 209H573Q551 207 548 190Z"
        fill="#142f32"
        stroke="#d2a567"
        strokeWidth="2"
      />
      <path d="M615 204V122M576 192 652 163" stroke="#2a312b" strokeWidth="3" />
      <path d="M609 129Q579 155 562 186Q595 175 609 189Z" fill="#efd594" />
      <path d="M621 139 657 184 621 171Z" fill="#b78854" />
      <g fill="none" stroke="#bed4b4" strokeOpacity=".32" strokeWidth="1.5">
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            d={`M-20 ${203 + i * 10}q45 -5 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0`}
            strokeDasharray={i % 2 ? '50 73 92 14' : '15 29 114 5 50 22'}
          />
        ))}
      </g>
    </svg>
  );
});
