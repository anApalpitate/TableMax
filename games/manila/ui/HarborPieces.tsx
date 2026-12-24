import type { ReactNode } from 'react';
import type { CargoId } from '../rules/view';
import { CargoArt } from './pieces';

/** All measurements are local to the miniature. The track and its targets
 * retain their authoritative anchors in both screen orientations. */
export function Skiff({
  cargo,
  loaded,
  children,
}: {
  cargo: CargoId | null;
  loaded: boolean;
  children: ReactNode;
}) {
  return (
    <span className="mn-model">
      <span className="mn-waterline" aria-hidden="true">
        <svg
          viewBox="0 0 180 62"
          preserveAspectRatio="none"
          className="mn-wavelets"
        >
          <g fill="none" strokeLinecap="round">
            <path
              d="M65 10Q87 4 104 9 M127 8q18 0 35 12 M171 23q8 5 0 12-20 20-55 18 M93 52q-19-1-27-6"
              stroke="#b7fcf1"
              strokeWidth="1.1"
            />
            <path
              d="M71 7q13-4 19-3 M75 52l11 3 M125 56q13 1 26-5 M154 49l5-3 M166 16l6 5"
              stroke="#f1fff6"
              strokeOpacity=".72"
              strokeWidth=".95"
            />
            <path
              d="M62 22q-7 7 1 14 M58 20q-6 4-5 11 M54 37l3 4"
              stroke="#c1f3df"
              strokeOpacity=".75"
              strokeWidth="1.6"
            />
          </g>
        </svg>
        <svg
          className="mn-wake"
          viewBox="0 0 180 62"
          preserveAspectRatio="none"
        >
          <path
            d="M1 2Q51 6 94 22L96 40Q51 56 1 60L47 36Z"
            fill="#defcf9"
            opacity=".17"
          />
          <g fill="none" strokeLinecap="round">
            <path
              d="M6 4q38 1 58 11t42 8 M10 59q29 0 54-12t41-8"
              stroke="#c6fff3"
              strokeWidth="2.4"
              strokeDasharray="29 6 2 3 9 1"
            />
            <path
              d="M23 14 53 19Q83 30 100 28M11 52q27-5 41-12t38-6"
              stroke="#f9fff3"
              strokeWidth="1.6"
              strokeDasharray="3 6 16 4 8 1 2 1"
            />
            <path
              d="M32 29 101 31M15 39Q37 32 62 34"
              stroke="#d2ffff"
              strokeWidth="4"
              strokeDasharray="3 7 2 14"
              opacity=".68"
            />
          </g>
        </svg>
        <svg
          className="mn-spray"
          viewBox="0 0 180 62"
          preserveAspectRatio="none"
        >
          <path
            d="M130 4Q152 3 171 21T128 57"
            fill="none"
            stroke="#e7fffc"
            strokeWidth="3.5"
            strokeDasharray="3 3 6 2 12 1 5 3"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {children}
      {cargo && loaded && (
        <span className="mn-freight" aria-hidden="true">
          <span className="mn-stowage">
            <i className="mn-bale" />
            <CargoArt cargo={cargo} />
            <i className="mn-coil" />
          </span>
        </span>
      )}
    </span>
  );
}

/** Timber shores under the hull, separate from an arrival at the port. */
export function RepairCradle() {
  return (
    <span className="mn-cradle" aria-hidden="true">
      <svg viewBox="0 0 144 56" preserveAspectRatio="none">
        <g
          stroke="#512e19"
          fill="#98603a"
          strokeWidth="1.5"
          strokeLinejoin="round"
        >
          <path d="M7 6H137V14H7ZM7 43H137V51H7Z" />
          {[19, 50, 88, 119].map((x) => (
            <g transform={`translate(${x} 0)`} key={x}>
              <path d="M0 2 9 1 10 54 1 55Z" fill="#b87942" />
              <path d="M2 5 7 5M3 48 8 48" stroke="#ffdd8a" strokeWidth="2" />
              <circle cx="4.5" cy="9" r="2" fill="#ede2c2" />
              <circle cx="5" cy="44" r="2" fill="#ede2c2" />
            </g>
          ))}
        </g>
      </svg>
    </span>
  );
}
export function RaiderPennant() {
  return (
    <svg className="mn-raider-pennant" viewBox="0 0 32 36" aria-hidden="true">
      <path d="M5 34 4 3" stroke="#452b1d" strokeWidth="3" />
      <path d="M5 34 4 3" stroke="#ffd58c" />
      <path
        d="M4 5Q11 0 19 5L31 5 24 13 31 20Q24 23 18 19T5 20Z"
        fill="#732322"
        stroke="#f2bb68"
      />
      <path
        d="m10 8 10 7m-1-7-9 7"
        stroke="#fff5d6"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Mooring() {
  return (
    <span className="mn-mooring" aria-hidden="true">
      <svg viewBox="0 0 48 48" fill="none">
        <path d="M30 3 46 5V47L30 45Z" fill="#103937" opacity=".5" />
        <path
          d="M27 2H43V43H27Z"
          fill="#865235"
          stroke="#412714"
          strokeWidth="1.5"
        />
        <path
          d="M27 8H43M27 15H43M27 22H43M27 29H43M27 36H43"
          stroke="#462910"
          strokeWidth="1.4"
        />
        <path
          d="M28 3H42M28 10H42M28 17H42M28 24H42M28 31H42M28 38H42"
          stroke="#e5b278"
        />
        <path
          d="M1 20Q20 27 32 7M2 24Q25 42 33 37"
          stroke="#ffdfac"
          strokeWidth="1.8"
        />
        <g stroke="#432713" strokeWidth="2" fill="#ca9657">
          <circle cx="32" cy="7" r="4" />
          <circle cx="32" cy="37" r="4" />
        </g>
      </svg>
    </span>
  );
}
