import type { CSSProperties } from 'react';
import { art } from './assets';
import { eraLabel, face } from './domain';
import type { Layout } from './design';
import type { passage } from './arrival';
import './passage.css';

function SunWheel() {
  return (
    <svg viewBox="0 0 120 120" fill="none">
      {Array.from({ length: 16 }, (_, i) => (
        <path
          key={i}
          d={i % 2 ? 'M54 26L60 10 66 26Z' : 'M53 26L60 2 67 26Z'}
          fill={i % 2 ? '#ffe497' : '#fff6bb'}
          stroke="#bb6524"
          strokeWidth="1.5"
          transform={'rotate(' + 22.5 * i + ' 60 60)'}
        />
      ))}
      <circle
        cx="60"
        cy="60"
        r="36"
        fill="#ffd969"
        stroke="#ab5628"
        strokeWidth="4"
      />
      <circle
        cx="60"
        cy="60"
        r="27"
        fill="#ec7618"
        stroke="#fff5be"
        strokeWidth="3"
      />
      <path d="M42 61Q49 33 76 45Q55 43 42 61" fill="#ffe78a" />
    </svg>
  );
}

function Omen({
  omen,
}: {
  omen: NonNullable<ReturnType<typeof passage>['omen']>;
}) {
  return (
    <div className="sun-omen" data-omen={omen.kind}>
      <div className="sun-halo" />
      <svg className="sun-wings" viewBox="0 0 800 206" fill="none">
        {[false, true].map((flip) => (
          <g
            key={String(flip)}
            transform={flip ? 'translate(800 0) scale(-1 1)' : undefined}
          >
            <path
              d="M383 134 Q254 31 12 22 Q81 138 250 164 Q299 174 375 162 Z"
              fill="#0b3642"
              stroke="#ffd180"
              strokeWidth="4"
            />
            {Array.from({ length: 14 }, (_, i) => {
              const x = 24 + i * 21;
              const y = 29 + 0.00075 * (x - 25) ** 2;
              const tip = 65 + 117 * (1 - ((i - 14) / 14) ** 2);
              return (
                <path
                  key={i}
                  d={`M${x} ${y} Q${x + 15} ${tip - 7} ${x + 47} ${tip} L${x + 63} ${tip + 2} L${x + 20} ${y + 5}Z`}
                  fill={i % 3 === 2 ? '#d36a35' : '#18988c'}
                  stroke="#f3c06b"
                  strokeWidth="2.6"
                />
              );
            })}
            <path
              d="M375 120 Q227 52 10 17 Q198 103 349 135 Z"
              fill="#ffcf75"
              stroke="#a56722"
              strokeWidth="3"
            />
            <path d="M351 128 Q188 63 40 28" stroke="#fff5c4" strokeWidth="4" />
          </g>
        ))}
      </svg>
      <div className="sun-medallion">
        {omen.kind === 'god' && (
          <img src={art('god')} alt="" className="sun-offering" />
        )}
        <img src={art(omen.face)} alt="" className="sun-reveal" />
      </div>
      <div className="sun-cartouche">
        <strong>{omen.title}</strong>
        <span>{omen.caption}</span>
      </div>
    </div>
  );
}

/** One noninteractive layer. Geometry is tied to the current camera, even in
 * the lightweight renderer. A compound win can also resolve a disaster. */
export function Passage({
  plan,
  epoch,
  layout,
  light,
}: {
  plan: ReturnType<typeof passage>;
  epoch: number;
  layout: Layout;
  light: boolean;
}) {
  const { w, h, bar, scale: u } = layout;
  if (!plan.kind) return null;
  const point = (x: number, y: number, size: number): CSSProperties => ({
    left: x - size * 0.5,
    top: y - size * 0.5,
    width: size,
    height: size,
  });
  const sky = plan.epoch || plan.sun;
  const size = Math.min(0.182 * h, 1.25 * u);
  const boat = layout.vesselY;
  const collected = plan.won?.tiles ?? (plan.swap ? [plan.swap] : []);
  const pier = plan.head;
  const haloY = plan.owner ? pier[1] : pier[1] - u * 0.24;
  const end: [number, number] = [
    w * (plan.owner && pier[0] < w / 2 ? 0.19 : 0.81),
    boat,
  ];
  return (
    <div className="sun-passage" data-cue={plan.kind} aria-hidden="true">
      {plan.omen && <Omen omen={plan.omen} />}
      {sky && (
        <>
          <div className="sun-daylight" style={{ top: bar }} />
          {(light || plan.epoch) && (
            <span
              className="sun-wheel"
              style={
                {
                  ...point(w * 0.5, boat, size),
                  '--sun-rise': bar + size * 0.23 - boat + 'px',
                } as CSSProperties
              }
            >
              <SunWheel />
              {plan.epoch && <b>{eraLabel(epoch, true)}</b>}
            </span>
          )}
        </>
      )}
      {collected.length > 0 && (
        <>
          <span className="sun-salute" style={point(pier[0], haloY, u * 1.18)}>
            <svg viewBox="0 0 100 100" fill="none" strokeLinecap="round">
              {Array.from({ length: 10 }, (_, i) => (
                <path
                  key={i}
                  d="M50 4V16"
                  transform={'rotate(' + i * 36 + ' 50 50)'}
                  stroke={i % 2 ? '#fffab6' : '#ffbf39'}
                  strokeWidth={i % 2 ? 4 : 7}
                />
              ))}
            </svg>
          </span>
          {light &&
            collected.map((item, i) => {
              const slot = layout.tiles[item.slot]!;
              return (
                <img
                  key={i}
                  className="sun-gift-stone"
                  src={art(face(item.id).face)}
                  alt=""
                  style={
                    {
                      ...point(slot.x, slot.y, slot.w * 0.84),
                      '--gift-x': pier[0] - slot.x + 'px',
                      '--gift-y': pier[1] - slot.y + 'px',
                      animationDelay: i * 45 + 'ms',
                    } as CSSProperties
                  }
                />
              );
            })}
        </>
      )}
      {!!plan.gone.length && (
        <>
          <div
            className="sun-undertow"
            style={
              {
                ...point(...end, u * 1.61),
                '--wait': collected.length ? '410ms' : '0ms',
              } as CSSProperties
            }
          >
            <i />
            <i />
          </div>
          {plan.gone.map((id, i) => {
            const x = pier[0] + (i - (plan.gone.length - 1) / 2) * u * 0.29,
              y = pier[1];
            const toX = end[0] + (i - (plan.gone.length - 1) / 2) * u * 0.37;
            return (
              <img
                key={id}
                className="sun-lost-stone"
                src={art(face(id).face)}
                alt=""
                style={
                  {
                    ...point(x, y, u * 0.72),
                    '--shift-x': toX - x + 'px',
                    '--shift-y': end[1] - y + 'px',
                    '--spin': (i % 2 ? -18 : 18) + 'deg',
                    animationDelay:
                      (collected.length ? 390 : 0) + i * 38 + 'ms',
                  } as CSSProperties
                }
              />
            );
          })}
        </>
      )}
    </div>
  );
}
