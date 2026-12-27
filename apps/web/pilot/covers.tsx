import type { PilotGame } from './contract';
import companion from '../../../assets/games/pokemon-encounters/characters/ordinary--2-official-lossless-v1.webp?url';

function Clouds() {
  return (
    <g fill="#fff5d4">
      <path d="M-17 85q19-23 60-18 12-34 42-18 24-54 70-14 22-11 30 21 27-1 35 17H-17Z" />
      <path d="M373 91q14-19 47-18 11-28 46-24 31-59 84 0 61-6 69 42Z" />
    </g>
  );
}
function Shire() {
  return (
    <>
      <path fill="#77ded5" d="M0 0h640v360H0z" />
      <circle fill="#fff7be" cx="375" cy="99" r="92" />
      <Clouds />
      <path
        fill="#6fb5ae"
        d="M0 147 59 80l89 53 42-22 60 18L362 58l55 46 104-26 119 57v72H0Z"
      />
      <path
        fill="#419c85"
        d="M0 186Q116 72 257 161t205-22q83-69 178 11v120H0Z"
      />
      <path fill="#a2cd54" d="M0 173Q100 137 293 192t347-47v255H0Z" />
      <path fill="#6ebf49" d="M0 234q198-72 335-14t305-26v184H0Z" />
      <path fill="#16886b" d="M0 264Q96 210 226 292t414-48v116H0Z" />
      <path
        fill="#217050"
        d="M0 309q185-20 248 51H-20Zm640-22q-138-24-230 74h249Z"
      />
      <g transform="translate(479 79)">
        <path fill="#fff1be" d="m13 68 15-46h37l8 71H9Z" />
        <path fill="#cc3d37" d="M2 36 45-5l41 41Z" />
        <path fill="#184859" d="M40 71h13v19H40zm9-29h11v13H49Z" />
        {[0, 90, 180, 270].map((angle) => (
          <path
            key={angle}
            d="M48 24V-35h-11v51Z"
            transform={'rotate(' + (angle + 26) + ' 45 24)'}
            fill="#fbe095"
            stroke="#ad6338"
            strokeWidth="3"
          />
        ))}
        <circle cx="45" cy="24" r="7" fill="#7c452a" />
      </g>
      {[42, 95, 550, 605].map((x, i) => (
        <g key={x} transform={'translate(' + x + ' ' + (160 + i * 13) + ')'}>
          <path d="M-7 29h14v37H-7z" fill="#7a3a24" />
          <path d="M0-76-38-6h12l-21 44 43-8 44 10-17-44h14Z" fill="#147660" />
          <path d="M0-76 36-4H19L40 40-4 30Z" fill="#095347" />
        </g>
      ))}
      <ellipse cx="314" cy="301" rx="157" ry="23" fill="#277245" />
      <g transform="rotate(-14 138 265)">
        <rect x="105" y="165" width="86" height="120" rx="13" fill="#a45b22" />
        <rect x="105" y="159" width="86" height="120" rx="13" fill="#fff5ca" />
        <rect x="112" y="166" width="72" height="106" rx="9" fill="#056f71" />
        <path
          fill="#ffd97f"
          d="m149 185 6 22 22 12-20 5-10 29-6-25-22-12 19-4Z"
        />
        <circle cx="148" cy="219" r="9" fill="#f05631" />
      </g>
      <image
        href={companion}
        x="145"
        y="3"
        width="362"
        height="337"
        preserveAspectRatio="xMidYMid meet"
      />
      {[
        [64, 291],
        [120, 323],
        [192, 308],
        [532, 254],
        [463, 293],
        [569, 310],
        [492, 329],
      ].map(([x, y], k) => (
        <g
          key={k}
          transform={'translate(' + x + ' ' + y + ') rotate(' + k * 16 + ')'}
        >
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse
              key={a}
              rx="6"
              ry="10"
              cy="-9"
              fill={k % 3 ? '#fff5dc' : '#ffe095'}
              transform={'rotate(' + a + ')'}
            />
          ))}
          <circle r="6" fill="#ee882c" />
        </g>
      ))}
    </>
  );
}
function Turbines() {
  const towns = [
    [87, 215],
    [144, 201],
    [495, 195],
    [554, 192],
    [597, 216],
  ];
  return (
    <>
      <path fill="#75dbde" d="M0 0h640v360H0z" />
      <circle cx="428" cy="121" r="95" fill="#ffe783" />
      <Clouds />
      <path
        d="M-16 172 122 100l100 39 85-26 146 56 86-37 117 24v131H0"
        fill="#5d9e9c"
      />
      <path d="M0 214q163-117 305-18t335-35V371H0Z" fill="#318179" />
      <path d="M0 204q193-20 322 35t318-44v165H0Z" fill="#89bb56" />
      <path d="M0 270q129-82 309-7t331-24v131H0Z" fill="#408d56" />
      {towns.map(([x, y], k) => (
        <g
          key={k}
          transform={
            'translate(' + x + ' ' + y + ') scale(' + (k === 2 ? 1 : 0.76) + ')'
          }
        >
          <path d="M-32 3v-27l29-20 33 20V3Z" fill="#ffefbe" />
          <path d="M-41-20-4-53 42-21l-11 4L-4-40-30-15Z" fill="#d33f2b" />
          <path d="M-4 3v-22H9V3Zm18-21h10v10H14Z" fill="#305268" />
        </g>
      ))}
      {[
        [33, 84],
        [527, 80],
        [609, 93],
      ].map(([x, y], i) => (
        <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
          <path d="M-2 0 1 0 6 112H-6Z" fill="#faf5c9" />
          {[0, 120, 240].map((a) => (
            <path
              key={a}
              d="M0 1-10-20-3-62Z"
              transform={'rotate(' + (a + i * 23) + ')'}
              fill="#fffce9"
            />
          ))}
          <circle r="6" fill="#12404b" />
        </g>
      ))}
      <path d="M0 305Q180 249 305 316t353-13v74H0Z" fill="#075257" />
      <g fill="none" stroke="#153e50" strokeWidth="5">
        {(
          [
            [192, 64],
            [215, 111],
            [232, 152],
          ] as const
        ).map(([x, y], i) => (
          <path
            key={i}
            d={
              'M-15 ' +
              (y - 50) +
              ' Q62 ' +
              (y + 71) +
              ' ' +
              x +
              ' ' +
              y +
              ' M' +
              (639 - x!) +
              ' ' +
              y +
              'Q521 ' +
              (y + 77) +
              ' 665 ' +
              (y - 55)
            }
          />
        ))}
      </g>
      <g fill="none" strokeLinejoin="round" stroke="#11364b" strokeWidth="9">
        <path d="M225 316 314 34 404 316M239 288l132-89-91-65 57-43m60 198-135-90 87-65-59-43" />
        <path d="M192 70h245M172 129h285m-305 54h324M193 70l82 34m162-34-82 34m-184 25 80 31m206-31-80 31" />
      </g>
      <path
        d="M325 114 237 232h65l-25 94 115-152h-70l38-60Z"
        fill="#ffd241"
        stroke="#812e25"
        strokeWidth="8"
        strokeLinejoin="round"
      />
      <path d="m333 122-79 106h17l81-106Z" fill="#ffefad" />
      {[-1, 1].map((x) => (
        <g key={x} transform={'translate(' + (314 + x * 190) + ' 274)'}>
          <path d="M-12-16h24V54H-12Z" fill="#603823" />
          <path d="M-51-30h102v14H-51Z" fill="#944922" />
          {[-36, 0, 36].map((k) => (
            <path key={k} d={'M' + (k - 6) + '-52h12v22h-12z'} fill="#176175" />
          ))}
          <path d="M-54-40h36m5 0h30m5 0h30" stroke="#ffb12b" strokeWidth="6" />
        </g>
      ))}
    </>
  );
}
function Tiles() {
  return (
    <>
      <path fill="#0e554f" d="M0 0h640v360H0z" />
      {Array.from({ length: 22 }, (_, k) => (
        <path
          key={k}
          d="M319 285 90-240h78Z"
          fill="#0e6862"
          transform={'rotate(' + (k * 360) / 22 + ' 319 285)'}
        />
      ))}
      <rect
        x="25"
        y="20"
        width="590"
        height="320"
        rx="48"
        fill="none"
        stroke="#b4914d"
        strokeWidth="5"
      />
      <g transform="rotate(-8 318 183)">
        <rect x="53" y="200" width="531" height="92" rx="13" fill="#6e321d" />
        <rect x="53" y="201" width="531" height="62" rx="12" fill="#b4672d" />
        <rect x="57" y="254" width="521" height="7" fill="#75371b" />
        {[7, 8, 9, 10].map((n, i) => (
          <g
            key={n}
            transform={
              'translate(' +
              (103 + i * 107) +
              ' ' +
              (i === 2 ? 24 : 95) +
              ') rotate(' +
              (i === 2 ? 12 : 0) +
              ' 49 68)'
            }
          >
            <rect y="10" width="99" height="131" rx="14" fill="#af5524" />
            <rect y="6" width="99" height="131" rx="14" fill="#f4bd6b" />
            <rect width="99" height="131" rx="14" fill="#fff6d9" />
            <path
              d="M9 107V21Q9 8 22 8H81"
              fill="none"
              stroke="#fffefa"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <text
              textAnchor="middle"
              x="50"
              y="86"
              fontWeight="900"
              fontSize={n === 10 ? 68 : 85}
              fontFamily="Georgia,serif"
              fill="#ce3437"
            >
              {n}
            </text>
            <circle cx="50" cy="111" r="8" fill="#c93538" />
          </g>
        ))}
        <path d="M57 232h521v16H57z" fill="#ffcc6d" />
      </g>
      {[
        [261, 63, 13],
        [477, 38, 20],
        [350, 255, 22],
        [133, 58, 22],
        [506, 266, 18],
      ].map(([x, y, r]) => (
        <path
          key={x}
          transform={'translate(' + x + ' ' + y + ') scale(' + r + ')'}
          d="M0-1.5.18-.3 1 0 .18.24 0 1.4-.23.24-1 0-.23-.26Z"
          fill="#ffda77"
        />
      ))}
    </>
  );
}
function Gallery() {
  return (
    <>
      <rect width="640" height="360" fill="#ca663f" />
      <path
        d="M0 297V109Q12 45 82 45t83 68v184Zm480 0V110q3-65 84-65t82 65v188Z"
        fill="#763736"
      />
      <path d="M0 0h640L270 305H50Z" fill="#ffd77a" opacity=".25" />
      <rect y="289" width="640" height="71" fill="#6a2a36" />
      {[-289, 0, 286].map((k, i) => (
        <g key={i} transform={'translate(' + (155 + k) + ' 28)'}>
          <rect x="-4" y="4" width="342" height="250" rx="6" fill="#783d2c" />
          <rect width="330" height="241" fill="#ffb657" />
          <rect x="9" y="9" width="312" height="223" fill="#682e34" />
          <rect x="17" y="17" width="296" height="207" fill="#f0d997" />
          <rect
            x="25"
            y="25"
            width="280"
            height="191"
            fill={i === 1 ? '#f9dd9b' : '#267578'}
          />
          <path fill={i === 1 ? '#dc5132' : '#fab046'} d="M25 25h111v191H25z" />
          <circle fill="#ed8836" cx="211" cy="118" r="63" />
          <path
            fill="#0b3150"
            d="M51 214q107-33 125-102 15-71 80-43l31 16-33 8q-24 108-132 121Z"
          />
          <path fill="#5bb9aa" d="M52 187q81-67 155-61-26 65-155 61Z" />
          <path
            d="M104 174q40-28 93-42"
            fill="none"
            stroke="#fff3cb"
            strokeWidth="6"
          />
          <path d="m250 72 37 13-34 4Z" fill="#f9b746" />
          <circle cx="231" cy="78" r="6" fill="#fff3c7" />
        </g>
      ))}
      <g stroke="#391c2a" fill="none" strokeWidth="17">
        <path d="M-35 244q237 129 358 0 137 129 349 0" />
      </g>
      {[95, 320, 545].map((x) => (
        <g key={x} transform={'translate(' + x + ' 0)'}>
          <path d="M-6 249h12v66h-12Zm-19 76v-9h50v9Z" fill="#ffc34a" />
          <circle cy="245" r="16" fill="#efa236" />
          <circle cx="-5" cy="240" r="6" fill="#fff7c6" />
        </g>
      ))}
    </>
  );
}
function Knights() {
  return (
    <>
      <rect width="640" height="360" fill="#5766a8" />
      <circle cx="316" cy="176" r="156" fill="#f59d60" />
      <circle cx="316" cy="176" r="119" fill="#ffcb70" />
      <path
        fill="#b8a7c7"
        d="M0 147 131 78l67 102L369 93l88 73 107-96 76 82v157H0Z"
      />
      {[24, 86, 450, 516, 579].map((x, i) => (
        <g
          key={x}
          transform={'translate(' + x + ' ' + (i % 2 ? 68 : 104) + ')'}
        >
          <path fill="#d8caac" d="M0 52h48v114H0Z" />
          <path fill="#7781a3" d="M25 52h23v114H25Z" />
          <path d="M-7 55 25-7l33 62Z" fill="#162f5a" />
          <path d="M24-3V-34h39L28-21Z" fill="#de4247" />
          <path fill="#1a334e" d="M17 83q6-18 12 0v18H17Z" />
        </g>
      ))}
      <path fill="#1f6163" d="M0 195q95-32 181 20l301 2q102-66 181-26v173H0Z" />
      <path fill="#358a9a" d="M0 257q97-35 203-2t244 10q133-40 211-19V367H0Z" />
      <path
        d="M0 283h118m358-9h171M81 315h120m224 11h150"
        stroke="#90d8ce"
        strokeWidth="7"
      />
      <g transform="translate(317 176)">
        <path fill="#bc343c" d="M-158 185q-5-96 116-138h81q127 55 126 138Z" />
        <path fill="#a42448" d="M0-100q-48-65-129-37 103 12 84 127Z" />
        <path fill="#ef4243" d="M1-54q2-54-83-82 99-18 114 51Z" />
        <path d="M-95 66V-21q3-70 95-70t95 70V66L13 128H-17Z" fill="#ffedc6" />
        <path d="M0-91q88 0 95 70V66L12 128H0Z" fill="#82a6be" />
        <path
          d="M-99 0-17 17v28l-82-16Zm198 0  -82 17v28l82-16Z"
          fill="#142944"
        />
        <path
          d="M-101-17 0 8l101-25v16L9 26v104H-9V26L-101-2Z"
          fill="#ffc64e"
        />
        <path
          d="m-51 51 1 29m-18-37 1 29m120-19-1 28m18-38-1 30"
          stroke="#1c4359"
          strokeWidth="7"
        />
        <path
          d="M-70-49-85-109-36-79 1-131 36-79l49-30-15 60Z"
          fill="#fcb739"
          stroke="#723d2b"
          strokeWidth="6"
        />
        <path d="M-60-56H59" stroke="#fff3c0" strokeWidth="9" />
        <path d="m0-105-12 15 12 16 12-16Z" fill="#c6332f" />
      </g>
    </>
  );
}
function Racer() {
  return (
    <>
      <rect width="640" height="360" fill="#19364c" />
      <path d="M0 0h640v52L0 200Z" fill="#e68b4f" />
      <path d="M0 0h600L0 147Z" fill="#eb443a" />
      <path
        d="M0 236 640 75M0 346l640-157"
        fill="none"
        stroke="#fbe7bb"
        strokeWidth="7"
        strokeDasharray="62 32"
      />
      <path d="M0 360 640 234v126Z" fill="#008278" />
      <path
        d="M63 147 319 94M26 184l219-46m-148 77 156-36"
        stroke="#ffcf6e"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <g transform="translate(322 195) rotate(-12)">
        <path fill="#092434" d="M-198 31H212l-55 75h-345Z" />
        <path
          fill="#fc4934"
          d="m-183 26 27-59L-61-50q21-42 81-42 41 1 71 50l87 20 31 50  -28 24H-179Z"
        />
        <path d="M-91-42Q-46-155 37-116q35 20 45 74Z" fill="#ffda64" />
        <path d="M-45-77 15-94l52 17 6 27h-123Z" fill="#12394b" />
        <path d="M-64-28H89L182-8l-31 25H-153Z" fill="#fc983b" />
        <path d="M-5-29h40v80H-5Z" fill="#fff3cf" />
        <rect x="-206" y="-78" width="78" height="24" rx="6" fill="#ef4938" />
        <rect x="-181" y="-60" width="16" height="34" fill="#9c2f2d" />
        {[-128, 131].map((x) => (
          <g key={x} transform={'translate(' + x + ' 48)'}>
            <circle r="56" fill="#081d2e" stroke="#132331" strokeWidth="5" />
            <circle r="34" fill="#fff1bf" />
            <circle r="25" fill="#548598" />
            <circle r="11" fill="#e24531" />
          </g>
        ))}
        <path d="M-38 55h94" stroke="#fdf4c6" strokeWidth="8" />
      </g>
      <g transform="rotate(13 523 99)">
        {[0, 1, 2, 3].map((k) => (
          <g
            key={k}
            transform={
              'translate(' +
              (430 + k * 34) +
              ' ' +
              (39 + k * 5) +
              ') rotate(' +
              (k * 7 - 12) +
              ' 32 45)'
            }
          >
            <rect
              width="64"
              height="93"
              rx="8"
              fill={['#f64836', '#ffc338', '#1eb372', '#1e7dda'][k]}
              stroke="#fff0bf"
              strokeWidth="6"
            />
          </g>
        ))}
      </g>
    </>
  );
}
export function NewPrint({
  game,
}: {
  game: Exclude<PilotGame, 'ra' | 'manila'>;
}) {
  switch (game) {
    case 'pokemon-encounters':
      return <Shire />;
    case 'rummikub':
      return <Tiles />;
    case 'power-grid':
      return <Turbines />;
    case 'modern-art':
      return <Gallery />;
    case 'avalon':
      return <Knights />;
    case 'uno':
      return <Racer />;
  }
}
