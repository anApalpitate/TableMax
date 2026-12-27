import type { ReactNode } from 'react';

function Emblem({ children }: { children: ReactNode }) {
  return (
    <svg
      className="tm-emblem"
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#243d42"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function BackIcon() {
  return (
    <Emblem>
      <path
        d="M10 4 2.5 12 10 20v-4.6h10.5a1 1 0 0 0 1-1V9.6a1 1 0 0 0-1-1H10Z"
        fill="#ffcc64"
      />
    </Emblem>
  );
}

export function PreferencesIcon({
  kind,
}: {
  kind: 'basic' | 'game' | 'video';
}) {
  return (
    <Emblem>
      {kind === 'basic' && (
        <>
          <path d="M2 7h20M2 17h20" stroke="#9fcac4" strokeWidth="3.2" />
          <circle cx="8" cy="7" r="3.5" fill="#ffcd65" />
          <circle cx="16" cy="17" r="3.5" fill="#59c4b2" />
        </>
      )}
      {kind === 'game' && (
        <g transform="rotate(-10 12 12)">
          <rect x="3" y="3" width="18" height="18" rx="4" fill="#f88259" />
          <path
            stroke="#fff3d0"
            strokeWidth="3.2"
            d="M7.5 7.5h.01m4.5 4.5h.01m4.5 4.5h.01"
          />
        </g>
      )}
      {kind === 'video' && (
        <>
          <path d="M12 17v4m-5 0h10" stroke="#92c7c9" strokeWidth="2.6" />
          <rect x="1.5" y="3" width="21" height="14" rx="2.5" fill="#66bdde" />
          <path stroke="#f1fbff" d="m5 9 3-3m0 6 5-6" />
        </>
      )}
    </Emblem>
  );
}

export function MenuIcon() {
  return (
    <Emblem>
      <path
        fill="#89c8cd"
        d="M9.7 2h4.6l.6 2.8 1.7 1 2.8-.9 2.3 4.2-2.1 2v1.8l2.1 2-2.3 4.2-2.8-.9-1.7 1-.6 2.8H9.7l-.6-2.8-1.7-1-2.8.9-2.3-4.2 2.1-2v-1.8l-2.1-2 2.3-4.2 2.8.9 1.7-1Z"
      />
      <circle cx="12" cy="12" r="4.2" fill="#ffd170" />
      <path d="M10 11q1-1.8 3-1.2" stroke="#fff7d7" />
    </Emblem>
  );
}
export function RulebookIcon() {
  return (
    <Emblem>
      <path
        d="M12 6C9 3 6 3 1.5 4v15c4-1 7-1 10.5 1 3.5-2 6.5-2 10.5-1V4C18 3 15 3 12 6Z"
        fill="#fff1bc"
      />
      <path
        d="M12 6v14M5 8l4 1m-4 3 4 1m6-1 4-1m-4 4 4-1"
        stroke="#926443"
        strokeWidth="1.3"
      />
      <path
        d="M15 3.8V10l1.9-1.9L19 9.2V3.5Z"
        fill="#df5a3e"
        stroke="#973b2a"
        strokeWidth=".9"
      />
    </Emblem>
  );
}
export function SoundIcon({ enabled }: { enabled: boolean }) {
  return (
    <Emblem>
      <path
        d="M2 8.5h5l6-5v17l-6-5H2z"
        fill={enabled ? '#ffc14a' : '#c5cccd'}
      />
      <path d="M7 9v6" />
      <path
        d={
          enabled ? 'M16 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14' : 'm16 9 6 6m0-6-6 6'
        }
        stroke={enabled ? '#2c9d92' : '#da5643'}
        strokeWidth="2.1"
      />
    </Emblem>
  );
}
