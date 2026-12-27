import {
  createContext,
  useContext,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { Draft, Passage, StageModel } from './voyage';
export type Spot = [number, number, number, number];
export type Anchors = {
  tags: Record<string, Spot>;
  key: string;
  compact: boolean;
  tiny: boolean;
};
export type WindowTab = 'table' | 'shares' | 'fleet' | 'receipts';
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
  return (
    <span className="mh-seat">
      <b
        style={{
          backgroundColor: [
            '#b83334',
            '#007868',
            '#285ba4',
            '#844398',
            '#ac5109',
          ][i],
        }}
      >
        {i + 1}
      </b>
      {full && <span>{p.label(id)}</span>}
    </span>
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
                <strong>{p.label(id)}</strong>
                <span>
                  {out
                    ? '弃拍'
                    : g.auction.highBidder === id
                      ? '领先 ' + g.auction.bid
                      : g.turnSeat === id
                        ? '竞价中'
                        : '候价'}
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
