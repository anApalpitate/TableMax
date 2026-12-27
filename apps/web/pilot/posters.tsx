import { NewPrint } from './covers';
import { useId } from 'react';
import type { PilotGame } from './contract';

function Harbor() {
  return (
    <>
      <rect width="640" height="360" fill="#7cdbd8" />
      <path fill="#a8e8d9" d="M-20 118 Q200 130 644 50V272H0Z" />
      <circle cx="432" cy="106" r="70" fill="#fff2b2" />
      <g fill="#fff8dd">
        <path d="M28 55h205q-8-16-32-16-6-13-36-12-17-35-60-12-15 7-13 21-45 0-64 19Z" />
        <path d="M395 84h209q-9-18-65-18-20-43-66-16-12 7-10 19-49 0-68 15Z" />
      </g>
      <path
        fill="#4aa89e"
        d="M-10 172 0 142l45-36 38 10 58 69 59-44 91 54 80-25 55-36 36 20 31-36 61 3 43-35 58 20v124H0Z"
      />
      <path
        fill="#226e6a"
        d="M-20 119l65 37 49-17 44 12 84 71 62-30 70 13 99-36 30 7 74-44 87-13 15 154H-10Z"
      />
      <path fill="#1faeb2" d="M0 200h640v160H0z" />
      <path
        d="M0 232Q97 216 169 221T440 233T640 212v40q-105-1-239 10T0 251Z"
        fill="#63dfc6"
      />
      <path d="M0 293Q123 267 335 303t305-40v118H0Z" fill="#007c8d" />
      <path d="M0 328Q186 305 265 326t199-1 176-21v61H0Z" fill="#005971" />
      <g fill="#fff1bd">
        <path d="m411 198 67-16 67 5 20 14-40 5h-105Z" />
        <path d="M497 134h41l13 52-62 3z" />
      </g>
      <path d="M515 134h23l13 52-28 1z" fill="#edb56c" />
      <path
        fill="#ce4032"
        d="M492 137v-10h51v10zM488 122l30-25 30 25zM493 157h51l3 14h-57z"
      />
      <path
        fill="#134250"
        d="M490 122h55v5h-55zm14 7h6v7h-6zm19 0h6v7h-6zm-7-32v-8h3v8z"
      />
      <path
        fill="#f5b254"
        d="M0 182q99-25 179 13l-40 18-139 8Zm522 20 118-53v81l-128-8Z"
      />
      <path fill="#af6638" d="M0 180q90-4 130 12L0 207Zm557 22 83-26v46z" />
      <path d="M74 152h56v31H74zm-62-12h43v49H12z" fill="#ffe6a3" />
      <path d="m59 153 39-23 45 23zm-60-12 34-25 38 25z" fill="#d8422a" />
      <path d="M99 160h14v22H99zm-76-8h19v28H23z" fill="#194854" />
      <path
        d="M109 180q9-43-33-90M601 208q-24-86 4-130"
        fill="none"
        stroke="#71432a"
        strokeWidth="12"
      />
      {[
        ['74', '92', '-20'],
        ['604', '74', '8'],
      ].map(([x, y, tilt]) => (
        <g
          key={x}
          transform={'translate(' + x + ' ' + y + ') rotate(' + tilt + ')'}
        >
          <path
            fill="#044e47"
            d="M0 0Q-76-12-86 35L-62 19l-2 10Zm0 0Q70-10 77 45L60 27l-1 8ZM0 0q23 5 24 66L10 37l-4 6Z"
          />
          <path
            fill="#247346"
            d="M0 0q-66-61-86-13l25-7-2 7Zm0 0q52-53 83-14L44-9l5 4Z"
          />
          <path fill="#6eae40" d="M0 0q-8-64-44-53l11 8-6 1Z" />
          <circle r="9" fill="#e99736" />
        </g>
      ))}
      <path
        d="M49 256h90m306 16h103m-119-56h61M95 296h60m342 24h61m-192 21h78M10 331h62"
        stroke="#a5efdb"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M197 77q12-7 21 2 0-10 18-11m136-26q12-7 22 3 1-11 18-12m-6 94q13-9 25 1 4-14 20-12"
        fill="none"
        stroke="#10444a"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <g className="pilot-art-object">
        <ellipse
          cx="299"
          cy="299"
          rx="158"
          ry="16"
          fill="#033d50"
          opacity=".48"
        />
        <path
          d="M128 241 273 48l193 180"
          stroke="#713b31"
          strokeWidth="3"
          fill="none"
        />
        <path d="M260 35h10l10 228h-14z" fill="#563422" />
        <path d="M269 29q-37-15-82 10l25 2-11 16q29-16 68-12Z" fill="#ee6a26" />
        <path d="M272 55Q373 98 391 199q-54-5-117 14Z" fill="#ffe6a3" />
        <path d="M278 61q104 43 114 135-66-30-113-23Z" fill="#fffae2" />
        <path d="M258 53q-84 24-129 124l28 43 106-13Z" fill="#cf3231" />
        <path d="M258 53q-69 23-102 121l28 36 79-14Z" fill="#ff5e39" />
        <path
          d="m255 85-67 20m69 17-94 17m95 22-115 9m120 21-96 11"
          stroke="#8d3928"
          strokeWidth="5"
        />
        <circle cx="225" cy="155" r="16" fill="#ffdd72" />
        <path d="M394 144h9v97h-9zM403 149l57 57-55 9Z" fill="#693922" />
        <path d="M404 147q43 28 60 58l-60 6Z" fill="#fff3cd" />
        <path
          d="M106 222q157 60 380-14L444 272q-85 57-269 16Z"
          fill="#5e3425"
        />
        <path
          d="M123 235q168 45 348-11l-21 27q-134 52-299 16Z"
          fill="#bd6029"
        />
        <path
          d="M107 222q147 57 381-14M154 266q163 37 300-16"
          fill="none"
          stroke="#ffbf44"
          strokeWidth="8"
        />
        <path
          d="m164 234 7-23h53l10 32zm163 3v-21h39v15zm44-8 2-34h47l1 26z"
          fill="#f0a143"
        />
        <path
          d="M186 217v20m23-20v23m136-21v15m41-34v22m22-22v21"
          stroke="#723d29"
          strokeWidth="6"
        />
        <path
          d="M85 287q58-26 118 6t148 7q-81 38-142 11L107 303Z"
          fill="#b0ffeb"
        />
        <path
          d="M420 291q10-40 57-34l-13 14q29-19 57 10-27-5-39 2l-41 18z"
          fill="#fff7dd"
        />
      </g>
    </>
  );
}

function Nile() {
  return (
    <>
      <rect width="640" height="360" fill="#ffc269" />
      <circle cx="326" cy="118" r="148" fill="#ffd778" />
      <g stroke="#f5a041" strokeWidth="4" opacity=".8">
        {Array.from({ length: 46 }, (_, i) => (
          <path
            key={i}
            transform={'rotate(' + (360 * i) / 46 + ' 322 115)'}
            d="M322 2v-233"
          />
        ))}
      </g>
      <circle cx="322" cy="115" r="104" fill="#fff7b0" />
      <circle
        cx="322"
        cy="115"
        r="94"
        stroke="#ffe990"
        strokeWidth="4"
        fill="#ed702e"
      />
      <path
        d="M0 133 143 95l115 35 57 20 87-31 36 14 99-37 109 18v119H0Z"
        fill="#ec8a3d"
      />
      <path
        d="M0 164 128 50l77 117 76 50H0Zm291 21 156-111 131 96 24 47H291Z"
        fill="#fff3b6"
      />
      <path d="m128 50-19 127 96-10Zm319 24 131 96 24 47H464Z" fill="#bb5d3a" />
      <path
        d="M0 160q89 22 181 2l75 12 209-7 131-40 44-8v107H0Z"
        fill="#da793e"
      />
      <path
        d="M0 176q118-8 247 11l93 5 134-27 92 9 74-29v89H0Z"
        fill="#954532"
      />
      <g fill="#123e5e">
        <path d="M180 123h282l11 72H170z" />
        <path d="M160 108h75v88h-83Zm247 0h75l8 88h-83z" />
      </g>
      <path
        d="M167 117h58v78h-66zm249 0h58l8 78h-66zM235 131h171v12H235z"
        fill="#ffc356"
      />
      <path
        d="M155 110h83m165 0h86m-245 17h158"
        fill="none"
        stroke="#116774"
        strokeWidth="10"
      />
      {[195, 257, 288, 352, 383, 445].map((x, i) => (
        <g key={x} transform={'translate(' + x + ' 0)'}>
          <path
            fill={i === 0 || i === 5 ? '#cd6836' : '#ffd87e'}
            d="M-6 144h12l1 49H-7Zm-5-4h22l-4 10H-7Z"
          />
          <path fill="#103f57" d="M-8 155H8v4H-8zm-2 29h20v7h-20Z" />
        </g>
      ))}
      <path d="M0 195h640v165H0Z" fill="#068591" />
      <path
        d="M0 199h230l-60 12H0Zm208 13 93-17h189l-66 10-50 18H262Zm263 13 169-23v17Z"
        fill="#5ed5c1"
      />
      <path d="M0 251q142-32 318 8t322-37v128H0Z" fill="#08687b" />
      <path d="M0 321q157-30 276-3t364-42v98H0Z" fill="#0b3b60" />
      <path
        d="M17 238h108m335 60h120M82 322h121m318-73h96M308 339h69"
        stroke="#4ed6c3"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(640 0) scale(-1 1)' : ''}>
          <path
            fill="#153a52"
            d="M-10 349V180q56 28 57 86l39-44q-6 53-21 71l62-6q-62 55-137 62Z"
          />
          <path
            fill="#13826d"
            d="M-16 340V210l43 66 7-95q23 45 14 115 15-14 57-24l-47 63Z"
          />
          <path
            d="M24 279Q35 194 6 105m54 116-6-73"
            stroke="#154556"
            strokeWidth="6"
            fill="none"
          />
          <path d="m-20 86 48-12L8 117Zm50 42 43-3-18 32Z" fill="#1b625c" />
          <path
            d="m-20 99 42-13M35 141l34-4"
            stroke="#f6d673"
            strokeWidth="5"
          />
        </g>
      ))}
      <g className="pilot-art-object">
        <ellipse
          cx="320"
          cy="301"
          rx="209"
          ry="18"
          fill="#0c3556"
          opacity=".68"
        />
        <path
          d="M81 152q66 96 240 74 181 20 238-74-11 151-238 151Q85 304 81 152Z"
          fill="#0b2c50"
          stroke="#fbaa30"
          strokeWidth="7"
        />
        <path
          d="M100 178q65 87 217 76 174 10 219-65-30 86-212 92-189-4-224-103Z"
          fill="#139ca0"
        />
        <path
          d="M85 159q56 103 237 72 163 24 224-56M111 219q71 62 206 56 162 5 210-59"
          stroke="#ffd561"
          strokeWidth="6"
          fill="none"
        />
        <path
          d="M58 127h40l-13 39zM539 127h41l-23 39Z"
          fill="#d87d29"
          stroke="#ffd76f"
          strokeWidth="6"
        />
        <circle
          cx="77"
          cy="118"
          r="13"
          fill="#e54d27"
          stroke="#ffcf68"
          strokeWidth="5"
        />
        <circle
          cx="562"
          cy="118"
          r="13"
          fill="#e54d27"
          stroke="#ffcf68"
          strokeWidth="5"
        />
        {[0, 1].map((i) => (
          <g key={i} transform={i ? 'translate(640 0) scale(-1 1)' : ''}>
            <path
              d="M303 209 118 144q30 97 173 118Z"
              fill="#123e5e"
              stroke="#ffaa35"
              strokeWidth="4"
            />
            {Array.from({ length: 9 }, (_, k) => (
              <path
                key={k}
                stroke={k % 2 ? '#ffce5d' : '#23b2ac'}
                strokeWidth="9"
                d={
                  'M' +
                  (146 + k * 15) +
                  ' ' +
                  (167 + k * 5) +
                  'l' +
                  (23 - k * 2) +
                  ' ' +
                  (24 + k * 2)
                }
              />
            ))}
          </g>
        ))}
        <circle
          cx="320"
          cy="213"
          r="79"
          fill="#cd711d"
          stroke="#ffd66d"
          strokeWidth="6"
        />
        <circle
          cx="320"
          cy="207"
          r="74"
          fill="#0b3450"
          stroke="#fff09b"
          strokeWidth="5"
        />
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            d="m313 139 7 13 7-13Z"
            fill={i % 2 ? '#ffc251' : '#51dcca'}
            transform={'rotate(' + i * 15 + ' 320 207)'}
          />
        ))}
        <circle
          cx="320"
          cy="207"
          r="52"
          fill="#ffcb46"
          stroke="#ffef98"
          strokeWidth="5"
        />
        <path
          fill="#123c50"
          d="M282 201q35-36 74 0-37 40-74 0Zm11 0q25 25 51 0-27-20-51 0Z"
          fillRule="evenodd"
        />
        <circle cx="319" cy="202" r="10" fill="#123c50" />
        <path
          stroke="#123c50"
          strokeWidth="5"
          d="M306 212q-5 14-13 19m28-16q0 20 22 18 9-2 2-10"
          fill="none"
        />
      </g>
    </>
  );
}

export function Poster({ game }: { game: PilotGame }) {
  const grain = 'paper' + useId().replaceAll(':', '');
  return (
    <svg
      className="pilot-art"
      aria-hidden="true"
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
    >
      <filter id={grain}>
        <feTurbulence
          type="fractalNoise"
          baseFrequency=".69"
          numOctaves="3"
          stitchTiles="stitch"
        />
      </filter>
      {game === 'manila' ? (
        <Harbor />
      ) : game === 'ra' ? (
        <Nile />
      ) : (
        <NewPrint game={game} />
      )}
      <rect
        width="640"
        height="360"
        filter={'url(#' + grain + ')'}
        opacity=".105"
        style={{ mixBlendMode: 'multiply' }}
      />
    </svg>
  );
}
