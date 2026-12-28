import {
  createContext,
  useContext,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  seatColors,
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
export function Seat({ id, full = false }: { id: string; full?: boolean }) {
  const { p } = useChart();
  const i = p.index(id);
  const avatar = p.avatar(id);
  return (
    <span className="mh-seat">
      <b style={{ backgroundColor: seatColors[i] }}>
        {avatar ? <img src={avatar} alt="" /> : i + 1}
      </b>
      {full && <span data-table-hint={p.label(id)}>{p.label(id)}</span>}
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
      <svg aria-hidden="true" viewBox="0 0 28 28">
        <ellipse cx="14" cy="16" rx="12" ry="11" fill="#a95314" />
        <circle
          cx="14"
          cy="13"
          r="11.5"
          fill="#ffc85b"
          stroke="#ffec9d"
          strokeWidth="2"
        />
        <circle
          cx="14"
          cy="13"
          r="8"
          fill="none"
          stroke="#ca741a"
          strokeWidth="1.5"
        />
        <path
          d="M14 6.5 16.1 10.5 20.5 11 17.2 14 18.3 18.5 14 16.3 9.7 18.5 10.8 14 7.5 11 11.9 10.5Z"
          fill="#aa591d"
        />
      </svg>
      {amount}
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
              (g.turnSeat === id ? ' mh-acting' : '') +
              (!anchors.compact && g.seatOrder.length > 3
                ? ' mh-full-seat'
                : '')
            }
          >
            {anchors.compact && bidding ? (
              <>
                <strong data-table-hint={p.label(id)}>
                  {id === p.me
                    ? '你'
                    : (anchors.tiny || g.seatOrder.length > 4) &&
                        p.label(id).length > 4
                      ? p.seat(id)
                      : p.label(id)}
                </strong>
                <span>
                  {out
                    ? '弃拍'
                    : g.auction.highBidder === id
                      ? '出价 ' + g.auction.bid
                      : g.turnSeat === id
                        ? '竞价中'
                        : '等出价'}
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
                        ? '弃拍'
                        : '收手'
                      : player.shareCount + '股'}
                </span>
              </>
            )}
          </Post>
        );
      })}
      <Post id="paddle" className="mh-paddle">
        {g.auction.bid}
      </Post>
    </>
  );
}
