import { PlayerMark } from '@tablemax/web-host';
import {
  createContext,
  useContext,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  names,
  seatColors,
  type CargoId,
  type Draft,
  type Passage,
  type StageModel,
} from './voyage';
export type Spot = [number, number, number, number];
export type Anchors = {
  tags: Record<string, Spot>;
  key: string;
  compact: boolean;
  tiny: boolean;
};
export type WindowTab = 'table' | 'shares' | 'fleet' | 'receipts' | 'wealth';
export type Controls = {
  p: Passage;
  d: Draft;
  model: StageModel;
  anchors: Anchors | null;
  choose: (key: string) => void;
  edit: (patch: Partial<Draft>) => void;
  pending: boolean;
  open: (tab: WindowTab, id?: string) => void;
  commit: (key: string) => void;
};
const Desk = createContext<Controls | null>(null);
export const Chart = Desk.Provider;
export const useChart = () => useContext(Desk)!;
export function Post({
  id,
  children,
  style,
  decoration,
  className = '',
}: {
  id: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  decoration?: boolean;
}) {
  const { anchors } = useChart();
  const box = anchors?.tags[id];
  if ((anchors || decoration) && !box) return null;
  const position = box
    ? {
        left: box[0] * 100 + '%',
        top: box[1] * 100 + '%',
        width: box[2] * 100 + '%',
        height: box[3] * 100 + '%',
      }
    : {};
  return (
    <div
      className={'mh-plaque ' + className}
      data-spot={id}
      style={{ ...position, ...style }}
    >
      {children}
    </div>
  );
}
export function Seal({
  tip,
  id,
  children,
  className = '',
  inspect = false,
}: {
  tip: string;
  id: string;
  children: ReactNode;
  className?: string;
  inspect?: boolean;
}) {
  const { model, choose, pending } = useChart();
  return model.live.includes(id) || inspect ? (
    <button
      type="button"
      className={'mh-seal ' + className}
      aria-label={tip}
      data-choice={id}
      aria-pressed={model.selected === id}
      disabled={pending}
      onClick={() => choose(id)}
    >
      {children}
    </button>
  ) : (
    <span className={'mh-seal ' + className}>{children}</span>
  );
}
export function Seat({
  id,
  full = false,
}: {
  id: string | null;
  full?: boolean;
}) {
  const { p } = useChart();
  if (!id) return null;
  const i = p.index(id);
  const avatar = p.avatar(id);
  return (
    <span className="mh-seat">
      <PlayerMark
        image={avatar}
        number={i + 1}
        name={p.label(id)}
        tint={seatColors[i]!}
      />
      {full && (
        <span data-player-name data-table-hint={p.label(id)}>
          {p.label(id)}
        </span>
      )}
    </span>
  );
}
export function BookMark({
  kind,
}: {
  kind: 'table' | 'shares' | 'fleet' | 'receipts' | 'wealth';
}) {
  const shapes = {
    table: 'M4 6h16v12H4zM4 14l4-3 4 2 5-5 3 2',
    shares: 'M4 4h16v13H4zM7 8h10M7 11h5M12 17v3l3-2 3 2v-3',
    fleet: 'M3 15h18l-4 5H7zM12 3v12M10 5 5 13h5m4-8 5 8h-5',
    receipts:
      'M12 6c-3-3-7-3-10-2v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-7-1-10 2Zm0 0v15M5 8l4 1m6 0 4-1M5 12l4 1m6 0 4-1',
    wealth: 'm3 8 4 4 5-7 5 7 4-4-2 10H5zM6 21h12',
  };
  return (
    <svg aria-hidden="true" className="mh-book-mark" viewBox="0 0 24 24">
      <path d={shapes[kind]} />
    </svg>
  );
}
export function Peso({ amount }: { amount: number }) {
  return (
    <span className="mh-money" aria-label={amount + ' 比索'}>
      ₱{amount}
    </span>
  );
}
export function Plaques() {
  const { p, anchors } = useChart();
  if (!anchors) return null;
  const { g } = p;
  return (
    <>
      {g.seatOrder.map((id, i) => {
        const player = g.players[id]!;
        const bidding = g.phase === 'auction' && !p.heading;
        const out =
          g.phase === 'auction' ? g.auction.passed.includes(id) : player.passed;
        return (
          <Post
            key={id}
            id={'seat' + i}
            className={
              'mh-player' +
              ((bidding ? g.auction.highBidder === id : g.turnSeat === id)
                ? ' mh-acting'
                : '') +
              (!anchors.compact && g.seatOrder.length > 3
                ? ' mh-full-seat'
                : '')
            }
          >
            {anchors.compact && bidding ? (
              <>
                <Seat id={id} />
                <span>
                  {out ? (
                    '不加价'
                  ) : g.auction.highBidder === id ? (
                    <Peso amount={g.auction.bid} />
                  ) : (
                    '竞价中'
                  )}
                </span>
              </>
            ) : (
              <>
                <Seat id={id} full />
                <Peso amount={player.cash} />
                <span>
                  {p.result
                    ? '期末'
                    : out
                      ? bidding
                        ? '不加价'
                        : '收手'
                      : player.shareCount + '股'}
                </span>
              </>
            )}
          </Post>
        );
      })}
      <Post id="paddle" className="mh-paddle">
        ₱{g.auction.bid}
      </Post>
    </>
  );
}

const pips = [
  [],
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];
// Same cargo colours as the physical dice in the harbour.
const diceInk = {
  nutmeg: '#cf5c20',
  silk: '#ae3762',
  ginseng: '#dee1ca',
  jade: '#148362',
};
export function Die({
  cargo,
  n,
}: {
  cargo: CargoId;
  n: number | '?' | undefined;
}) {
  if (!n) return null;
  const ink = cargo === 'ginseng' ? '#19212b' : '#fffbe3';
  return (
    <svg
      className="mh-die"
      role="img"
      aria-label={
        names[cargo] + (n === '?' ? '，第三掷待投' : '，' + n + ' 点')
      }
      viewBox="0 0 24 24"
    >
      <rect
        x="1"
        y="1"
        width="22"
        height="22"
        rx="4"
        stroke="#ffe8bc"
        fill={diceInk[cargo]}
      />
      {n === '?' ? (
        <path
          d="M7.9 8.7C8 3.8 16.4 3.8 16.4 8.5C16.4 11.8 12 11.3 12 14.6M12 18.6v.1"
          stroke={ink}
          strokeWidth="2.8"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        pips[n]?.map((i) => (
          <circle
            key={i}
            cx={6 + 6 * (i % 3)}
            cy={6 + 6 * Math.floor(i / 3)}
            r={n === 1 ? 3 : 2}
            fill={ink}
          />
        ))
      )}
    </svg>
  );
}
