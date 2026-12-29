import {
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type CSSProperties,
} from 'react';
import type { RummikubView } from '../types';
import type { DraftContext, DraftGroup } from '../ui/draft';
import type { RackOrder } from '../ui/rack-order';
import { Deck, Piece, tileName } from './pieces';
import { balancedWidth, rackSize, tableSize, useSize } from './layout';
import { editable, landing, type Sketch } from './studio';

type Surface = {
  game: RummikubView;
  context: DraftContext;
  sketch: Sketch;
  locked: boolean;
  controls: (tile: string) => ButtonHTMLAttributes<HTMLButtonElement>;
};

type FeltProps = Surface & {
  errors: Map<string, string>;
  regrouped?: Map<string, number> | undefined;
  drafting: boolean;
  forced: boolean;
  swaps: string[];
  groupAction: (group: DraftGroup, insert: boolean) => void;
};

export function Felt({
  game,
  context,
  sketch: { draft, picked },
  locked,
  controls,
  groupAction,
  errors,
  regrouped,
  drafting,
  swaps,
  forced,
}: FeltProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(ref);
  const sets = draft.groups.map((group) => ({
    group,
    enabled: !forced && editable(group, game, context),
    count: group.tiles.length,
  }));
  const track = useRef<HTMLSpanElement>(null);
  const hasSets = sets.length > 0;
  useLayoutEffect(() => {
    const area = ref.current!,
      meter = track.current!;
    const groups = area.querySelector('.rm-melds');
    if (!groups) {
      meter.hidden = true;
      return;
    }
    const update = () => {
      const limit = area.scrollHeight - area.clientHeight;
      meter.hidden = limit <= 1;
      if (meter.hidden) return;
      const fraction = Math.max(0.1, area.clientHeight / area.scrollHeight);
      meter.style.setProperty('--visible', 100 * fraction + '%');
      meter.style.setProperty(
        '--offset',
        100 *
          (1 - fraction) *
          Math.max(0, Math.min(1, area.scrollTop / limit)) +
          '%',
      );
      meter.dataset.above = String(area.scrollTop > 1);
      meter.dataset.below = String(area.scrollTop < limit - 1);
    };
    const resize = new ResizeObserver(update);
    resize.observe(area);
    resize.observe(groups);
    area.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      resize.disconnect();
      area.removeEventListener('scroll', update);
    };
  }, [hasSets]);
  const size = tableSize(width, height, sets, !!game.self);
  const acting = !forced && game.self?.seatId === game.turnSeat;
  return (
    <section className="rm-field">
      <i />
      <i />
      <i />
      <i />
      <div
        className="rm-felt"
        ref={ref}
        data-drop={acting ? 'new' : undefined}
        aria-label={acting ? '桌面试拼，仅自己可见' : '已保存的桌面'}
        style={{ '--size': size + 'px' } as CSSProperties}
      >
        {!sets.length ? (
          <div className="rm-opening">
            <div className="rm-crest">
              <svg
                viewBox="0 0 260 84"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M8 41h58m128 0h58M23 48h47m120 0h47M65 40q-19-20-27-13c-7 8 7 11 7 4m150 9q19-20 27-13c7 8-7 11-7 4M75 57q-18 2-25 12m135-12q18 2 25 12" />
                {[-1, 0, 1].map((n) => (
                  <g
                    key={n}
                    transform={
                      'translate(' +
                      (130 + n * 37) +
                      ' ' +
                      (n ? 44 : 35) +
                      ') rotate(' +
                      n * 14 +
                      ')'
                    }
                  >
                    <rect
                      x="-17"
                      y="-27"
                      width="34"
                      height="54"
                      rx="5"
                      fill="#115246"
                    />
                    <rect
                      x="-14"
                      y="-24"
                      width="28"
                      height="48"
                      rx="4"
                      strokeWidth="1"
                    />
                    {n < 0 ? (
                      <circle r="8" />
                    ) : n > 0 ? (
                      <path d="M0-10L9 7H-9Z" />
                    ) : (
                      <path d="M0-12L9 0 0 12-9 0Z" />
                    )}
                  </g>
                ))}
              </svg>
            </div>
            {acting ? (
              <div className="rm-hint">
                <strong>
                  {picked.length ? '点「拼新组」' : '先选至少三张牌'}
                </strong>
                <span>同色连号，或同数不同色</span>
              </div>
            ) : (
              <strong>
                {forced ? '无人出牌' : '首出要用自己的牌凑满 30 点'}
              </strong>
            )}
          </div>
        ) : (
          <div
            className="rm-melds"
            style={{ maxWidth: balancedWidth(width, sets, size) }}
          >
            {sets.map(({ group, enabled }, index) => {
              const add =
                enabled && picked.some((id) => !group.tiles.includes(id));
              const valid = add && !!landing(group, draft, picked);
              const caption = '第 ' + (index + 1) + ' 组';
              const issue = errors.get(group.id);
              const label = add
                ? '放入' + caption + (valid ? '，可成组' : '，暂拼')
                : '选择' + caption + '全部牌';
              return (
                <div
                  className="rm-set"
                  key={group.id}
                  data-rm-group={group.id}
                  data-invalid={!!issue}
                  data-regroup={
                    group.tiles.some((tile) => regrouped?.has(tile)) ||
                    undefined
                  }
                  data-drop={enabled ? group.id : 'read'}
                  data-target={add ? (valid ? 'valid' : 'try') : undefined}
                  aria-label={
                    caption +
                    '，' +
                    (issue ?? (group.kind === 'run' ? '顺子' : '同数组'))
                  }
                  role="group"
                >
                  {group.tiles.map((id) => (
                    <Piece
                      key={id}
                      tile={context.tiles[id]!}
                      face={draft.bindings[id]}
                      picked={picked.indexOf(id) + 1}
                      group={regrouped?.get(id)}
                      mark={
                        swaps.includes(id)
                          ? 'swap'
                          : context.originalRack.has(id)
                            ? 'draft'
                            : regrouped?.has(id)
                              ? 'moved'
                              : !drafting &&
                                  game.latest?.placedTileIds.includes(id)
                                ? 'placed'
                                : undefined
                      }
                      controls={enabled ? controls(id) : undefined}
                    />
                  ))}
                  {enabled && (
                    <button
                      className="rm-join"
                      title={label}
                      aria-label={label}
                      disabled={locked}
                      onClick={() => groupAction(group, add)}
                    >
                      <span>{add ? '+' : issue ? '!' : index + 1}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      <span className="rm-scroll-meter" ref={track} aria-hidden="true" hidden>
        <i />
      </span>
    </section>
  );
}

type RackProps = Surface & {
  box: { width: number; height: number };
  order: RackOrder;
  reorder: (id: string, before: string | null) => void;
  arrange: () => void;
  takeBack: (id: string) => void;
  stock: 'draw' | 'pass' | null;
  draw: () => void;
  drawn: string | undefined;
};

export function Rack({
  box,
  game,
  sketch: { draft, picked },
  context,
  order,
  controls,
  arrange,
  takeBack,
  stock,
  draw,
  drawn,
  locked,
  reorder,
}: RackProps) {
  const { size, lines, columns, wing, scroll } = rackSize(
    box.width,
    box.height,
    order.ids.length,
  );
  const mine = game.self?.seatId === game.turnSeat;
  const visible =
    lines > 1 && !scroll
      ? Math.ceil(order.ids.length / lines)
      : Math.min(columns, order.ids.length);
  return (
    <div
      className="rm-rack"
      style={
        {
          '--size': size + 'px',
          '--wing': wing + 'px',
          '--rows': lines,
          '--columns': visible,
        } as CSSProperties
      }
      data-rm-seat={game.self!.seatId}
      data-scroll={scroll}
    >
      <button
        className="rm-sort"
        aria-label="整理牌架"
        onClick={arrange}
        disabled={locked}
      >
        <span aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        整理
      </button>
      <div
        className="rm-slots"
        data-drop="rack"
        role="group"
        aria-label="我的牌架"
      >
        {order.ids.map((id, index) => {
          const label = tileName(context.tiles[id]!, draft.bindings[id]);
          if (!draft.rack.includes(id))
            return (
              <button
                key={id}
                className="rm-gap"
                data-slot={id}
                disabled={locked}
                onClick={() => takeBack(id)}
                aria-label={'收回' + label}
                title={'收回' + label}
              >
                ↩
              </button>
            );
          return (
            <Piece
              key={id}
              tile={context.tiles[id]!}
              face={draft.bindings[id]}
              picked={picked.indexOf(id) + 1}
              mark={drawn === id ? 'drawn' : undefined}
              controls={{
                ...controls(id),
                title: label + '，拖动或按 Alt 与方向键整理',
                onKeyDown: (event) => {
                  const shift =
                    event.key === 'ArrowLeft'
                      ? -1
                      : event.key === 'ArrowRight'
                        ? 1
                        : event.key === 'ArrowUp'
                          ? -visible
                          : event.key === 'ArrowDown'
                            ? visible
                            : 0;
                  if (!event.altKey || !shift || locked) return;
                  event.preventDefault();
                  const target = Math.max(
                    0,
                    Math.min(order.ids.length - 1, index + shift),
                  );
                  reorder(
                    id,
                    order.ids[target > index ? target + 1 : target] ?? null,
                  );
                  event.currentTarget.focus();
                },
              }}
            />
          );
        })}
      </div>
      {stock && mine ? (
        <button
          className="rm-draw"
          disabled={locked}
          aria-label={stock === 'draw' ? '摸一张并结束回合' : '无牌可出，过牌'}
          title={stock === 'draw' ? '摸一张并结束回合' : '无牌可出，过牌'}
          onClick={draw}
        >
          {stock === 'draw' ? <Deck /> : <span aria-hidden="true">→</span>}
          {stock === 'draw' ? '摸牌' : '过牌'}
        </button>
      ) : (
        <strong
          className="rm-count"
          aria-label={'牌架还剩 ' + draft.rack.length + ' 张'}
        >
          <span>手牌</span>
          {draft.rack.length}
        </strong>
      )}
    </div>
  );
}
